const test = require('node:test');
const assert = require('node:assert/strict');
require('../../docs/js/generalizar.js');
require('../../docs/js/ataques.js');
require('../../docs/exemplo/dados.js');
const A = globalThis.LetheAtaques;
const G = globalThis.LetheGeneralizar;
const { hospital, clube, verdade } = globalThis.LetheExemplo;
const QI = ['nascimento', 'codigo_postal', 'sexo'];
const TODAS = [...QI, 'diagnostico'];
const PARES = QI.map((c) => ({ a: c, b: c }));
const config = (nascimento, postal, sexo) => ({
  nascimento: { tipo: 'data', nivel: nascimento },
  codigo_postal: { tipo: 'postal', nivel: postal },
  sexo: { tipo: 'categoria', nivel: sexo },
});

test('sem nomes, o ficheiro cai nos três ataques', () => {
  const c = config('original', 'original', 'original');
  const a = G.generalizarLinhas(hospital, c);
  const b = G.generalizarLinhas(clube, c);
  assert.ok(A.isolar(a, QI).percentagem > 50);
  const { ligacoes } = A.ligar(a, b, PARES);
  assert.ok(ligacoes.length >= 100);
  const certas = new Set(verdade.map((p) => p.join()));
  const acertos = ligacoes.filter((l) => certas.has(`${l.indiceA},${l.indiceB}`)).length;
  assert.ok(acertos / ligacoes.length >= 0.95);
  assert.ok(A.inferir(a, QI, 'diagnostico').reveladas >= 6);
});

test('a correção recomendada resiste aos três e mantém a utilidade', () => {
  const c = config('decada', 'removida', 'original');
  const a = G.suprimirPequenos(G.generalizarLinhas(hospital, c), QI, 5).linhas;
  const b = G.generalizarLinhas(clube, c);
  assert.ok(a.length >= 400);
  assert.equal(A.isolar(a, QI).estado, 'resistiu');
  assert.equal(A.isolar(a, TODAS).estado, 'resistiu');
  assert.equal(A.ligar(a, b, PARES).estado, 'resistiu');
  assert.equal(A.inferir(a, QI, 'diagnostico').estado, 'resistiu');
});

test('os números do README são os que o código dá', () => {
  const fs = require('node:fs');
  const conta = (n, p) => {
    const c = config(n, p, 'original');
    const a = G.generalizarLinhas(hospital, c);
    const l = A.ligar(a, G.generalizarLinhas(clube, c), PARES).ligacoes;
    const certas = new Set(verdade.map((x) => x.join()));
    return [A.isolar(a, QI).unicas, l.length, l.filter((x) => certas.has(`${x.indiceA},${x.indiceB}`)).length];
  };
  const [unicas, nomes] = conta('original', 'original');
  const [, ligados, certos] = conta('ano', '4');
  for (const f of ['README.md', 'README.pt.md']) {
    const texto = fs.readFileSync(`${__dirname}/../../${f}`, 'utf8');
    for (const n of [unicas, nomes, ligados, certos]) assert.ok(texto.includes(`**${n}**`), `${f}: falta ${n}`);
  }
});
