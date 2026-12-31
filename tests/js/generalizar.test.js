const test = require('node:test');
const assert = require('node:assert/strict');
require('../../docs/js/generalizar.js');
const G = globalThis.LetheGeneralizar;
const g = G.generalizarValor;

test('generaliza cada tipo e nível', () => {
  const casos = [
    ['07/03/1984', 'data', 'original', '1984-03-07'],
    ['1984-03-07', 'data', 'ano', '1984'],
    ['1984-03-07', 'data', 'decada', '1980-1989'],
    ['31/02/1980', 'data', 'ano', null],
    ['29/02/2023', 'data', 'original', null],
    ['29/02/2024', 'data', 'original', '2024-02-29'],
    ['4700-123', 'postal', 'original', '4700123'],
    ['4700-123', 'postal', '4', '4700'],
    ['4700-123', 'postal', '2', '47'],
    ['abc', 'postal', '4', null],
    ['37', 'numero', 'faixa5', '35-39'],
    ['37', 'numero', 'faixa10', '30-39'],
    ['trinta', 'numero', 'faixa5', null],
    [' Diabetes Á ', 'categoria', 'original', 'diabetes a'],
    ['qualquer', 'data', 'removida', '*'],
    ['', 'data', 'removida', '*'],
    ['', 'categoria', 'original', null],
    [null, 'categoria', 'original', null],
  ];
  for (const [v, tipo, nivel, esperado] of casos) assert.equal(g(v, tipo, nivel), esperado, `${v} ${tipo} ${nivel}`);
});

test('um nível desconhecido dá erro em vez de deixar passar o valor', () => {
  assert.throws(() => g('1984-03-07', 'data', 'mes'), /nível/i);
});

test('generalizarLinhas devolve cópias e respeita colunas fora da configuração', () => {
  const entrada = [{ n: '1984-03-07', d: 'Asma' }];
  const saida = G.generalizarLinhas(entrada, { n: { tipo: 'data', nivel: 'ano' } });
  assert.deepEqual(saida, [{ n: '1984', d: 'Asma' }]);
  assert.deepEqual(entrada, [{ n: '1984-03-07', d: 'Asma' }]);
});

test('suprimirPequenos retira só os grupos abaixo do mínimo', () => {
  const linhas = [...Array(5).fill({ a: 'x' }), ...Array(4).fill({ a: 'y' })];
  const r = G.suprimirPequenos(linhas, ['a'], 5);
  assert.equal(r.linhas.length, 5);
  assert.equal(r.retiradas, 4);
});
