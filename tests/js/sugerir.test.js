const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['generalizar', 'ataques', 'validators', 'csv', 'classificar', 'analise', 'sugerir', 'nomes-pt', 'texto-livre']) require(`../../docs/js/${f}.js`);
require('../../docs/exemplo/dados.js');
const S = globalThis.LetheSugerir;
const N = globalThis.LetheAnalise;
const K = globalThis.LetheClassificar;
const T = globalThis.LetheTextoLivre;
const { hospital, clube } = globalThis.LetheExemplo;
const cols = (l) => K.classificar(Object.keys(l[0]), l);
const mapa = { nascimento: 'nascimento', codigo_postal: 'codigo_postal', sexo: 'sexo' };
const estados = (r) => [r.estadoIsolar, r.ligar.estado, r.inferir.estado];

function aplicar(colunas, s) { return colunas.map((c) => ({ ...c, nivel: s.niveis[c.coluna] ?? c.nivel })); }

test('a correção sugerida resiste aos três ataques', async () => {
  const colunas = cols(hospital);
  const auxiliar = { linhas: clube, mapa };
  const s = await S.sugerir(hospital, { colunas, auxiliar });
  assert.equal(s.resultado, 'resiste');
  const r = N.analisar(hospital, { colunas: aplicar(colunas, s), minimo: s.minimo, tirarUnicos: s.tirarUnicos, auxiliar });
  assert.deepEqual(estados(r), ['resistiu', 'resistiu', 'resistiu']);
  assert.ok(r.mantidos.length >= 450);
});

test('nenhuma correção mais leve resistiria: confirma por força bruta', async () => {
  const colunas = cols(hospital);
  const s = await S.sugerir(hospital, { colunas, auxiliar: { linhas: clube, mapa } });
  const G = globalThis.LetheGeneralizar.NIVEIS;
  for (const n of G.data) for (const p of G.postal) for (const x of G.categoria) for (const minimo of [1, 5]) for (const tirarUnicos of [false, true]) {
    const niveis = { nascimento: n, codigo_postal: p, sexo: x };
    const r = N.analisar(hospital, { colunas: aplicar(colunas, { niveis }), minimo, tirarUnicos, auxiliar: { linhas: clube, mapa } });
    if (r.mantidos.length < hospital.length * 0.9 || estados(r).includes('conseguido')) continue;
    assert.ok(S.perda(hospital, colunas, niveis, r.mantidos.length) >= s.perda - 1e-9, JSON.stringify([niveis, minimo, tirarUnicos]));
  }
});

test('um ficheiro que já resiste não leva correções', async () => {
  const l = [...Array(20)].map((_, i) => ({ sexo: i % 2 ? 'F' : 'M' }));
  const s = await S.sugerir(l, { colunas: cols(l), auxiliar: null });
  assert.deepEqual([s.resultado, s.niveis, s.minimo], ['ja_resiste', { sexo: 'original' }, 1]);
});

test('diz que colunas impedem uma solução completa', async () => {
  const l = [...Array(40)].map((_, i) => ({ sexo: i % 2 ? 'F' : 'M', codigo_interno: `x${i}` }));
  const s = await S.sugerir(l, { colunas: cols(l), auxiliar: null });
  assert.equal(s.resultado, 'parcial');
  assert.deepEqual(s.culpadas, ['codigo_interno']);
});

test('10 000 linhas e seis colunas em menos de 6 segundos', async () => {
  const l = Array.from({ length: 10000 }, (_, i) => ({
    nascimento: `19${50 + (i * 7) % 50}-0${1 + (i % 9)}-1${i % 10}`, codigo_postal: `4${100 + (i * 13) % 800}-${100 + (i % 90)}`,
    sexo: i % 2 ? 'F' : 'M', idade: String(20 + (i * 3) % 60), concelho: `c${i % 40}`, profissao: `p${i % 25}`, diagnostico: `d${(i * 11) % 6}`,
  }));
  const t = performance.now();
  await S.sugerir(l, { colunas: cols(l), auxiliar: null });
  assert.ok(performance.now() - t < 6000);
});

