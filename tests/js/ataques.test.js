const test = require('node:test');
const assert = require('node:assert/strict');
require('../../docs/js/generalizar.js');
require('../../docs/js/ataques.js');
const A = globalThis.LetheAtaques;
const G = globalThis.LetheGeneralizar;
const col = (...vs) => vs.map((v) => ({ v }));
const par = [{ a: 'v', b: 'v' }];

test('isolar conta os registos únicos', () => {
  const r = A.isolar(col('x', 'x', 'y'), ['v']);
  assert.equal(r.unicas, 1);
  assert.equal(r.k, 1);
  assert.equal(r.estado, 'conseguido');
  assert.deepEqual(r.indicesUnicos, [2]);
  assert.equal(r.emGruposPequenos, 3);
  assert.equal(A.isolar(col('x', 'x'), ['v']).estado, 'resistiu');
});

test('valores em falta saem do teste e são contados', () => {
  const r = A.isolar(col('x', 'x', null), ['v']);
  assert.equal(r.excluidas, 1);
  assert.equal(r.testadas, 2);
  assert.equal(r.estado, 'resistiu');
});

test('dois grupos diferentes nunca se juntam por causa do separador', () => {
  const r = A.isolar([{ a: 'x\u0001y', b: 'z' }, { a: 'x', b: 'y\u0001z' }], ['a', 'b']);
  assert.equal(r.unicas, 2);
});

test('ligar só aceita pares únicos dos dois lados', () => {
  assert.deepEqual(A.ligar(col('p', 'q'), col('z', 'q'), par).ligacoes, [{ indiceA: 1, indiceB: 1 }]);
  assert.equal(A.ligar(col('q'), col('q', 'q'), par).ligacoes.length, 0);
  assert.equal(A.ligar(col('q', 'q'), col('q'), par).ligacoes.length, 0);
  assert.equal(A.ligar(col('q'), null, par).estado, 'nao_testado');
  assert.equal(A.ligar(col('q'), [], par).estado, 'nao_testado');
});

test('ligar encontra o par quando os dois ficheiros têm a mesma generalização', () => {
  const a = [{ v: '07/03/1984' }];
  const b = [{ v: '1984-03-07' }];
  const c = { v: { tipo: 'data', nivel: 'ano' } };
  assert.equal(A.ligar(G.generalizarLinhas(a, c), G.generalizarLinhas(b, c), par).ligacoes.length, 1);
  assert.equal(A.ligar(G.generalizarLinhas(a, c), b, par).ligacoes.length, 0);
});

function grupo(g, valores) { return valores.map((d) => ({ g, d })); }

test('inferir aplica o limiar de 90%', () => {
  const resto = grupo('r', ['b', 'c', 'e', 'f', 'b', 'c', 'e', 'f', 'b', 'c']);
  const nove = A.inferir([...grupo('g', [...Array(9).fill('a'), 'b']), ...resto], ['g'], 'd');
  assert.equal(nove.reveladas, 10);
  assert.equal(nove.estado, 'conseguido');
  assert.equal(nove.grupos[0].valor, 'a');
  const oito = A.inferir([...grupo('g', [...Array(8).fill('a'), 'b', 'b']), ...resto], ['g'], 'd');
  assert.equal(oito.estado, 'resistiu');
});

test('inferir ignora o que já se sabia sem o grupo e os grupos de um', () => {
  assert.equal(A.inferir(grupo('g', Array(10).fill('a')), ['g'], 'd').estado, 'resistiu');
  const sos = [...grupo('1', ['a']), ...grupo('2', ['b']), ...grupo('3', ['c'])];
  const r = A.inferir(sos, ['g'], 'd');
  assert.equal(r.reveladas, 0);
  assert.equal(r.lMin, 1);
  assert.equal(A.inferir(sos, ['g'], null).estado, 'nao_testado');
});

test('sem linhas não há resultado positivo nem NaN', () => {
  for (const r of [A.isolar([], ['v']), A.ligar([], col('x'), par), A.inferir([], ['v'], 'd'), A.isolar(col(null), ['v'])]) {
    assert.equal(r.estado, 'nao_testado');
    assert.equal(r.percentagem, 0);
  }
});

test('10 000 linhas em menos de 2 segundos', () => {
  const linhas = Array.from({ length: 10000 }, (_, i) => ({ v: String(i % 7000), w: String(i % 13), d: String(i % 5) }));
  const t = performance.now();
  A.isolar(linhas, ['v', 'w']);
  A.ligar(linhas, linhas, [{ a: 'v', b: 'v' }, { a: 'w', b: 'w' }]);
  A.inferir(linhas, ['v', 'w'], 'd');
  assert.ok(performance.now() - t < 2000);
});

test('inferir compara com o ficheiro de partida, não com o que sobrou', () => {
  const partida = [...grupo('g', Array(6).fill('a')), ...['b', 'c', 'e', 'f'].map((d, i) => ({ g: `s${i}`, d }))];
  const r = A.inferir(partida.slice(0, 6), ['g'], 'd', 0.9, partida);
  assert.equal(r.estado, 'conseguido');
  assert.equal(r.reveladas, 6);
});
