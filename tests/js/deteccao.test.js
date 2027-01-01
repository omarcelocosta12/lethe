// Deteção de dados pessoais em texto português. Ver "Dados no meio do texto" em METODO.md.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { medir } = require('./medir-detecao.js');
const { LetheTextoLivre: T, LetheNomes: N } = globalThis;

const fixture = (n) => path.join(__dirname, '..', 'fixtures', n);
const soma = (r, k) => Object.values(r.tipos).reduce((s, x) => s + x[k], 0);
const tipos = (t) => T.encontrar(t).map((a) => a.tipo);
const coluna = (papel, tipo = 'categoria') => [{ coluna: 'x', papel, tipo }];

test('os textos de treino passam, com uma falha conhecida', () => {
  const r = medir(fixture('detecao-treino.txt'));
  assert.equal(soma(r, 'casos') - soma(r, 'tapados'), 1);
  assert.equal(soma(r, 'falsos'), 0);
});

test('os textos de controlo mantêm os acertos publicados', () => {
  const r = medir(fixture('detecao-controlo.txt'));
  assert.deepEqual([soma(r, 'tapados'), soma(r, 'casos'), r.limpasComAviso, r.limpas], [192, 205, 2, 80]);
  const metodo = fs.readFileSync(path.join(__dirname, '..', '..', 'METODO.md'), 'utf-8');
  const linhas = [...metodo.matchAll(/^\| [^|]+ `\[([A-Z]+)\]` \| (\d+) de (\d+) \|/gm)].map((m) => [m[1], Number(m[2]), Number(m[3])]).sort();
  assert.deepEqual(linhas, Object.entries(r.tipos).map(([t, x]) => [t, x.tapados, x.casos]).sort());
  for (const f of ['README.md', 'README.pt.md']) assert.match(fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf-8'), /192 (of|de) 205/);
});

test('os achados não se sobrepõem e tapar não mexe no resto', () => {
  const t = 'A Joana Prates vive na Rua das Flores 12, 4000-123 Porto, tel. 910 001 234.';
  const l = [{ x: t }];
  assert.equal(T.tapar(l, ['x'])[0].x, 'A [NOME] vive na [MORADA], [POSTAL] Porto, tel. [TELEFONE].');
  assert.equal(l[0].x, t);
  const a = T.encontrar(t);
  for (let i = 1; i < a.length; i++) assert.ok(a[i].inicio >= a[i - 1].fim);
});

test('só tapa os tipos pedidos', () => {
  const l = [{ x: 'Joana Prates, do Hospital de São Mateus' }];
  const achados = T.procurar(l, coluna('outro'));
  assert.deepEqual(achados, [{ coluna: 'x', contagens: { NOME: 1, ORGANIZACAO: 1 } }]);
  assert.equal(T.tapar(l, achados, (tipo) => tipo !== 'ORGANIZACAO')[0].x, '[NOME], do Hospital de São Mateus');
});

test('uma coluna que entra nos ataques não perde valores por parecer um nome', () => {
  const l = [{ x: 'Santiago Ferreira' }, { x: 'ana@exemplo.pt Joana Prates' }];
  const achados = T.procurar(l, coluna('qi'));
  assert.deepEqual(achados, [{ coluna: 'x', contagens: { EMAIL: 1 }, formatos: true }]);
  assert.deepEqual(T.tapar(l, achados).map((x) => x.x), ['Santiago Ferreira', '[EMAIL] Joana Prates']);
});

test('números de documento sem etiqueta só contam com dígito de controlo certo', () => {
  assert.deepEqual(tipos('Ref 00000000 0 ZZ4'), ['DOCUMENTO']);
  assert.deepEqual(tipos('Ref 00000000 0 ZZ5'), []);
  assert.deepEqual(tipos('Caixa 20000000002'), []);
});

test('células vazias, números e símbolos não dão erro', () => {
  for (const v of [null, undefined, '', ' ', 12, '\u0000', '[[', '🙂 🙂']) assert.deepEqual(T.encontrar(v), []);
});

test('as listas de nomes estão sem acentos e em minúsculas', () => {
  for (const s of [N.PROPRIOS, N.APELIDOS, N.AMBIGUOS]) for (const n of s) assert.match(n, /^[a-z]+$/);
  for (const n of N.AMBIGUOS) assert.ok(N.PROPRIOS.has(n) || N.APELIDOS.has(n), n);
});

test('num texto longo as posições continuam certas', () => {
  const t = `${'Sem nada a registar hoje. '.repeat(200)}Falei com a Joana Prates.`;
  const [a, ...mais] = T.encontrar(t);
  assert.equal(t.slice(a.inicio, a.fim), 'Joana Prates');
  assert.equal(mais.length, 0);
});

test('uma célula enorme e feita para atrasar não bloqueia a página', () => {
  const n = 32000;
  for (const s of ['a', '1', '1 ', 'Ana ', 'Rua A ', 'Hospital ', 'A de ', 'nasc ', '1-', 'PT50 ', 'mora na ', ' ', 'a.', 'Rua de ', '& ', 'CC n.º ', 'nome: ', 'Lda ', 'a@a.']) {
    const inicio = performance.now();
    T.encontrar(s.repeat(Math.ceil(n / s.length)));
    const ms = performance.now() - inicio;
    assert.ok(ms < 1500, `${JSON.stringify(s)}: ${Math.round(ms)} ms`);
  }
});