test('exposição mostra quantos únicos restam sem cada coluna', () => {
  const l = [{ sexo: 'F', idade: '1' }, { sexo: 'M', idade: '2' }, { sexo: 'F', idade: '3' }, { sexo: 'M', idade: '4' }];
  assert.deepEqual(S.exposicao(l, cols(l)), [{ coluna: 'idade', antes: 4, sem: 0 }, { coluna: 'sexo', antes: 4, sem: 4 }]);
});

test('encontra dados pessoais no meio do texto e tapa-os', () => {
  const l = [
    { obs: 'Ligar para 912 345 678 ou ana.silva@exemplo.pt', sexo: 'F' },
    { obs: 'Contribuinte 100000002, IBAN PT03 0000 2012 3100 0000 0000 0.', sexo: 'M' },
    { obs: 'Encomenda 123456789012 entregue em 2024', sexo: 'F' },
  ];
  const achados = T.procurar(l, cols(l));
  assert.deepEqual(achados, [{ coluna: 'obs', contagens: { EMAIL: 1, IBAN: 1, NIF: 1, TELEFONE: 1 } }]);
  const limpo = T.tapar(l, ['obs']);
  assert.equal(limpo[0].obs, 'Ligar para [TELEFONE] ou [EMAIL]');
  assert.equal(limpo[1].obs, 'Contribuinte [NIF], IBAN [IBAN].');
  assert.equal(limpo[2].obs, l[2].obs);
  assert.equal(l[0].obs.includes('ana.silva'), true);
});

test('colunas já tratadas como identificador não são repetidas no aviso', () => {
  const l = [{ email: 'a@b.pt' }, { email: 'c@d.pt' }];
  assert.deepEqual(T.procurar(l, cols(l)), []);
});

test('prefere retirar poucos registos raros a apagar uma coluna inteira', async () => {
  const l = [...Array(200)].map((_, i) => ({ nascimento: `19${60 + (i % 40)}-01-01`, notas: 'ok' }));
  l[0].notas = 'caso raro';
  const s = await S.sugerir(l, { colunas: cols(l), auxiliar: null });
  assert.equal(s.resultado, 'resiste');
  assert.equal(s.niveis.nascimento, 'original');
  assert.equal(s.tirarUnicos, true);
});

test('respeita a coluna que faz mais falta', async () => {
  let x = 7;
  const r = (n) => { x = (x * 1103515245 + 12345) % 2147483648; return Math.floor((x / 2147483648) * n); };
  const l = [...Array(400)].map(() => ({
    nascimento: `19${50 + r(50)}-0${1 + r(9)}-1${r(10)}`, codigo_postal: `47${r(4)}0-1${r(10)}0`, notas: ['', 'ok', 'visto', 'ligar'][r(4)],
  }));
  const sem = await S.sugerir(l, { colunas: cols(l), auxiliar: null });
  const com = await S.sugerir(l, { colunas: cols(l), auxiliar: null, importante: sem.niveis.nascimento === 'removida' ? 'nascimento' : 'codigo_postal' });
  assert.notDeepEqual(sem.niveis, com.niveis);
  assert.notEqual(com.niveis[sem.niveis.nascimento === 'removida' ? 'nascimento' : 'codigo_postal'], 'removida');
});

test('com doze colunas não bloqueia e assume que a procura foi parcial', async () => {
  const l = [...Array(500)].map((_, i) => Object.fromEntries([...Array(12)].map((_, c) => [`idade${c}`, String((i * i * (c + 3) + i * 7) % (41 + c))])));
  const t = performance.now();
  const s = await S.sugerir(l, { colunas: cols(l), auxiliar: null });
  assert.ok(performance.now() - t < 7000);
  assert.equal(s.completa, false);
});
