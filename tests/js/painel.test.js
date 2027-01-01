// Resumo, recomendações e qualidade dos dados. Só dados fictícios.
const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['csv', 'validators', 'generalizar', 'ataques', 'classificar', 'analise', 'painel', 'qualidade']) require(`../../docs/js/${f}.js`);
const { LetheClassificar: K, LetheAnalise: N, LethePainel: P, LetheQualidade: Q } = globalThis;

const repetir = (n, f) => [...Array(n)].map((_, i) => f(i));
const coluna = (nome, papel, tipo = 'categoria', extra = {}) => ({ coluna: nome, papel, tipo, nivel: 'original', tratamento: 'retirar', ...extra });
const painel = (linhas, colunas, { opcoes = {}, ...resto } = {}) => P.resumir({
  colunas, resultado: N.analisar(linhas, { colunas, minimo: 1, ...opcoes }), exposicao: [], mapa: opcoes.auxiliar?.mapa || {}, ...resto });
const codigos = (lista, ataque) => lista.filter((x) => x.ataque === ataque).map((x) => x.codigo);

const IGUAIS = repetir(20, () => ({ sexo: 'F', doenca: 'x' }));
const TODOS = [coluna('sexo', 'qi'), coluna('doenca', 'sensivel')];

test('o resumo conta os estados e nunca dá uma nota', () => {
  const r = painel(IGUAIS, TODOS, { opcoes: { auxiliar: { linhas: [{ sexo: 'M' }], mapa: { sexo: 'sexo' } } } });
  assert.deepEqual(r.contagem, { conseguido: 0, resistiu: 3, inconclusivo: 0, nao_testado: 0 });
  assert.equal(r.geral, 'resistiu');
  assert.deepEqual(r.vulnerabilidades, []);
  assert.deepEqual(Object.keys(r).filter((k) => /nota|score|pontua|risco/i.test(k)), []);
});

test('falta testar alguma coisa nunca se resume a resistir', () => {
  assert.equal(painel(IGUAIS, TODOS).geral, 'por_concluir'); // sem lista para ligar
  assert.equal(painel([], TODOS).geral, 'vazio');
  const r = painel([...IGUAIS, { sexo: '', doenca: 'x' }], TODOS);
  assert.equal(r.estados.isolar, 'inconclusivo');
  assert.ok(codigos(r.acoes, 'isolar').includes('tirar_ilegiveis'));
});

test('cada vulnerabilidade é uma forma medida de expor alguém', () => {
  const l = [...repetir(10, () => ({ sexo: 'F', zona: 'a', doenca: 'x', fe: 'p' })), ...repetir(10, (i) => ({ sexo: 'M', zona: 'a', doenca: `d${i}`, fe: 'q' })), { sexo: 'O', zona: 'a', doenca: 'y', fe: 'q' }];
  const r = painel(l, [coluna('sexo', 'qi'), coluna('zona', 'outro'), coluna('doenca', 'sensivel'), coluna('fe', 'sensivel')]);
  assert.deepEqual(r.vulnerabilidades, [
    { ataque: 'isolar', codigo: 'unicos', n: 1, total: 21 },
    { ataque: 'isolar', codigo: 'unicos_todas', n: 11, total: 21 },
    { ataque: 'inferir', codigo: 'revelados', n: 10, total: 21, coluna: 'doenca' },
    { ataque: 'inferir', codigo: 'revelados', n: 20, total: 21, coluna: 'fe' },
  ]);
  assert.equal(r.geral, 'exposto');
});

test('dados pessoais deixados no texto contam como exposição', () => {
  const r = painel(IGUAIS, TODOS, { texto: ['obs'] });
  assert.deepEqual(r.vulnerabilidades, [{ ataque: 'texto', codigo: 'texto', colunas: ['obs'] }]);
  assert.equal(r.geral, 'exposto');
});

test('recomenda começar pela coluna que mais expõe e ainda está no original', () => {
  const l = repetir(20, (i) => ({ nasc: `19${50 + i}-01-01`, sexo: 'FM'[i % 2] }));
  const colunas = [coluna('nasc', 'qi', 'data'), coluna('sexo', 'qi')];
  const exposicao = [{ coluna: 'nasc', antes: 20, sem: 0 }, { coluna: 'sexo', antes: 20, sem: 20 }];
  const a = painel(l, colunas, { exposicao }).acoes[0];
  assert.deepEqual(a, { ataque: 'isolar', codigo: 'reduzir', coluna: 'nasc', antes: 20, sem: 0 });
  // Já reduzida: não se repete o conselho que já foi seguido.
  const outra = [{ ...colunas[0], nivel: 'ano' }, colunas[1]];
  assert.deepEqual(painel(l, outra, { exposicao }).acoes[0], { ataque: 'isolar', codigo: 'reduzir_mais', colunas: ['nasc', 'sexo'] });
});

