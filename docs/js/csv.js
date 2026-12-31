/* LETHE — leitura e escrita de CSV ao estilo PT-PT.
   Espelha, em JavaScript, a lógica já testada em src/lethe/csv_utils.py. */
(function (global) {
  'use strict';

  function detetarEncoding(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
      return { texto: new TextDecoder('utf-8').decode(bytes.slice(3)), encoding: 'utf-8-sig' };
    }
    try {
      return { texto: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'utf-8' };
    } catch (e) {
      /* não era utf-8 válido, tenta a seguir */
    }
    try {
      return { texto: new TextDecoder('windows-1252').decode(bytes), encoding: 'cp1252' };
    } catch (e) {
      /* cai para latin-1, que nunca falha */
    }
    return { texto: new TextDecoder('iso-8859-1').decode(bytes), encoding: 'latin-1' };
  }

  function detetarDelimitador(amostra) {
    const primeiraLinha = amostra.split(/\r\n|\r|\n/)[0] || '';
    const pv = (primeiraLinha.match(/;/g) || []).length;
    const vg = (primeiraLinha.match(/,/g) || []).length;
    return pv >= vg ? ';' : ',';
  }

  function parseCsv(texto, delimitador) {
    const linhas = [];
    let linhaAtual = [];
    let campoAtual = '';
    let dentroAspas = false;
    let i = 0;
    const n = texto.length;
    while (i < n) {
      const ch = texto[i];
      if (dentroAspas) {
        if (ch === '"') {
          if (texto[i + 1] === '"') {
            campoAtual += '"';
            i += 2;
            continue;
          }
          dentroAspas = false;
          i++;
          continue;
        }
        campoAtual += ch;
        i++;
        continue;
      }
      if (ch === '"') {
        dentroAspas = true;
        i++;
        continue;
      }
      if (ch === delimitador) {
        linhaAtual.push(campoAtual);
        campoAtual = '';
        i++;
        continue;
      }
      if (ch === '\r') {
        i++;
        continue;
      }
      if (ch === '\n') {
        linhaAtual.push(campoAtual);
        campoAtual = '';
        linhas.push(linhaAtual);
        linhaAtual = [];
        i++;
        continue;
      }
      campoAtual += ch;
      i++;
    }
    if (campoAtual !== '' || linhaAtual.length > 0) {
      linhaAtual.push(campoAtual);
      linhas.push(linhaAtual);
    }
    while (linhas.length && linhas[linhas.length - 1].length === 1 && linhas[linhas.length - 1][0] === '') {
      linhas.pop();
    }
    return tabelaDeMatriz(linhas);
  }

  // A primeira linha são os títulos. Serve ao CSV e ao Excel.
  function tabelaDeMatriz(linhas) {
    if (linhas.length === 0) return { headers: [], rows: [] };
    // O Excel não guarda células vazias no fim: a linha de títulos pode ser mais curta.
    const largura = linhas.reduce((m, l) => Math.max(m, l.length), 0);
    const titulos = Array.from({ length: largura }, (_, i) => linhas[0][i] ?? '');
    const dados = linhas.slice(1);
    const colunas = colunasUteis(titulos, dados);
    return {
      headers: colunas.map(([h]) => h),
      rows: dados.map((campos) => Object.fromEntries(
        colunas.map(([h, i]) => [h, campos[i] !== undefined ? campos[i] : ''])
      )),
    };
  }

  // Devolve [nome, posição] das colunas a manter. Cada linha é indexada pelo nome, por isso
  // dois nomes iguais fariam desaparecer uma coluna sem aviso: aí recusamos o ficheiro.
  // Colunas sem nome e sem dados são restos do Excel e ignoram-se.
  function colunasUteis(cabecalho, dados) {
    const colunas = cabecalho
      .map((h, i) => [h, i])
      .filter(([h, i]) => h.trim() !== '' || dados.some((campos) => (campos[i] || '').trim() !== ''));
    if (colunas.filter(([h]) => h.trim() === '').length > 1) {
      throw Object.assign(new Error('há várias colunas sem nome que têm dados. Dá um nome a cada uma e volta a carregar.'), { codigo: 'sem_nome' });
    }
    const nomes = colunas.map(([h]) => h);
    const repetidos = [...new Set(nomes.filter((h, i) => nomes.indexOf(h) !== i))];
    if (repetidos.length) {
      throw Object.assign(
        new Error(`há colunas com o mesmo nome: ${repetidos.join(', ')}. Muda o nome de uma delas e volta a carregar.`),
        { codigo: 'repetidas', colunas: repetidos }
      );
    }
    return colunas;
  }

  function lerCsvDeArrayBuffer(arrayBuffer) {
    const { texto, encoding } = detetarEncoding(arrayBuffer);
    const delimitador = detetarDelimitador(texto);
    const { headers, rows } = parseCsv(texto, delimitador);
    return { headers, rows, encoding, delimitador };
  }

  // Um valor que comece por = + - @ pode ser executado como fórmula ao abrir no Excel.
  // Números e telefones ficam como estão.
  function neutralizarFormula(valor) {
    const texto = valor == null ? '' : String(valor);
    if (!/^[=+\-@\t\r]/.test(texto) || /^[+-]?[\d\s.,]+$/.test(texto)) return texto;
    return `'${texto}`;
  }

  function precisaDeAspas(valor, delimitador) {
    return valor.includes(delimitador) || valor.includes('"') || valor.includes('\n') || valor.includes('\r');
  }

  function escaparCampo(valor, delimitador) {
    valor = valor == null ? '' : String(valor);
    if (precisaDeAspas(valor, delimitador)) {
      return '"' + valor.replace(/"/g, '""') + '"';
    }
    return valor;
  }

  function paraCsv(headers, rows, delimitador) {
    delimitador = delimitador || ';';
    const linhas = [headers.map((h) => escaparCampo(h, delimitador)).join(delimitador)];
    for (const row of rows) {
      linhas.push(headers.map((h) => escaparCampo(row[h], delimitador)).join(delimitador));
    }
    return '\uFEFF' + linhas.join('\r\n') + '\r\n';
  }

  global.LetheCsv = { detetarEncoding, detetarDelimitador, parseCsv, lerCsvDeArrayBuffer, tabelaDeMatriz, paraCsv, neutralizarFormula };
})(typeof window !== 'undefined' ? window : globalThis);
