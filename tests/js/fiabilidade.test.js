// Casos em que o LETHE dava confiança a mais ou lia mal um ficheiro. Ver METODO.md.
const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['csv', 'validators', 'generalizar', 'ataques', 'classificar', 'analise', 'sugerir', 'crypto']) require(`../../docs/js/${f}.js`);
const { LetheAnalise: N, LetheClassificar: K, LetheAtaques: A, LetheCsv: C, LetheGeneralizar: G, LetheSugerir: S, LetheValidators: V } = globalThis;

const qi = (coluna, tipo = 'categoria', nivel = 'original') => ({ coluna, papel: 'qi', tipo, nivel, tratamento: 'retirar' });
const col = (coluna, papel, mais = {}) => ({ coluna, papel, tipo: 'categoria', nivel: 'original', tratamento: 'retirar', ...mais });
const repetir = (n, f) => [...Array(n)].map((_, i) => f(i));
const bytes = (t) => new TextEncoder().encode(t).buffer;
const ler = (t) => C.lerCsvDeArrayBuffer(bytes(t));

// ---------- pessoas e não registos ----------

const consultas = repetir(50, (i) => ({ doente: `P${Math.floor(i / 5)}`, nasc: `${1950 + Math.floor(i / 5)}-01-01` }));

test('cinco registos da mesma pessoa não escondem ninguém', () => {
  const colunas = [col('doente', 'direto'), qi('nasc', 'data')];
  assert.equal(N.analisar(consultas, { colunas, minimo: 1 }).isolar.k, 5);
  const r = N.analisar(consultas, { colunas, minimo: 1, pessoa: 'doente' });
  assert.equal(r.isolar.k, 1);
  assert.equal(r.isolar.unicas, 50);
  assert.equal(r.estadoIsolar, 'conseguido');
});

test('com um registo por pessoa, contar pessoas não muda nenhum número', () => {
  const l = repetir(200, (i) => ({ id: `p${i}`, a: `a${(i * 7) % 11}`, b: `b${(i * 3) % 4}`, s: `s${(i * 5) % 3}` }));
  const aux = { linhas: l.slice(0, 50), mapa: { a: 'a', b: 'b' } };
  const colunas = [col('id', 'direto'), qi('a'), qi('b'), col('s', 'sensivel')];
  for (const minimo of [1, 5]) for (const tirarUnicos of [false, true]) {
    const o = { colunas, minimo, tirarUnicos, auxiliar: aux };
    const sem = N.analisar(l, o);
    const com = N.analisar(l, { ...o, pessoa: 'id' });
    assert.equal(com.pessoas, com.mantidos.length);
    assert.deepEqual({ ...com, pessoas: null }, sem);
  }
});

test('o mínimo por grupo conta pessoas', () => {
  const l = [...repetir(5, () => ({ id: 'A', g: 'x' })), ...repetir(5, (i) => ({ id: `B${i}`, g: 'y' }))];
  const r = N.analisar(l, { colunas: [col('id', 'direto'), qi('g')], minimo: 5, pessoa: 'id' });
  assert.deepEqual(r.mantidos, [5, 6, 7, 8, 9]);
});

test('ligar apanha quem está sozinho no grupo, mesmo com vários registos', () => {
  const l = [{ id: 'A', g: 'x' }, { id: 'A', g: 'x' }, { id: 'B', g: 'y' }, { id: 'C', g: 'y' }];
  const auxiliar = { linhas: [{ g: 'x', nome: 'Ana Exemplo' }, { g: 'y', nome: 'Rui Teste' }], mapa: { g: 'g' } };
  const r = N.analisar(l, { colunas: [col('id', 'direto'), qi('g')], minimo: 1, pessoa: 'id', auxiliar });
  assert.deepEqual(r.ligar.ligacoes, [{ indiceA: 0, indiceB: 0 }, { indiceA: 1, indiceB: 0 }]);
});

