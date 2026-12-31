/* LETHE — interface web. Liga validators.js, csv.js, crypto.js, risk.js e
   report.js aos elementos da página. Nada daqui sai do browser: não há
   fetch, não há servidor — só leitura de ficheiro local e descarregamento
   via a capacidade "downloads". */
(function () {
  'use strict';

  const estado = {
    nomeFicheiro: null,
    headers: [],
    rows: [],
    encoding: null,
    delimitador: ';',
    sugestoes: null,
    risco: null,
  };

  let downloadsPromessa = null;
  function obterDownloads() {
    if (!downloadsPromessa) {
      downloadsPromessa = (async () => {
        try {
          if (!window.claude || typeof window.claude.use !== 'function') return null;
          return await window.claude.use('downloads');
        } catch (e) {
          return null;
        }
      })();
    }
    return downloadsPromessa;
  }

  // O id usa a posição da coluna: dois nomes como "n.º" e "n_º" dariam o mesmo id.
  function idColuna(prefixo, coluna) {
    return `${prefixo}-${estado.headers.indexOf(coluna)}`;
  }

  function el(id) {
    return document.getElementById(id);
  }

  function mostrarSeccao(id) {
    el(id).classList.add('visivel');
  }

  function limparMensagens() {
    ['risco-erro', 'pseudo-erro', 'pseudo-ok', 'relatorio-erro', 'relatorio-ok', 'chave-mensagem'].forEach((id) => {
      el(id).textContent = '';
    });
  }

  // ---------- Passo 1: upload ----------

  function configurarUpload() {
    const zona = el('dropzone');
    const input = el('file-input');

    zona.addEventListener('click', () => input.click());
    zona.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        input.click();
      }
    });
    zona.addEventListener('dragover', (e) => {
      e.preventDefault();
      zona.classList.add('arrastando');
    });
    zona.addEventListener('dragleave', () => zona.classList.remove('arrastando'));
    zona.addEventListener('drop', (e) => {
      e.preventDefault();
      zona.classList.remove('arrastando');
      const ficheiro = e.dataTransfer.files && e.dataTransfer.files[0];
      if (ficheiro) processarFicheiro(ficheiro);
    });
    input.addEventListener('change', () => {
      const ficheiro = input.files && input.files[0];
      if (ficheiro) processarFicheiro(ficheiro);
    });
  }

  async function processarFicheiro(ficheiro) {
    const status = el('upload-status');
    status.className = 'mensagem';
    if (!/\.csv$/i.test(ficheiro.name)) {
      status.className = 'mensagem erro';
      status.textContent = 'Escolhe um ficheiro .csv.';
      return;
    }
    let resultado;
    try {
      const arrayBuffer = await ficheiro.arrayBuffer();
      resultado = LetheCsv.lerCsvDeArrayBuffer(arrayBuffer);
    } catch (erro) {
      status.className = 'mensagem erro';
      status.textContent = 'Não consegui ler este ficheiro como CSV: ' + erro.message;
      return;
    }
    if (!resultado.headers.length) {
      status.className = 'mensagem erro';
      status.textContent = 'O ficheiro parece estar vazio.';
      return;
    }

    estado.nomeFicheiro = ficheiro.name;
    estado.headers = resultado.headers;
    estado.rows = resultado.rows;
    estado.encoding = resultado.encoding;
    estado.delimitador = resultado.delimitador;
    estado.sugestoes = null;
    estado.risco = null;

    status.textContent = `${ficheiro.name} — ${resultado.rows.length} linha(s), ${resultado.headers.length} coluna(s) (codificação ${resultado.encoding}, separador "${resultado.delimitador}")`;

    executarScan();
    construirListaQi();
    construirTabelaPseudo();
    limparMensagens();
    el('risco-resultado').style.display = 'none';

    mostrarSeccao('secao-scan');
    mostrarSeccao('secao-risco');
    mostrarSeccao('secao-pseudo');
    mostrarSeccao('secao-relatorio');
  }

  // ---------- Passo 2: scan ----------

  function executarScan() {
    estado.sugestoes = LetheValidators.sugerirColunas(estado.headers, estado.rows);
    const corpo = el('scan-table-body');
    corpo.innerHTML = '';
    for (const col of estado.headers) {
      const s = estado.sugestoes[col];
      const tr = document.createElement('tr');
      const tdCol = document.createElement('td');
      tdCol.textContent = col;
      const tdTipo = document.createElement('td');
      tdTipo.textContent = s ? s.tipo : '— sem sugestão —';
      const tdConf = document.createElement('td');
      tdConf.textContent = s ? `${Math.round(s.confianca * 100)}%` : '—';
      const tdAmostra = document.createElement('td');
      tdAmostra.textContent = s ? `${s.amostraValida}/${s.amostraTotal}` : '—';
      tr.append(tdCol, tdTipo, tdConf, tdAmostra);
      corpo.appendChild(tr);
    }
  }

  // ---------- Passo 3: risco ----------

  function construirListaQi() {
    const lista = el('qi-lista');
    lista.innerHTML = '';
    for (const col of estado.headers) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.id = idColuna('qi', col);
      input.value = col;
      label.append(input, document.createTextNode(' ' + col));
      lista.appendChild(label);
    }
    const select = el('sensivel-select');
    select.innerHTML = '';
    const optNenhum = document.createElement('option');
    optNenhum.value = '';
    optNenhum.textContent = '— nenhum —';
    select.appendChild(optNenhum);
    for (const col of estado.headers) {
      const opt = document.createElement('option');
      opt.value = col;
      opt.textContent = col;
      select.appendChild(opt);
    }
  }

  function configurarRisco() {
    el('btn-calcular-risco').addEventListener('click', () => {
      const erroEl = el('risco-erro');
      erroEl.textContent = '';
      const qi = estado.headers.filter((c) => el(idColuna('qi', c)).checked);
      if (qi.length === 0) {
        erroEl.textContent = 'Escolhe pelo menos um quase-identificador.';
        return;
      }
      const sensivel = el('sensivel-select').value || null;
      estado.risco = LetheRisk.medirRisco(estado.rows, qi, sensivel);
      const resultadoEl = el('risco-resultado');
      resultadoEl.style.display = 'block';
      resultadoEl.textContent = LetheRisk.resumoRisco(estado.risco);
    });
  }

  // ---------- Passo 4: pseudonimização ----------

  function construirTabelaPseudo() {
    const corpo = el('pseudo-table-body');
    corpo.innerHTML = '';
    for (const col of estado.headers) {
      const tr = document.createElement('tr');
      const tdCol = document.createElement('td');
      tdCol.textContent = col;
      const tdTipo = document.createElement('td');
      const select = document.createElement('select');
      select.id = idColuna('tipo', col);
      const optNenhum = document.createElement('option');
      optNenhum.value = '';
      optNenhum.textContent = '— não pseudonimizar —';
      select.appendChild(optNenhum);
      for (const tipo of LetheValidators.TIPOS) {
        const opt = document.createElement('option');
        opt.value = tipo;
        opt.textContent = tipo;
        select.appendChild(opt);
      }
      const sugestao = estado.sugestoes && estado.sugestoes[col];
      if (sugestao && sugestao.confianca >= 0.5) {
        select.value = sugestao.tipo;
      }
      tdTipo.appendChild(select);
      tr.append(tdCol, tdTipo);
      corpo.appendChild(tr);
    }
  }

  function configurarChave() {
    const campo = el('pseudo-secret-key');
    const mensagem = el('chave-mensagem');

    el('btn-gerar-chave').addEventListener('click', () => {
      campo.value = LetheCrypto.gerarChaveAleatoria();
      mensagem.className = 'mensagem ok';
      mensagem.textContent = 'Chave gerada. Guarda-a nalgum lado seguro se precisares de repetir esta pseudonimização mais tarde.';
    });

    el('btn-mostrar-chave').addEventListener('click', (e) => {
      const mostrar = campo.type === 'password';
      campo.type = mostrar ? 'text' : 'password';
      e.target.textContent = mostrar ? 'Ocultar' : 'Mostrar';
    });

    el('btn-copiar-chave').addEventListener('click', async () => {
      if (!campo.value) {
        mensagem.className = 'mensagem erro';
        mensagem.textContent = 'Não há nada para copiar ainda.';
        return;
      }
      try {
        await navigator.clipboard.writeText(campo.value);
        mensagem.className = 'mensagem ok';
        mensagem.textContent = 'Copiado.';
      } catch (erro) {
        mensagem.className = 'mensagem erro';
        mensagem.textContent = 'Não consegui copiar — seleciona o texto manualmente.';
      }
    });
  }

  // Descarrega um ficheiro gerado pela página. Em claude.ai usa a capacidade
  // "downloads" do runtime de artifacts; fora dele (ex.: GitHub Pages, aberto
  // localmente) não existe essa capacidade, mas um <a download> comum funciona
  // num browser normal — por isso há aqui as duas vias, nunca só uma.
  async function descarregarFicheiro(filename, dataTexto) {
    const downloads = await obterDownloads();
    if (downloads) {
      try {
        await downloads.save({ filename, data: dataTexto });
        return { ok: true };
      } catch (erro) {
        const codigo = erro && erro.code;
        if (codigo === 'declined') return { ok: false, silencioso: true };
        if (codigo === 'too_large') return { ok: false, motivo: 'O ficheiro é grande demais para descarregar aqui.' };
        return { ok: false, motivo: 'Não consegui preparar o descarregamento (' + (codigo || 'erro desconhecido') + ').' };
      }
    }
    try {
      descarregarViaBlob(filename, dataTexto);
      return { ok: true };
    } catch (erro) {
      return { ok: false, motivo: 'Não consegui preparar o descarregamento neste browser.' };
    }
  }

  function descarregarViaBlob(filename, dataTexto) {
    const blob = new Blob([dataTexto], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function configurarPseudonimizar() {
    el('btn-pseudonimizar').addEventListener('click', async () => {
      const erroEl = el('pseudo-erro');
      const okEl = el('pseudo-ok');
      erroEl.textContent = '';
      okEl.textContent = '';

      const chaveTexto = el('pseudo-secret-key').value;
      if (!chaveTexto) {
        erroEl.textContent = 'Define uma chave primeiro (gera uma ou escreve a tua).';
        return;
      }
      const colunasEscolhidas = estado.headers
        .map((col) => ({ col, tipo: el(idColuna('tipo', col)).value }))
        .filter((x) => x.tipo);
      if (colunasEscolhidas.length === 0) {
        erroEl.textContent = 'Escolhe pelo menos uma coluna para pseudonimizar.';
        return;
      }

      const chaveBytes = LetheCrypto.paraBytes(chaveTexto);
      const novasLinhas = estado.rows.map((r) => ({ ...r }));
      let totalPseudonimizado = 0;

      for (const { col, tipo } of colunasEscolhidas) {
        const valoresOriginais = estado.rows.map((r) => r[col]);
        const { valores, contagem } = await LetheCrypto.pseudonimizarColuna(chaveBytes, valoresOriginais, tipo);
        valores.forEach((v, i) => {
          novasLinhas[i][col] = v;
        });
        totalPseudonimizado += contagem;
      }

      const csvTexto = LetheCsv.paraCsv(estado.headers, novasLinhas, estado.delimitador || ';');
      const nomeSaida = estado.nomeFicheiro.replace(/\.csv$/i, '') + '_pseudonimizado.csv';
      const resultado = await descarregarFicheiro(nomeSaida, csvTexto);
      if (resultado.ok) {
        okEl.textContent = `${totalPseudonimizado} valor(es) pseudonimizado(s) em ${colunasEscolhidas.length} coluna(s). Guarda a chave separada do ficheiro — sem ela, os pseudónimos não se repetem nem se revertem.`;
      } else if (!resultado.silencioso) {
        erroEl.textContent = resultado.motivo;
      }
    });
  }

  // ---------- Passo 5: relatório ----------

  function configurarRelatorio() {
    el('btn-gerar-relatorio').addEventListener('click', async () => {
      const erroEl = el('relatorio-erro');
      const okEl = el('relatorio-ok');
      erroEl.textContent = '';
      okEl.textContent = '';

      const html = LetheReport.gerarRelatorioHtml({
        nomeFicheiro: estado.nomeFicheiro,
        headers: estado.headers,
        sugestoes: estado.sugestoes,
        risco: estado.risco,
      });
      const nomeSaida = estado.nomeFicheiro.replace(/\.csv$/i, '') + '_relatorio.html';
      const resultado = await descarregarFicheiro(nomeSaida, html);
      if (resultado.ok) {
        okEl.textContent = 'Relatório descarregado.';
      } else if (!resultado.silencioso) {
        erroEl.textContent = resultado.motivo;
      }
    });
  }

  // ---------- arranque ----------

  document.addEventListener('DOMContentLoaded', () => {
    configurarUpload();
    configurarRisco();
    configurarChave();
    configurarPseudonimizar();
    configurarRelatorio();
  });
})();
