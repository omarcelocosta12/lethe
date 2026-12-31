const test = require('node:test');
const assert = require('node:assert/strict');
require('../../docs/js/csv.js');
const ler = (t) => globalThis.LetheCsv.lerCsvDeArrayBuffer(new TextEncoder().encode(t).buffer);

test('recusa colunas com o mesmo nome em vez de perder uma delas', () => {
  assert.throws(() => ler('nome;nif;nif\nAna;1;2\n'), /mesmo nome.*nif/);
});

test('ignora colunas sem nome e sem dados, comuns no Excel', () => {
  const r = ler('nome;nif;;\nAna;1;;\n');
  assert.deepEqual(r.headers, ['nome', 'nif']);
  assert.deepEqual(r.rows, [{ nome: 'Ana', nif: '1' }]);
});

test('recusa colunas sem nome que têm dados e se atropelam', () => {
  assert.throws(() => ler('nome;;\nAna;1;2\n'), /sem nome/);
});

test('um ficheiro normal continua a ler-se', () => {
  assert.deepEqual(ler('a;b\n1;2\n').rows, [{ a: '1', b: '2' }]);
});

test('uma coluna sem nome mas com dados não perde os dados', () => {
  assert.deepEqual(ler('nome;;\nAna;1;\n').rows, [{ nome: 'Ana', '': '1' }]);
});
