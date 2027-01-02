/* LETHE — lê uma folha de um .xlsx no próprio browser, sem bibliotecas.
   Um .xlsx é um zip com ficheiros XML. Só se lê o necessário: textos, números e datas.
   As fórmulas contam pelo último resultado que o Excel guardou e as macros não se leem. */
(function (global) {
  'use strict';

  const MAXIMO = 200 * 1024 * 1024; // um zip pequeno pode esconder um ficheiro gigante
  const Csv = global.LetheCsv;
  // Um XML vazio comprime-se mil vezes: 190 KB podem dar 48 milhões de elementos e prender o
  // browser. 4 milhões de células, com texto dentro da célula, são 6 marcas cada.
  const MARCAS = 6 * Csv.LIMITES.celulas + 2 * Csv.LIMITES.registos;
  // A página só aceita texto transformado em documento por aqui (Trusted Types, na CSP).
  // O resultado é XML para ler e nunca entra na página.
  const politica = /** @type {any} */ (global).trustedTypes?.createPolicy('lethe-xml', { createHTML: (x) => x });

  function entradas(vista) {
    let fim = -1;
    for (let i = vista.byteLength - 22; i >= 0 && i > vista.byteLength - 66000; i--) {
      if (vista.getUint32(i, true) === 0x06054b50) { fim = i; break; }
    }
    if (fim < 0) throw new Error('não é um zip');
    const total = vista.getUint16(fim + 10, true);
    let p = vista.getUint32(fim + 16, true);
    const r = new Map();
    for (let i = 0; i < total; i++) {
      if (vista.getUint32(p, true) !== 0x02014b50) throw new Error('índice do zip inválido');
      const nomeLen = vista.getUint16(p + 28, true);
      const nome = new TextDecoder().decode(new Uint8Array(vista.buffer, vista.byteOffset + p + 46, nomeLen));
      r.set(nome.replace(/^\//, ''), {
        metodo: vista.getUint16(p + 10, true), comprimido: vista.getUint32(p + 20, true),
        tamanho: vista.getUint32(p + 24, true), inicio: vista.getUint32(p + 42, true),
      });
      p += 46 + nomeLen + vista.getUint16(p + 30, true) + vista.getUint16(p + 32, true);
    }
    return r;
  }

  // `gasto` soma o que já se descomprimiu de todo o livro, e não só deste ficheiro interno.
  async function extrair(vista, e, gasto) {
    if (gasto.bytes + e.tamanho > MAXIMO) throw Csv.erroGrande('descomprimido');
    const dados = e.inicio + 30 + vista.getUint16(e.inicio + 26, true) + vista.getUint16(e.inicio + 28, true);
    const bytes = new Uint8Array(vista.buffer, vista.byteOffset + dados, e.comprimido);
    if (e.metodo === 0) {
      gasto.bytes += bytes.length;
      return new TextDecoder().decode(bytes);
    }
    if (e.metodo !== 8) throw new Error('compressão desconhecida');
    const leitor = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    // Descodifica-se à medida que sai: o Safari não consegue reler de um Blob um texto muito grande.
    const descodificador = new TextDecoder();
    let texto = '';
    // O tamanho declarado pode mentir, por isso conta-se o que sai de facto.
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) break;
      gasto.bytes += value.length;
      if (gasto.bytes > MAXIMO) { await leitor.cancel(); throw Csv.erroGrande('descomprimido'); }
      texto += descodificador.decode(value, { stream: true });
    }
    return texto + descodificador.decode();
  }

  function xml(texto) {
    // Um Excel nunca traz DOCTYPE. Quem o traz pode querer encher a memória com entidades.
    if (/<!DOCTYPE/i.test(texto)) throw new Error('DOCTYPE não permitido');
    let marcas = 0;
    for (let i = texto.indexOf('<'); i >= 0; i = texto.indexOf('<', i + 1)) if (++marcas > MARCAS) throw Csv.erroGrande('celulas');
    const d = new DOMParser().parseFromString(politica ? politica.createHTML(texto) : texto, 'application/xml');
    if (d.getElementsByTagName('parsererror').length) throw new Error('XML inválido');
    return d;
  }
  const todos = (no, nome) => [...no.getElementsByTagNameNS('*', nome)];

  // Texto de uma célula ou de uma entrada partilhada, sem as anotações fonéticas (rPh).
  const textoDe = (no) => todos(no, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');

  function estilosDeData(doc) {
    const proprios = new Map(todos(doc, 'numFmt').map((n) => [n.getAttribute('numFmtId'), n.getAttribute('formatCode')]));
    const bloco = todos(doc, 'cellXfs')[0];
    if (!bloco) return [];
    return todos(bloco, 'xf').map((x) => {
      const id = x.getAttribute('numFmtId');
      if (proprios.has(id)) {
        const limpo = proprios.get(id).replace(/"[^"]*"|\[[^\]]*\]|\\./g, '');
        return /[dy]/i.test(limpo);
      }
      const n = Number(id);
      return (n >= 14 && n <= 17) || n === 22;
    });
  }

  function data(serie, desde1904) {
    // O Excel conta dias desde 30/12/1899 (o 29/02/1900 que nunca existiu está incluído).
    const dias = Math.floor(serie) + (desde1904 ? 1462 : 0);
    return new Date(Date.UTC(1899, 11, 30) + dias * 86400000).toISOString().slice(0, 10);
  }

  // Sem letras não há coluna: fica a posição que a célula ocupa na linha.
  function posicao(ref, i) {
    const letras = /^[A-Z]{1,3}(?=\d*$)/.exec(String(ref || '').toUpperCase());
    if (!letras) return i;
    let n = 0;
    for (const c of letras[0]) n = n * 26 + c.charCodeAt(0) - 64;
    return n - 1;
  }

  // `indice` é a folha a ler. Sem ele, a primeira que não esteja oculta.
  async function ler(buffer, indice = null) {
    const gasto = { bytes: 0 };
    const vista = new DataView(buffer);
    const zip = entradas(vista);
    const abrir = async (nome) => (zip.has(nome) ? xml(await extrair(vista, zip.get(nome), gasto)) : null);
    const livro = await abrir('xl/workbook.xml');
    const folhas = livro ? todos(livro, 'sheet') : [];
    if (!folhas.length) throw new Error('sem folhas');
    const rels = await abrir('xl/_rels/workbook.xml.rels');
    const oculta = (f) => /hidden/i.test(f.getAttribute('state') || '');
    const escolhida = indice ?? Math.max(0, folhas.findIndex((f) => !oculta(f)));
    const idFolha = [...folhas[escolhida].attributes].find((a) => a.localName === 'id' && a.name !== 'sheetId').value;
    const alvo = todos(rels, 'Relationship').find((r) => r.getAttribute('Id') === idFolha).getAttribute('Target');
    const folha = await abrir(alvo.startsWith('/') ? alvo.slice(1) : `xl/${alvo}`);
    const partilhados = await abrir('xl/sharedStrings.xml');
    const textos = partilhados ? todos(partilhados, 'si').map(textoDe) : [];
    const estilos = await abrir('xl/styles.xml');
    const eData = estilos ? estilosDeData(estilos) : [];
    const pr = todos(livro, 'workbookPr')[0];
    const desde1904 = Boolean(pr) && ['1', 'true'].includes(pr.getAttribute('date1904'));

    const linhas = todos(folha, 'row');
    if (linhas.length > Csv.LIMITES.registos + 1) throw Csv.erroGrande('registos');
    let largura = 0;
    const matriz = linhas.map((linha) => {
      const r = [];
      todos(linha, 'c').forEach((c, i) => {
        const ref = c.getAttribute('r');
        const tipo = c.getAttribute('t');
        const v = todos(c, 'v')[0];
        let valor = v ? v.textContent : '';
        if (tipo === 's') valor = textos[Number(valor)] ?? '';
        else if (tipo === 'inlineStr') valor = textoDe(c);
        else if (tipo === 'b') valor = valor === '1' ? 'sim' : 'não';
        else if (tipo === 'd') valor = valor.slice(0, 10);
        else if (!tipo || tipo === 'n') {
          if (valor !== '' && eData[Number(c.getAttribute('s') || 0)]) valor = data(Number(valor), desde1904);
          else if (/e/i.test(valor)) valor = String(Number(valor));
        }
        const coluna = posicao(ref, i);
        // Células vazias só com formatação podem ir até à última coluna da folha.
        if (valor === '') return;
        if (coluna >= Csv.LIMITES.colunas) throw Csv.erroGrande('colunas');
        r[coluna] = valor;
      });
      // Conta-se já aqui: a tabela tem em todas as linhas a largura da maior.
      largura = Math.max(largura, r.length);
      if (largura * (linhas.length - 1) > Csv.LIMITES.celulas) throw Csv.erroGrande('celulas');
      return Array.from(r, (x) => x ?? '');
    }).filter((l) => l.some((x) => x.trim() !== ''));
    return { matriz, indice: escolhida, folhas: folhas.map((f) => ({ nome: f.getAttribute('name'), oculta: oculta(f) })) };
  }

  global.LetheXlsx = { ler };
})(window);