test('inferir dá o mesmo peso a cada pessoa', () => {
  // Nove pessoas com asma e uma com gripe, que tem dez registos.
  const g = [...repetir(9, (i) => ({ id: `A${i}`, g: 'x', d: 'asma' })), ...repetir(10, () => ({ id: 'B', g: 'x', d: 'gripe' }))];
  const resto = repetir(20, (i) => ({ id: `C${i}`, g: 'y', d: `d${i % 5}` }));
  const colunas = [col('id', 'direto'), qi('g'), col('d', 'sensivel')];
  assert.equal(N.analisar([...g, ...resto], { colunas, minimo: 1 }).inferir.reveladas, 0);
  assert.equal(N.analisar([...g, ...resto], { colunas, minimo: 1, pessoa: 'id' }).inferir.reveladas, 19);
});

test('registos sem identificador de pessoa contam como uma só', () => {
  const l = [{ id: '', g: 'x' }, { id: ' ', g: 'x' }];
  assert.equal(N.analisar(l, { colunas: [col('id', 'direto'), qi('g')], minimo: 1, pessoa: 'id' }).isolar.k, 1);
});

test('o mesmo pseudónimo em vários registos deixa o resultado inconclusivo', () => {
  const l = repetir(4, (i) => ({ id: i < 2 ? 'A' : 'B', g: 'x' }));
  const ver = (tratamento) => N.analisar(l, { colunas: [col('id', 'direto', { tratamento }), qi('g')], minimo: 1, pessoa: 'id' });
  assert.equal(ver('retirar').estadoIsolar, 'resistiu');
  assert.equal(ver('pseudonimizar').estadoIsolar, 'inconclusivo');
  assert.equal(ver('pseudonimizar').sequencia, true);
});

test('sugere a coluna que identifica a pessoa só quando há repetições', () => {
  const classes = (l) => K.sugerirPessoa(K.classificar(Object.keys(l[0]), l), l);
  assert.equal(classes(repetir(6, (i) => ({ nome: 'Ana Exemplo', customer_id: `c${i % 2}`, sexo: 'F' }))), 'customer_id');
  assert.equal(classes(repetir(6, (i) => ({ nome: `Ana ${i}`, customer_id: `c${i}`, sexo: 'F' }))), null);
  assert.equal(classes(repetir(6, () => ({ sexo: 'F' }))), null);
});

// ---------- o que não foi testado ----------

const quaseIlegivel = [...repetir(98, (i) => ({ n: `ilegível ${i}` })), { n: '1980-01-01' }, { n: '1980-01-01' }];

test('registos que não se conseguem ler impedem um "resistiu"', () => {
  const colunas = [qi('n', 'data')];
  const r = N.analisar(quaseIlegivel, { colunas, minimo: 1 });
  assert.equal(r.estadoIsolar, 'inconclusivo');
  assert.equal(r.porTestar, 98);
  const sem = N.analisar(quaseIlegivel, { colunas, minimo: 1, tirarIlegiveis: true });
  assert.equal(sem.estadoIsolar, 'resistiu');
  assert.deepEqual(sem.mantidos, [98, 99]);
  // Com a coluna fora do ficheiro, o valor ilegível já não sai.
  assert.equal(N.analisar(quaseIlegivel, { colunas: [qi('n', 'data', 'removida')], minimo: 1 }).estadoIsolar, 'resistiu');
});

test('um ataque conseguido continua conseguido, e sem registos continua não testado', () => {
  const colunas = [qi('n', 'data')];
  assert.equal(N.analisar([...quaseIlegivel, { n: '1999-01-01' }], { colunas, minimo: 1 }).estadoIsolar, 'conseguido');
  assert.equal(N.analisar(quaseIlegivel.slice(0, 5), { colunas, minimo: 1 }).estadoIsolar, 'nao_testado');
});

test('uma lista quase toda ilegível não permite dizer que a ligação falhou', () => {
  const l = [{ n: '1980-01-01' }, { n: '1980-01-01' }];
  const auxiliar = { linhas: [{ n: 'x' }, { n: '1970-01-01' }], mapa: { n: 'n' } };
  const r = N.analisar(l, { colunas: [qi('n', 'data')], minimo: 1, auxiliar });
  assert.equal(r.ligar.estado, 'inconclusivo');
  assert.equal(r.ligar.excluidasB, 1);
  assert.equal(r.estadoIsolar, 'resistiu');
});

