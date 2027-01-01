// Classificação automática: papel, confiança e motivo. Só dados fictícios.
const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['csv', 'validators', 'generalizar', 'ataques', 'classificar', 'analise']) require(`../../docs/js/${f}.js`);
const { LetheClassificar: K, LetheAnalise: N, LetheCsv: C } = globalThis;

const repetir = (n, f) => [...Array(n)].map((_, i) => f(i));
const uma = (h, vs) => K.classificar([h], vs.map((v) => ({ [h]: v })))[0];
const ver = (h, vs) => { const c = uma(h, vs); return `${c.papel}/${c.confianca}`; };
const motivos = (h, vs) => uma(h, vs).motivos.map((m) => m.codigo);
const NIFS = ['100000002', '100000371', '100000746', '100001114'];
const NOMES = ['Ana Exemplo', 'Rui Teste', 'Eva Amostra', 'Zé Fictício'];

test('a confiança é alta quando o título e os valores concordam', () => {
  assert.equal(ver('nif', NIFS), 'direto/alta');
  assert.equal(ver('x', NIFS), 'direto/alta');
  assert.equal(ver('Email', ['a@exemplo.pt', 'b@exemplo.pt']), 'direto/alta');
  assert.equal(ver('nome', NOMES), 'direto/alta');
  assert.equal(ver('data_nascimento', ['1980-01-02', '1990-03-04']), 'qi/alta');
  assert.equal(ver('codigo_postal', ['4700-123', '4700-124']), 'qi/alta');
  assert.equal(ver('age', ['30', '41']), 'qi/alta');
  assert.equal(ver('diagnosis', ['asthma', 'diabetes', 'asthma']), 'sensivel/alta');
});

test('é média quando só há um dos sinais', () => {
  assert.equal(ver('morada', ['Rua A 1', 'Rua B 2']), 'direto/media');
  assert.equal(ver('CustomerID', repetir(20, (i) => `C${i}`)), 'direto/media');
  assert.equal(ver('concelho', ['Braga', 'Porto']), 'qi/media');
  assert.equal(ver('registo', ['2026-01-02', '2026-01-03']), 'qi/media');
  assert.equal(ver('salario', ['1200', '900']), 'sensivel/media');
});

test('é baixa quando os sinais se contradizem ou são fracos', () => {
  assert.equal(ver('nif', repetir(20, (i) => String(200 + i))), 'direto/baixa');
  assert.ok(motivos('nif', repetir(20, (i) => String(200 + i))).includes('controlo_falha'));
  assert.equal(ver('id', repetir(20, (i) => String(i))), 'direto/baixa');
  assert.equal(ver('codigo_interno', repetir(20, (i) => `x${i}`)), 'outro/baixa');
  assert.deepEqual(motivos('codigo_interno', repetir(20, (i) => `x${i}`)), ['quase_unica']);
  assert.equal(ver('idade', ['novo', 'velho']), 'qi/baixa');
});

test('o título sozinho nunca chega para marcar como sensível', () => {
  // Um número de apólice não é um dado de saúde, apesar do título.
  const apolices = repetir(40, (i) => String(70000 + i * 13));
  assert.equal(ver('saude_numero', apolices), 'outro/baixa');
  assert.ok(motivos('saude_numero', apolices).includes('sensivel_sem_valores'));
  assert.equal(ver('religiao', ['', ' ']), 'outro/baixa');
  // Com valores a condizer, passa a sensível, e diz os dois motivos.
  const c = uma('religiao', repetir(40, (i) => (i % 2 ? 'católica' : 'budista')));
  assert.equal(`${c.papel}/${c.confianca}`, 'sensivel/alta');
  assert.deepEqual(c.motivos.map((m) => m.codigo), ['titulo_sensivel', 'termos_sensiveis']);
});

test('os valores podem revelar um dado sensível que o título esconde', () => {
  assert.equal(ver('motivo', ['Asma', 'Diabetes tipo 2', 'Hipertensão', 'outro']), 'sensivel/media');
  assert.equal(ver('motivo', ['férias', 'mudança', 'asma', 'outro']), 'outro/media');
});

