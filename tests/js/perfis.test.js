const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const JS = path.join(__dirname, '../../docs/js');
for (const f of ['generalizar', 'validators', 'classificar', 'perfis', 'textos', 'textos-lethe']) require(path.join(JS, f));
const { LethePerfis: P, LetheTextosPagina: T } = globalThis;

const col = (coluna, papel = 'outro', revista = null) => ({ coluna, papel, revista });

test('lembra colunas que ficaram por classificar e que na área costumam importar', () => {
  const colunas = [col('nif', 'direto'), col('turma'), col('Nota final'), col('cacifo'), col('data_avaliacao')];
  assert.deepEqual(P.lembretes('educacao', colunas), [{ indice: 1, coluna: 'turma', papel: 'qi' }, { indice: 2, coluna: 'Nota final', papel: 'sensivel' }]);
  assert.deepEqual(P.lembretes('rh', colunas).map((l) => l.coluna), ['data_avaliacao']);
});

test('uma pista curta só vale como palavra inteira', () => {
  assert.deepEqual(P.lembretes('educacao', [col('anotacoes'), col('anos'), col('notario')]).map((l) => l.coluna), ['anos']);
});

test('não insiste com quem já decidiu nem com colunas já classificadas', () => {
  assert.deepEqual(P.lembretes('financas', [col('saldo', 'outro', 'confirmada'), col('saldo', 'sensivel'), col('saldo', 'outro', 'mudada')]), []);
});

test('sem área escolhida, ou com uma desconhecida, não há lembretes', () => {
  for (const p of ['', 'outra']) assert.deepEqual(P.lembretes(p, [col('saldo')]), []);
});

test('não muda as colunas que recebe', () => {
  const colunas = [Object.freeze(col('saldo'))];
  assert.equal(P.lembretes('financas', Object.freeze(colunas)).length, 1);
});

test('cada área tem as três listas de dicas nas duas línguas, com o mesmo tamanho', () => {
  assert.deepEqual(P.NOMES, ['saude', 'rh', 'educacao', 'financas']);
  for (const p of P.NOMES) for (const x of ['identifica', 'sensivel', 'listas']) {
    assert.ok(T.pt[`perfil_${p}_${x}`].length >= 3);
    assert.equal(T.pt[`perfil_${p}_${x}`].length, T.en[`perfil_${p}_${x}`].length);
  }
});

test('nenhum cálculo sabe que os perfis existem', () => {
  for (const f of ['generalizar', 'ataques', 'analise', 'classificar', 'painel', 'qualidade', 'sugerir', 'comparar', 'texto-livre', 'validators']) {
    assert.doesNotMatch(fs.readFileSync(path.join(JS, `${f}.js`), 'utf8'), /LethePerfis|estado\.perfil/);
  }
});
