const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['generalizar', 'ataques', 'validators', 'csv', 'classificar', 'analise', 'painel', 'sugerir', 'comparar']) require(`../../docs/js/${f}.js`);
const { LetheGeneralizar: G, LetheAnalise: N, LethePainel: P, LetheSugerir: S, LetheComparar: C } = globalThis;

const col = (coluna, papel, tipo = 'categoria', extra = {}) => ({ coluna, papel, tipo, nivel: 'original', tratamento: 'retirar', ...extra });
const profissoes = (raras) => [...Array(12).fill('Professor'), ...Array(8).fill('médica'), ...raras].map((profissao, i) => ({ id: `p${i}`, profissao, doenca: i % 2 ? 'asma' : 'gripe' }));

function comparar(linhas, colunas, o = {}) {
  const originais = colunas.map((c) => ({ ...c, nivel: 'original' }));
  const antes = N.analisar(linhas, { colunas: originais, minimo: 1, pessoa: o.pessoa ?? null, auxiliar: o.auxiliar });
  const depois = N.analisar(linhas, { colunas, minimo: 1, pessoa: null, ...o });
  return C.comparar({
    antes, depois, colunas, registos: linhas.length, minimo: o.minimo ?? 1, tirarUnicos: Boolean(o.tirarUnicos), tirarIlegiveis: Boolean(o.tirarIlegiveis),
    resumoAntes: P.resumir({ colunas: originais, resultado: antes }), resumoDepois: P.resumir({ colunas, resultado: depois }), ...o.texto,
  });
}

// ---------- juntar valores raros ----------

test('junta os valores de menos de 5 pessoas e mantém os outros', () => {
  const r = G.generalizarLinhas(profissoes(['faroleiro', 'Médica ', '', 'falcoeiro']), { profissao: { tipo: 'categoria', nivel: 'raros' } });
  assert.deepEqual(r.slice(-4).map((l) => l.profissao), ['[outros]', 'medica', null, '[outros]']);
  assert.equal(r[0].profissao, 'professor');
});

test('raro conta pessoas e não registos', () => {
  const linhas = [...Array(9)].map((_, i) => ({ quem: i < 6 ? 'a' : `b${i}`, c: i < 6 ? 'x' : 'y' }));
  const r = N.analisar(linhas, { colunas: [col('c', 'qi', 'categoria', { nivel: 'raros' })], minimo: 1, pessoa: 'quem' });
  assert.deepEqual([r.distintos.c, r.isolar.unicas], [1, 0]);
});

test('uma só pessoa com um valor raro continua única', () => {
  const r = N.analisar(profissoes(['faroleiro']), { colunas: [col('profissao', 'qi', 'categoria', { nivel: 'raros' })], minimo: 1 });
  assert.deepEqual([r.isolar.unicas, r.estadoIsolar], [1, 'conseguido']);
});

test('a outra lista junta os mesmos valores, mesmo os que não existem no ficheiro', () => {
  const colunas = [col('profissao', 'qi', 'categoria', { nivel: 'raros' })];
  const linhas = profissoes(['faroleiro']);
  const mapa = { profissao: 'prof' };
  const um = N.analisar(linhas, { colunas, minimo: 1, auxiliar: { linhas: [{ prof: 'Faroleiro' }], mapa } });
  assert.equal(um.ligar.ligacoes.length, 1);
  const dois = N.analisar(linhas, { colunas, minimo: 1, auxiliar: { linhas: [{ prof: 'Faroleiro' }, { prof: 'oleiro' }], mapa } });
  assert.equal(dois.ligar.ligacoes.length, 0);
});

test('o ficheiro exportado leva [OUTROS] e a escrita original dos restantes', () => {
  const linhas = profissoes(['faroleiro', '']);
  const colunas = [col('id', 'direto'), col('profissao', 'qi', 'categoria', { nivel: 'raros' })];
  const r = N.analisar(linhas, { colunas, minimo: 1 });
  const { rows } = N.exportar(linhas, colunas, r.mantidos, {}, r.comuns);
  assert.deepEqual([rows[0], rows.at(-2), rows.at(-1)], [{ profissao: 'Professor' }, { profissao: '[OUTROS]' }, { profissao: '' }]);
  assert.throws(() => N.exportar(linhas, colunas, r.mantidos, {}));
});

test('a sugestão junta valores raros quando isso perde menos do que retirar a coluna', async () => {
  const linhas = profissoes(['faroleiro', 'falcoeiro', 'oleiro', 'tanoeiro', 'moleiro', 'sineiro']);
  const s = await S.sugerir(linhas, { colunas: [col('profissao', 'qi'), col('doenca', 'sensivel')], auxiliar: null });
  assert.deepEqual([s.resultado, s.niveis.profissao, s.tirarUnicos], ['resiste', 'raros', false]);
});

// ---------- antes e depois ----------

