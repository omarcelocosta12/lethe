const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['generalizar', 'ataques', 'validators', 'csv', 'classificar', 'analise']) require(`../../docs/js/${f}.js`);
const N = globalThis.LetheAnalise;
const K = globalThis.LetheClassificar;
const C = globalThis.LetheCsv;

const linhas = [
  { nome: 'Ana', nif: '100000002', nascimento: '1984-03-07', cp: '4700-123', sexo: 'F', idade: '40', diagnostico: 'Asma', obs: 'x' },
  { nome: 'Rui', nif: '100000371', nascimento: '1984-09-01', cp: '4700-200', sexo: 'M', idade: '40', diagnostico: 'Gripe', obs: 'y' },
];
const cab = Object.keys(linhas[0]);
const qi = (coluna, tipo, nivel = 'original') => ({ coluna, papel: 'qi', tipo, nivel });
const sens = (coluna) => ({ coluna, papel: 'sensivel', tipo: 'categoria', nivel: 'original' });
const outro = (coluna, papel = 'outro') => ({ coluna, papel, tipo: 'categoria', nivel: 'original' });

test('classificar sugere o papel e o tipo de cada coluna', () => {
  const r = Object.fromEntries(K.classificar(cab, linhas).map((c) => [c.coluna, `${c.papel}/${c.tipo}`]));
  assert.deepEqual(r, {
    nome: 'direto/categoria', nif: 'direto/numero', nascimento: 'qi/data', cp: 'qi/postal', sexo: 'qi/categoria',
    idade: 'qi/numero', diagnostico: 'sensivel/categoria', obs: 'outro/categoria',
  });
});

test('isolar conta também as outras colunas que ficam, mas não as retiradas', () => {
  const l = [{ s: 'F', o: '1' }, { s: 'F', o: '2' }];
  const fica = N.analisar(l, { colunas: [qi('s', 'categoria'), outro('o')], minimo: 1 });
  assert.equal(fica.isolar.unicas, 0);
  assert.equal(fica.isolarTodas.unicas, 2);
  assert.equal(fica.estadoIsolar, 'conseguido');
  const sai = N.analisar(l, { colunas: [qi('s', 'categoria'), outro('o', 'retirar')], minimo: 1 });
  assert.equal(sai.estadoIsolar, 'resistiu');
});

test('um valor vazio noutra coluna não tira a linha do teste', () => {
  const l = [{ s: 'F', o: '' }, { s: 'F', o: '2' }];
  assert.equal(N.analisar(l, { colunas: [qi('s', 'categoria'), outro('o')], minimo: 1 }).isolarTodas.testadas, 2);
});

test('sem colunas que ajudem a identificar nada foi testado', () => {
  const r = N.analisar([{ o: '1' }], { colunas: [outro('o')], minimo: 1 });
  assert.equal(r.estadoIsolar, 'nao_testado');
  assert.equal(r.ligar.estado, 'nao_testado');
  assert.equal(r.inferir.estado, 'nao_testado');
});

test('liga com nomes de coluna diferentes e generaliza a lista também', () => {
  const l = [{ n: '1984-03-07' }, { n: '1990-01-01' }];
  const auxiliar = { linhas: [{ nasc: '07/03/1984', nome: 'Ana' }], mapa: { n: 'nasc' } };
  const r = N.analisar(l, { colunas: [qi('n', 'data', 'ano')], minimo: 1, auxiliar });
  assert.equal(r.ligar.ligacoes.length, 1);
  assert.equal(N.analisar(l, { colunas: [qi('n', 'data')], minimo: 1, auxiliar: { ...auxiliar, mapa: {} } }).ligar.estado, 'nao_testado');
});

test('com várias colunas sensíveis conta a que mais revela', () => {
  const l = [...Array(4)].map((_, i) => ({ g: i < 2 ? 'a' : 'b', s1: String(i), s2: i < 2 ? 'x' : String(i) }));
  const r = N.analisar(l, { colunas: [qi('g', 'categoria'), sens('s1'), sens('s2')], minimo: 1 });
  assert.equal(r.inferir.coluna, 's2');
  assert.equal(r.inferir.reveladas, 2);
});

test('exportar mantém valores originais, aplica níveis e tira o que deve sair', () => {
  const colunas = [
    { ...outro('nome', 'direto'), tratamento: 'retirar' }, { ...outro('nif', 'direto'), tratamento: 'pseudonimizar' },
    qi('nascimento', 'data', 'ano'), qi('cp', 'postal', 'removida'), qi('sexo', 'categoria'), outro('idade'),
    sens('diagnostico'), outro('obs', 'retirar'),
  ];
  const r = N.exportar(linhas, colunas, [0], { nif: ['NIF_a', 'NIF_b'] });
  assert.deepEqual(r.headers, ['nif', 'nascimento', 'sexo', 'idade', 'diagnostico']);
  assert.deepEqual(r.rows, [{ nif: 'NIF_a', nascimento: '1984', sexo: 'F', idade: '40', diagnostico: 'Asma' }]);
});

test('exportar recusa sair com um identificador por tratar', () => {
  assert.throws(() => N.exportar(linhas, [{ ...outro('nif', 'direto'), tratamento: 'pseudonimizar' }], [0], {}), /nif/);
});

test('as linhas retiradas são as dos grupos pequenos', () => {
  const l = ['a', 'a', 'b'].map((s) => ({ s }));
  assert.deepEqual(N.analisar(l, { colunas: [qi('s', 'categoria')], minimo: 2 }).mantidos, [0, 1]);
});

test('fórmulas no CSV ficam sem efeito, números e telefones não mudam', () => {
  for (const v of ['＝1+1', '＋cmd', '－x', '＠SUM(A1)', '\n=1']) assert.equal(C.neutralizarFormula(v), `'${v}`);
  for (const v of ['=1+1', '+cmd', '-x', '@SUM(A1)', '\t=1']) assert.equal(C.neutralizarFormula(v), `'${v}`);
  for (const v of ['-5', '+351 912 345 678', '-1,5', 'a=b', '']) assert.equal(C.neutralizarFormula(v), v);
});

test('10 000 linhas analisadas em menos de 2 segundos', () => {
  const l = Array.from({ length: 10000 }, (_, i) => ({ n: `19${50 + (i % 50)}-01-0${1 + (i % 9)}`, s: i % 2 ? 'F' : 'M', d: String(i % 7) }));
  const t = performance.now();
  N.analisar(l, { colunas: [qi('n', 'data'), qi('s', 'categoria'), sens('d')], minimo: 5, auxiliar: { linhas: l, mapa: { n: 'n', s: 's' } } });
  assert.ok(performance.now() - t < 2000);
});

test('retirar registos únicos não deixa grupos pequenos nem novos únicos para trás', () => {
  const l = [...Array(5)].map(() => ({ s: 'F', o: 'x' }));
  l[0].o = 'raro';
  const outros = [...Array(6)].map(() => ({ s: 'M', o: 'x' }));
  const r = N.analisar([...l, ...outros], { colunas: [qi('s', 'categoria'), outro('o')], minimo: 5, tirarUnicos: true });
  // Sai o raro; o grupo F fica com 4 e por isso sai também.
  assert.deepEqual(r.mantidos, [5, 6, 7, 8, 9, 10]);
  assert.equal(r.estadoIsolar, 'resistiu');
});
