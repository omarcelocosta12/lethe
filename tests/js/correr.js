// Lê pedidos em JSON e escreve o resultado dos ataques. Usado por tests/test_cruzado.py.
require('../../docs/js/generalizar.js');
require('../../docs/js/ataques.js');
const pedidos = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
const { LetheAtaques: A, LetheGeneralizar: G } = globalThis;
process.stdout.write(JSON.stringify(pedidos.map(({ linhas, colunas, sensivel, pessoa }) => {
  const quem = pessoa ? (l) => l[pessoa] : undefined;
  const i = A.isolar(linhas, colunas, quem);
  const s = A.inferir(linhas, colunas, sensivel, 0.9, linhas, { quem, numero: pessoa ? G.lerNumero : null });
  return pessoa ? { k: i.k, unicas: i.unicas, lMin: s.lMin, reveladas: s.reveladas } : { k: i.k, lMin: s.lMin };
})));
