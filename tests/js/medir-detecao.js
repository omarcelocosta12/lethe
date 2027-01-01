// Mede a deteção num ficheiro anotado: [[TIPO:texto]]. Uso: node tests/js/medir-detecao.js ficheiro [--ver]
const fs = require('node:fs');
for (const f of ['validators', 'nomes-pt', 'texto-livre']) require(`../../docs/js/${f}.js`);

function anotado(linha) {
  const certos = [];
  let texto = '';
  let fim = 0;
  for (const m of linha.matchAll(/\[\[([A-Z]+):(.+?)\]\]/g)) {
    texto += linha.slice(fim, m.index);
    certos.push({ tipo: m[1], inicio: texto.length, fim: texto.length + m[2].length });
    texto += m[2];
    fim = m.index + m[0].length;
  }
  return { texto: texto + linha.slice(fim), certos };
}

function medir(ficheiro, ver = () => {}) {
  const tipos = {};
  const de = (t) => (tipos[t] ??= { casos: 0, tapados: 0, parte: 0, avisos: 0, falsos: 0 });
  let limpas = 0;
  let limpasComAviso = 0;
  for (const linha of fs.readFileSync(ficheiro, 'utf-8').split('\n').filter(Boolean)) {
    const { texto, certos } = anotado(linha);
    const achados = globalThis.LetheTextoLivre.encontrar(texto);
    const toca = (a, b) => a.inicio < b.fim && b.inicio < a.fim;
    const coberto = (i) => achados.some((a) => i >= a.inicio && i < a.fim) || !/[\p{L}\d]/u.test(texto[i]);
    for (const c of certos) {
      const x = de(c.tipo);
      x.casos++;
      const posicoes = [...Array(c.fim - c.inicio)].map((_, i) => c.inicio + i);
      if (posicoes.every(coberto)) x.tapados++;
      else { if (achados.some((a) => toca(a, c))) x.parte++; ver('FALHOU', c.tipo, texto.slice(c.inicio, c.fim), '|', texto); }
    }
    for (const a of achados) {
      const x = de(a.tipo);
      x.avisos++;
      if (!certos.some((c) => toca(a, c))) { x.falsos++; ver('A MAIS', a.tipo, texto.slice(a.inicio, a.fim), '|', texto); }
    }
    if (!certos.length) { limpas++; if (achados.length) limpasComAviso++; }
  }
  return { tipos, limpas, limpasComAviso };
}

module.exports = { medir };
if (require.main === module) {
  const r = medir(process.argv[2], process.argv[3] === '--ver' ? console.log : undefined);
  console.table(r.tipos);
  console.log(`linhas sem dados: ${r.limpas}, com aviso errado: ${r.limpasComAviso}`);
}
