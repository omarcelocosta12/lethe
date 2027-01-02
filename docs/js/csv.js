/* LETHE — leitura e escrita de CSV ao estilo PT-PT.
   Espelha, em JavaScript, a lógica já testada em src/lethe/csv_utils.py. */
(function (global) {
  'use strict';

  function detetarEncoding(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
      return { texto: new TextDecoder('utf-8').decode(bytes.slice(3)), encoding: 'utf-8-sig' };
    }
    const marca = bytes[0] * 256 + bytes[1];
    const utf16 = marca === 0xfffe ? 'utf-16le' : marca === 0xfeff ? 'utf-16be' : null;
    if (utf16) return { texto: new TextDecoder(utf16).decode(bytes), encoding: utf16 };
    // Texto não tem bytes a zero: é outro tipo de ficheiro com a extensão trocada.
    if (bytes.includes(0)) throw Object.assign(new Error('o ficheiro não é de texto.'), { codigo: 'binario' });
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

  // Conta só o que está fora de aspas: um título como "Nome; apelido" não decide o separador.
  function detetarDelimitador(texto) {
    const contagem = { ';': 0, ',': 0, '\t': 0 };
    let dentroAspas = false;
    for (const ch of texto) {
      if (ch === '"') dentroAspas = !dentroAspas;
      else if (dentroAspas) continue;
      else if (ch === '\n' || ch === '\r') break;
      else if (ch in contagem) contagem[ch]++;
    }
    return Object.keys(contagem).reduce((m, d) => (contagem[d] > contagem[m] ? d : m));
  }

  // Umas aspas mal fechadas engolem os registos seguintes. Recusar é melhor do que ler mal.
  // A mensagem só tem o número da linha, nunca o conteúdo.
  function erroAspas(linha) {
    return Object.assign(new Error(`as aspas abertas na linha ${linha} não fecham bem.`), { codigo: 'aspas', linha });
  }

  function parseCsv(texto, delimitador) {
    const linhas = [];
    let linhaAtual = [];
    let campo = '';
    let numero = 1;
    const n = texto.length;
    const fecharCampo = () => { linhaAtual.push(campo); campo = ''; };
    const fecharLinha = () => { fecharCampo(); linhas.push(linhaAtual); linhaAtual = []; };
    for (let i = 0; i < n; i++) {
      const ch = texto[i];
      if (ch === '"' && campo.trim() === '') {
        const abertura = numero;
        campo = '';
        for (i++; i < n && (texto[i] !== '"' || texto[i + 1] === '"'); i++) {
          if (texto[i] === '"') i++;
          if (texto[i] === '\n') numero++;
          campo += texto[i];
        }
        if (i >= n) throw erroAspas(abertura);
        while (texto[i + 1] === ' ' && delimitador !== ' ') i++;
        const seguinte = texto[i + 1];
        if (seguinte !== undefined && ![delimitador, '\n', '\r'].includes(seguinte)) throw erroAspas(abertura);
      } else if (ch === delimitador) fecharCampo();
      else if (ch === '\n' || (ch === '\r' && texto[i + 1] !== '\n')) {
        fecharLinha();
        numero++;
      } else if (ch !== '\r') campo += ch;
    }
    if (campo !== '' || linhaAtual.length > 0) fecharLinha();
    const vazia = (l) => l.length === 1 && l[0] === '';
    while (linhas.length && vazia(linhas[linhas.length - 1])) linhas.pop();
    // Com várias colunas, uma linha em branco é só espaço entre registos.
    return tabelaDeMatriz(linhas.length && linhas[0].length > 1 ? linhas.filter((l) => !vazia(l)) : linhas);
  }

  // Acima disto o browser pode ficar sem memória a meio da análise.
  const LIMITES = { bytes: 50 * 1024 * 1024, registos: 300000, colunas: 1000, celulas: 4000000 };

  function erroGrande(limite) {
    return Object.assign(new Error('o ficheiro passa os limites.'), { codigo: 'grande', limite });
  }

  // A primeira linha são os títulos. Serve ao CSV e ao Excel.
  function tabelaDeMatriz(linhas, limites = LIMITES) {
    if (linhas.length === 0) return { headers: [], rows: [], desiguais: 0 };
    // O Excel não guarda células vazias no fim: a linha de títulos pode ser mais curta.
    const largura = linhas.reduce((m, l) => Math.max(m, l.length), 0);
    // Antes de criar a tabela: uma só linha enorme multiplicava-se por todas as outras.
    if (linhas.length - 1 > limites.registos) throw erroGrande('registos');
    if (largura > limites.colunas) throw erroGrande('colunas');
    if ((linhas.length - 1) * largura > limites.celulas) throw erroGrande('celulas');
    const titulos = Array.from({ length: largura }, (_, i) => linhas[0][i] ?? '');
    const dados = linhas.slice(1);
    const colunas = colunasUteis(titulos, dados);
    return {
      headers: colunas.map(([h]) => h),
      desiguais: dados.filter((l) => l.length !== linhas[0].length).length,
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
    return { ...parseCsv(texto, delimitador), encoding, delimitador };
  }

  // O que pode ter corrido mal na leitura. Só contagens e títulos, nunca valores.
  function avisos({ headers, rows, desiguais = 0 }) {
    const r = [];
    if (desiguais) r.push({ codigo: 'desiguais', n: desiguais });
    const vazias = headers.filter((h) => rows.every((l) => String(l[h]).trim() === ''));
    if (vazias.length && rows.length) r.push({ codigo: 'vazias', colunas: vazias });
    const vistas = new Map();
    let estranhos = 0;
    for (const l of rows) {
      const chave = JSON.stringify(headers.map((h) => l[h]));
      vistas.set(chave, (vistas.get(chave) || 0) + 1);
      if (chave.includes('\uFFFD')) estranhos++;
    }
    const iguais = [...vistas.values()].reduce((s, n) => s + (n > 1 ? n : 0), 0);
    // Com uma ou duas colunas, repetir é o normal e não um sinal de erro.
    if (iguais && headers.length > 2) r.push({ codigo: 'iguais', n: iguais });
    if (estranhos) r.push({ codigo: 'acentos', n: estranhos });
    return r;
  }

  // Um valor que comece por = + - @ pode ser executado como fórmula ao abrir no Excel.
  // O mesmo para os sinais de largura inteira, que há versões que também aceitam.
  // Números e telefones ficam como estão.
  function neutralizarFormula(valor) {
    const texto = valor == null ? '' : String(valor);
    if (!/^[=+\-@＝＋－＠\t\r\n]/.test(texto) || /^[+-]?[\d\s.,]+$/.test(texto)) return texto;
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

  global.LetheCsv = { LIMITES, erroGrande, avisos, detetarEncoding, detetarDelimitador, parseCsv, lerCsvDeArrayBuffer, tabelaDeMatriz, paraCsv, neutralizarFormula };
})(typeof window !== 'undefined' ? window : globalThis);