test('lista o que foi feito a cada coluna e ao ficheiro', () => {
  const linhas = profissoes(['faroleiro']);
  const r = comparar(linhas, [
    col('id', 'direto'), col('nif', 'direto', 'categoria', { tratamento: 'pseudonimizar' }), col('profissao', 'qi', 'categoria', { nivel: 'raros' }),
    col('idade', 'qi', 'numero', { nivel: 'removida' }), col('doenca', 'sensivel'), col('obs', 'retirar'),
  ], { minimo: 5, tirarIlegiveis: true, texto: { tapado: ['doenca'], organizacoes: [] } });
  assert.deepEqual(r.transformacoes.map((x) => [x.codigo, x.coluna ?? x.colunas ?? x.minimo ?? null]), [
    ['retirada', 'id'], ['pseudonimo', 'nif'], ['nivel', 'profissao'], ['retirada', 'idade'], ['retirada', 'obs'],
    ['texto', ['doenca']], ['ilegiveis', null], ['minimo', 5],
  ]);
  assert.deepEqual(r.colunas, { antes: 6, depois: 3 });
});

test('sem correções não há nada a comparar', () => {
  const r = comparar(profissoes([]), [col('profissao', 'qi'), col('doenca', 'sensivel')]);
  assert.deepEqual(r.transformacoes, []);
  assert.ok(r.medidas.every((m) => ['igual', 'sem_comparacao'].includes(m.mudanca)));
});

test('mede a descida e diz o que ainda falha', () => {
  const linhas = profissoes(['faroleiro', 'oleiro']);
  const r = comparar(linhas, [col('profissao', 'qi', 'categoria', { nivel: 'raros' }), col('doenca', 'sensivel')]);
  const isolar = r.medidas.find((m) => m.medida === 'isolar');
  assert.deepEqual([isolar.antes.n, isolar.depois.n, isolar.mudanca], [2, 0, 'desceu']);
  const todas = r.medidas.find((m) => m.medida === 'isolar_todas');
  assert.deepEqual([todas.antes.n, todas.depois.n, todas.mudanca], [2, 2, 'igual']);
  assert.deepEqual([r.vulnerabilidades.antes, r.vulnerabilidades.depois], [1, 1]);
  assert.equal(r.restam[0].codigo, 'unicos_todas');
  assert.deepEqual(r.registos, { antes: 22, depois: 22 });
});

test('uma correção também pode piorar um ataque, e isso vê-se', () => {
  // Juntar duas profissões raras com a mesma doença cria um grupo que a revela.
  const linhas = [...Array(20)].map((_, i) => ({ p: 'comum', d: i % 2 ? 'a' : 'b' })).concat([{ p: 'x', d: 'c' }, { p: 'y', d: 'c' }]);
  const r = comparar(linhas, [col('p', 'qi', 'categoria', { nivel: 'raros' }), col('d', 'sensivel')]);
  const m = r.medidas.find((x) => x.medida === 'inferir');
  assert.deepEqual([m.coluna, m.antes.n, m.depois.n, m.mudanca], ['d', 0, 2, 'subiu']);
});

test('cada coluna sensível compara-se consigo própria', () => {
  const linhas = profissoes([]).map((l) => ({ ...l, outra: l.profissao }));
  const r = comparar(linhas, [col('profissao', 'qi', 'categoria', { nivel: 'removida' }), col('doenca', 'sensivel'), col('outra', 'sensivel')]);
  const m = r.medidas.filter((x) => x.medida === 'inferir');
  assert.deepEqual(m.map((x) => [x.coluna, x.antes.n, x.depois.n, x.mudanca]), [['doenca', 0, 0, 'igual'], ['outra', 20, 0, 'desceu']]);
});

test('o que não se testou de um dos lados não se compara', () => {
  const r = comparar(profissoes(['faroleiro']), [col('profissao', 'qi'), col('doenca', 'sensivel')], { minimo: 20 });
  assert.equal(r.registos.depois, 0);
  assert.ok(r.medidas.every((m) => m.mudanca === 'sem_comparacao'));
});

test('a evidência separa os registos pelo tamanho do grupo, sem perder nenhum', () => {
  const linhas = profissoes(['faroleiro', 'oleiro', 'oleiro', '']);
  const r = comparar(linhas, [col('profissao', 'qi')]);
  assert.deepEqual(r.grupos.antes, { sos: 1, pequenos: 2, maiores: 20, por_testar: 1 });
});

test('a comparação não leva nenhum valor do ficheiro', () => {
  const r = JSON.stringify(comparar(profissoes(['faroleiro']), [col('id', 'direto'), col('profissao', 'qi', 'categoria', { nivel: 'raros' }), col('doenca', 'sensivel')]));
  for (const v of ['faroleiro', 'Professor', 'professor', 'asma', 'p20']) assert.ok(!r.includes(v), v);
});
