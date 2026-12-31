/* LETHE — lê a primeira folha de um .xlsx no próprio browser, sem bibliotecas.
   Um .xlsx é um zip com ficheiros XML. Só se lê o necessário: textos, números e datas.
   As fórmulas contam pelo último resultado que o Excel guardou. */
(function (global) {
  'use strict';

  const MAXIMO = 200 * 1024 * 1024; // um zip pequeno pode esconder um ficheiro gigante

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

  async function extrair(vista, e) {
    if (e.tamanho > MAXIMO) throw new Error('ficheiro demasiado grande');
    const dados = e.inicio + 30 + vista.getUint16(e.inicio + 26, true) + vista.getUint16(e.inicio + 28, true);
    const bytes = new Uint8Array(vista.buffer, vista.byteOffset + dados, e.comprimido);
    if (e.metodo === 0) return new TextDecoder().decode(bytes);
    if (e.metodo !== 8) throw new Error('compressão desconhecida');
    const leitor = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const partes = [];
    let lidos = 0;
    // O tamanho declarado pode mentir, por isso conta-se o que sai de facto.
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) break;
      lidos += value.length;
      if (lidos > MAXIMO) { await leitor.cancel(); throw new Error('ficheiro demasiado grande'); }
      partes.push(value);
    }
    return new Blob(partes).text();
  }

  function xml(texto) {
    const d = new DOMParser().parseFromString(texto, 'application/xml');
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

  function posicao(ref) {
    let n = 0;
    for (const c of ref.replace(/\d+$/, '')) n = n * 26 + c.charCodeAt(0) - 64;
    return n - 1;
  }

  async function ler(buffer) {
    const vista = new DataView(buffer);
    const zip = entradas(vista);
    const abrir = async (nome) => (zip.has(nome) ? xml(await extrair(vista, zip.get(nome))) : null);
    const livro = await abrir('xl/workbook.xml');
    const folhas = livro ? todos(livro, 'sheet') : [];
    if (!folhas.length) throw new Error('sem folhas');
    const rels = await abrir('xl/_rels/workbook.xml.rels');
    const idFolha = [...folhas[0].attributes].find((a) => a.localName === 'id' && a.name !== 'sheetId').value;
    const alvo = todos(rels, 'Relationship').find((r) => r.getAttribute('Id') === idFolha).getAttribute('Target');
    const folha = await abrir(alvo.startsWith('/') ? alvo.slice(1) : `xl/${alvo}`);
    const partilhados = await abrir('xl/sharedStrings.xml');
    const textos = partilhados ? todos(partilhados, 'si').map(textoDe) : [];
    const estilos = await abrir('xl/styles.xml');
    const eData = estilos ? estilosDeData(estilos) : [];
    const pr = todos(livro, 'workbookPr')[0];
    const desde1904 = Boolean(pr) && ['1', 'true'].includes(pr.getAttribute('date1904'));

    const matriz = todos(folha, 'row').map((linha) => {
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
        r[ref ? posicao(ref) : i] = valor;
      });
      return Array.from(r, (x) => x ?? '');
    }).filter((l) => l.some((x) => x.trim() !== ''));
    return { matriz, folha: folhas[0].getAttribute('name'), folhas: folhas.length };
  }

  global.LetheXlsx = { ler };
})(window);
