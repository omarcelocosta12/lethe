// Lê {linhas, colunas, sensivel} em JSON e escreve {k, lMin}. Usado por tests/test_cruzado.py.
require('../../docs/js/ataques.js');
const pedidos = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
const A = globalThis.LetheAtaques;
process.stdout.write(JSON.stringify(pedidos.map((p) => ({
  k: A.isolar(p.linhas, p.colunas).k,
  lMin: A.inferir(p.linhas, p.colunas, p.sensivel).lMin,
}))));