test('colunas sem sinais, vazias ou de sim e não', () => {
  assert.deepEqual([ver('obs', ['a', 'b']), motivos('obs', ['a', 'b'])], ['outro/media', ['sem_sinais']]);
  assert.deepEqual([ver('obs', ['', '']), motivos('obs', ['', ''])], ['outro/media', ['vazia']]);
  assert.equal(ver('email_enviado', ['sim', 'não', 'sim']), 'outro/media');
});

test('os motivos só levam códigos e contagens, nunca valores', () => {
  for (const [h, vs] of [['nome', NOMES], ['nif', NIFS], ['motivo', ['Asma', 'Gripe']], ['x', repetir(20, (i) => `segredo${i}`)]]) {
    const texto = JSON.stringify(uma(h, vs).motivos);
    for (const v of vs) assert.ok(!texto.includes(v), texto);
    for (const m of uma(h, vs).motivos) assert.deepEqual(Object.keys(m).filter((k) => !['codigo', 'tipo', 'parte'].includes(k)), []);
  }
});

test('um número de cliente é um identificador potencial', () => {
  assert.equal(uma('CustomerID', repetir(20, (i) => `C${i}`)).potencial, true);
  assert.equal(uma('codigo_interno', repetir(20, (i) => `x${i}`)).potencial, true);
  assert.equal(uma('nif', NIFS).potencial, false);
  assert.equal(uma('sexo', ['F', 'M']).potencial, false);
});

test('a confiança e os motivos não mudam os resultados dos ataques', () => {
  const l = repetir(60, (i) => ({ nome: NOMES[i % 4], sexo: 'FM'[i % 2], idade: String(20 + (i % 9)), diagnostico: ['asma', 'gripe', 'anemia'][i % 3] }));
  const com = K.classificar(Object.keys(l[0]), l);
  const sem = com.map(({ coluna, papel, tipo, nivel, tratamento }) => ({ coluna, papel, tipo, nivel, tratamento }));
  assert.deepEqual(N.analisar(l, { colunas: com, minimo: 1 }), N.analisar(l, { colunas: sem, minimo: 1 }));
});

// ---------- limites e avisos ----------

const pequeno = { registos: 3, colunas: 3, celulas: 6 };

test('recusa ficheiros acima dos limites e diz qual', () => {
  const erro = (m) => { try { C.tabelaDeMatriz(m, pequeno); } catch (e) { return [e.codigo, e.limite]; } return null; };
  assert.equal(erro([['a', 'b'], ['1', '2'], ['1', '2'], ['1', '2']]), null);
  assert.deepEqual(erro([['a'], ['1'], ['2'], ['3'], ['4']]), ['grande', 'registos']);
  assert.deepEqual(erro([['a', 'b', 'c', 'd'], ['1']]), ['grande', 'colunas']);
  assert.deepEqual(erro([['a', 'b', 'c'], ['1'], ['2'], ['3']]), ['grande', 'celulas']);
});

test('uma linha enorme não faz crescer as outras', () => {
  const t = performance.now();
  assert.throws(() => C.tabelaDeMatriz([Array(2e6).fill(''), ...repetir(1000, () => ['x'])]), (e) => e.codigo === 'grande');
  assert.ok(performance.now() - t < 1000);
});

test('avisa do que pode ter corrido mal na leitura, só com contagens', () => {
  const ler = (t) => C.lerCsvDeArrayBuffer(new TextEncoder().encode(t).buffer);
  const r = ler('a;b;c\n1;2;\n1;2;\n3;4;;9\n5\n\uFFFD;1;\n');
  assert.deepEqual(C.avisos(r), [
    { codigo: 'desiguais', n: 2 }, { codigo: 'vazias', colunas: ['c'] }, { codigo: 'iguais', n: 2 }, { codigo: 'acentos', n: 1 },
  ]);
  assert.deepEqual(C.avisos(ler('a;b\n1;2\n3;4\n')), []);
});