test('a correção sugerida não deixa registos por testar', async () => {
  const l = repetir(100, (i) => ({ sexo: i % 2 ? 'F' : 'M', nascimento: i === 0 ? '?' : `${1950 + (i % 10)}-01-01` }));
  const colunas = K.classificar(['sexo', 'nascimento'], l);
  const s = await S.sugerir(l, { colunas, auxiliar: null });
  assert.equal(s.resultado, 'resiste');
  const r = N.analisar(l, { ...s, colunas: colunas.map((c) => ({ ...c, nivel: s.niveis[c.coluna] })) });
  assert.equal(r.porTestar, 0);
  assert.equal(r.estadoIsolar, 'resistiu');
  assert.ok(r.mantidos.length >= 90);
});

test('a correção sugerida protege pessoas com vários registos', async () => {
  const colunas = [col('doente', 'direto'), qi('nasc', 'data')];
  const s = await S.sugerir(consultas, { colunas, auxiliar: null, pessoa: 'doente' });
  const r = N.analisar(consultas, { ...s, pessoa: 'doente', colunas: colunas.map((c) => ({ ...c, nivel: s.niveis[c.coluna] ?? c.nivel })) });
  assert.equal(r.estadoIsolar, 'resistiu');
  assert.ok(r.isolar.k > 1);
});

// ---------- valores próximos ----------

const salarios = repetir(5, (g) => repetir(10, (i) => ({ g: `g${g}`, s: String(1000 * (g + 1) + i) }))).flat();

test('valores quase iguais no grupo também revelam', () => {
  const r = N.analisar(salarios, { colunas: [qi('g'), col('s', 'sensivel', { tipo: 'numero' })], minimo: 1 });
  assert.equal(r.inferir.estado, 'conseguido');
  assert.equal(r.inferir.reveladas, 50);
  assert.equal(r.inferir.proximas, 50);
  // Um código numérico não é uma quantidade: como texto só conta o que é igual.
  assert.equal(N.analisar(salarios, { colunas: [qi('g'), col('s', 'sensivel')], minimo: 1 }).inferir.estado, 'resistiu');
});

test('a proximidade usa 10% do valor central e 90% das pessoas', () => {
  const caso = (vs) => A.inferir(
    [...vs.map((d) => ({ g: 'x', d: String(d) })), ...repetir(20, (i) => ({ g: 'y', d: String(i * 5000) }))],
    ['g'], 'd', 0.9, undefined, { numero: Number },
  ).reveladas;
  assert.equal(caso([1000, 1100]), 2); // 100 em 1050: 9,5%
  assert.equal(caso([1000, 1120]), 0); // 120 em 1060: 11,3%
  assert.equal(caso([...Array(9).fill(0).map((_, i) => 1000 + i), 90000]), 10); // 9 em 10
  assert.equal(caso([...Array(8).fill(0).map((_, i) => 1000 + i), 90000, 50000]), 0); // 8 em 10
  assert.equal(caso([-10, 10]), 0);
});

test('se o ficheiro inteiro já tem valores próximos, o grupo não ensina nada', () => {
  const l = repetir(20, (i) => ({ g: `g${i % 2}`, t: String(36 + (i % 5) / 10) }));
  assert.equal(N.analisar(l, { colunas: [qi('g'), col('t', 'sensivel', { tipo: 'numero' })], minimo: 1 }).inferir.estado, 'resistiu');
});

// ---------- colunas ----------

test('reconhece identificadores com outros nomes', () => {
  const papel = (h, vs) => K.classificar([h], vs.map((v) => ({ [h]: v })))[0].papel;
  const nomes = ['Ana Exemplo', 'Rui Teste', 'Eva Amostra', 'Zé Fictício'];
  const ids = repetir(20, (i) => String(10000 + i * 7));
  for (const h of ['CustomerID', 'customer_id', 'NumeroCliente', 'IDUtente']) assert.equal(papel(h, ids), 'direto', h);
  for (const h of ['cliente', 'Titular', 'medico', 'NomeMedico', 'funcionário', 'endereço']) assert.equal(papel(h, nomes), 'direto', h);
  for (const h of ['rua', 'telefone', 'e-mail']) assert.equal(papel(h, ['a 1', 'b 2', 'c 3', 'd 4']), 'direto', h);
  for (const h of ['DateOfBirth', 'dataNascimento', 'sexo_cliente', 'codigo_postal_cliente', 'idade do aluno']) assert.equal(papel(h, ['x', 'y']), 'qi', h);
});