test('recomendações para o que falta testar e para cada ataque', () => {
  const r = painel(IGUAIS, [coluna('sexo', 'qi')]);
  assert.deepEqual([codigos(r.acoes, 'ligar'), codigos(r.acoes, 'inferir'), codigos(r.acoes, 'isolar')], [['juntar_lista'], ['marcar_sensivel'], ['repetir']]);
  const l = [{ sexo: 'F', doenca: 'x' }, ...IGUAIS.map((x) => ({ ...x, sexo: 'M' }))];
  const ligado = painel(l, TODOS, { opcoes: { auxiliar: { linhas: [{ s: 'F' }], mapa: { sexo: 's' } } } });
  assert.deepEqual(ligado.acoes.filter((a) => a.ataque === 'ligar'), [{ ataque: 'ligar', codigo: 'reduzir_comuns', colunas: ['sexo'] }]);
  const repetidos = repetir(20, (i) => ({ id: `p${i % 10}`, sexo: 'F' }));
  const pseudo = painel(repetidos, [coluna('id', 'direto', 'categoria', { tratamento: 'pseudonimizar' }), coluna('sexo', 'qi')]);
  assert.deepEqual(codigos(pseudo.acoes, 'isolar'), ['retirar_pseudonimos']);
});

// ---------- qualidade ----------

const HOJE = new Date(Date.UTC(2027, 0, 1));
const avaliar = (nome, valores, muda = {}) => {
  const linhas = valores.map((v) => ({ [nome]: v }));
  const [c] = K.classificar([nome], linhas);
  return Q.avaliar(linhas, [{ ...c, ...muda }], { hoje: HOJE }).map((a) => [a.codigo, a.n, a.afeta]);
};

test('valores em falta, marcadores de falta e colunas vazias', () => {
  assert.deepEqual(avaliar('sexo', ['F', '', ' ', 'M']), [['em_falta', 2, true]]);
  assert.deepEqual(avaliar('obs', ['a', 'N/A', '-', 'b']), [['marcadores', 2, false]]);
  assert.deepEqual(avaliar('obs', ['', '']), [['vazia', 2, false]]);
});

test('datas: formatos misturados, impossíveis, texto e nascimentos no futuro', () => {
  const boas = repetir(20, (i) => `1980-01-${String(i + 1).padStart(2, '0')}`);
  assert.deepEqual(avaliar('data_nascimento', boas), []);
  assert.deepEqual(avaliar('data_nascimento', [...boas, '03/04/1981', '31/02/1981', 'ontem', '2031-01-01']),
    [['invalidos', 2, true], ['inesperados', 1, true], ['formatos', 1, false]]);
  assert.deepEqual(avaliar('consulta', [...boas, '2031-01-01']), []); // uma consulta marcada não é um erro
});

test('números: texto no meio, idades impossíveis e valores muito afastados', () => {
  const idades = repetir(30, (i) => String(20 + i));
  assert.deepEqual(avaliar('idade', [...idades, '999', 'trinta']), [['inesperados', 1, true], ['invalidos', 1, false]]);
  assert.deepEqual(avaliar('salario', [...repetir(30, (i) => String(1000 + i * 10)), '90000']), [['afastados', 1, false]]);
  assert.deepEqual(avaliar('preco', ['1,50', '2,50', '3.50', '4']), [['formatos', 1, false]]);
  assert.deepEqual(avaliar('salario', repetir(30, () => '1000')), []);
});

test('identificadores que não passam o dígito de controlo e grafias diferentes', () => {
  const nifs = repetir(5, () => ['100000002', '100000371', '100000746', '100001114']).flat();
  assert.deepEqual(avaliar('nif', [...nifs, '123456780']), [['invalidos', 1, false]]);
  assert.deepEqual(avaliar('concelho', ['Évora', 'evora', 'EVORA', 'Porto']), [['grafias', 2, false]]);
  assert.deepEqual(avaliar('codigo_postal', [...repetir(20, (i) => `4700-1${10 + i}`), '4700', '47']), [['invalidos', 1, true], ['formatos', 1, false]]);
});

test('a qualidade leva só contagens e títulos, e diz quantos registos há', () => {
  const linhas = repetir(30, (i) => ({ nome: i ? `Segredo Fulano${i}` : 'SEGREDO fulano1', idade: i ? String(20 + i) : 'segredo' }));
  const r = Q.avaliar(linhas, K.classificar(['nome', 'idade'], linhas), { hoje: HOJE, iguais: 4 });
  assert.ok(!/segredo/i.test(JSON.stringify(r)));
  assert.deepEqual(r[0], { codigo: 'inesperados', coluna: 'idade', n: 1, total: 30, afeta: true });
  assert.ok(r.some((a) => a.codigo === 'repetidos' && a.n === 4 && a.coluna === null));
});

test('não altera os dados nem as colunas', () => {
  const linhas = [{ idade: ' 30 ' }, { idade: 'x' }];
  const antes = JSON.stringify(linhas);
  Q.avaliar(linhas, K.classificar(['idade'], linhas));
  assert.equal(JSON.stringify(linhas), antes);
});