test('não chama identificador ou sensível ao que não é', () => {
  const papel = (h, vs) => K.classificar([h], vs.map((v) => ({ [h]: v })))[0].papel;
  for (const h of ['nome_produto', 'NomeEscola', 'tipo_cliente', 'saldo_cliente', 'total_clientes']) assert.equal(papel(h, ['a', 'b']), 'outro', h);
  assert.equal(papel('data_vencimento', ['2026-01-02', '2026-02-03']), 'qi');
  assert.equal(papel('vencimento', ['1200', '900']), 'sensivel');
  assert.equal(papel('relatorio_medico', ['a', 'b']), 'sensivel');
  assert.equal(papel('cliente', repetir(40, (i) => (i % 2 ? 'sim' : 'não'))), 'outro');
});

test('NIF impossível não conta e telefone com hífenes conta', () => {
  assert.equal(V.validarNif('000000000'), false);
  assert.equal(V.validarNif('100000002'), true);
  assert.equal(V.validarTelefone('912-345-678'), true);
});

// ---------- leitura ----------

test('lê datas com hífen, ponto, barra e hora', () => {
  const g = (v, n = 'original') => G.generalizarValor(v, 'data', n);
  for (const v of ['02-03-1980', '02.03.1980', '1980/03/02', '1980-03-02 00:00:00', '1980-03-02T00:00:00.000Z']) assert.equal(g(v), '1980-03-02', v);
  assert.equal(g('1980-03-02 14:30'), '1980-03-02 14:30');
  assert.equal(g('1980-03-02 14:30', 'ano'), '1980');
  for (const v of ['31-02-1980', '1980-03-02 99:00', '02-03/1980']) assert.equal(g(v), null, v);
});

test('a hora isola, mas não esconde uma ligação pelo dia', () => {
  const l = [{ n: '1980-03-02 14:30' }, { n: '1981-03-02 10:00' }];
  const auxiliar = { linhas: [{ n: '02/03/1980' }], mapa: { n: 'n' } };
  assert.equal(N.analisar(l, { colunas: [qi('n', 'data')], minimo: 1, auxiliar }).ligar.ligacoes.length, 1);
});

test('lê números com separador de milhares e moeda', () => {
  const g = (v) => G.generalizarValor(v, 'numero', 'original');
  const casos = { '1.234,56': '1234.56', '1 234,56': '1234.56', '1,234.56': '1234.56', '1.234.567': '1234567', '1200 €': '1200', '-5': '-5', '3,5': '3.5' };
  for (const [v, e] of Object.entries(casos)) assert.equal(g(v), e, v);
  for (const v of ['1.23.4', '12 34', '1,2,3', 'x']) assert.equal(g(v), null, v);
});

test('lê tabulações, UTF-16 e separadores dentro de aspas', () => {
  assert.deepEqual(ler('a\tb\n1\t2\n').rows, [{ a: '1', b: '2' }]);
  assert.deepEqual(ler('"Nome; apelido; x",b\n1,2\n').headers, ['Nome; apelido; x', 'b']);
  const u = Buffer.from('\ufeffnome;idade\nZé;3\n', 'utf16le');
  const r = C.lerCsvDeArrayBuffer(u.buffer.slice(u.byteOffset, u.byteOffset + u.length));
  assert.equal(r.encoding, 'utf-16le');
  assert.deepEqual(r.rows, [{ nome: 'Zé', idade: '3' }]);
});

test('aspas por fechar dão erro com a linha, aspas a meio do texto não', () => {
  assert.throws(() => ler('a;b\n1;"2\n3;4\n'), (e) => e.codigo === 'aspas' && e.linha === 2);
  assert.deepEqual(ler('a;b\nTV 32";2\n3;4\n').rows, [{ a: 'TV 32"', b: '2' }, { a: '3', b: '4' }]);
});

test('um ficheiro binário com extensão de CSV é recusado', () => {
  assert.throws(() => ler('a\u0000b;c\n1;2\n'));
});
