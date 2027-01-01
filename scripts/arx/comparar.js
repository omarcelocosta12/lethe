/* Compara as contagens do LETHE com as do ARX no exemplo fictício.
   Uso: node scripts/arx/comparar.js <java> <libarx.jar>
   Precisa de um JDK 17 ou mais recente e da biblioteca libarx, que não estão no repositório. */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const DOCS = path.join(__dirname, '../../docs');
for (const f of ['js/validators', 'js/generalizar', 'js/ataques', 'js/analise', 'js/sugerir', 'exemplo/dados']) require(`${DOCS}/${f}.js`);
const { NIVEIS } = globalThis.LetheGeneralizar;
const { hospital, clube } = globalThis.LetheExemplo;
const QI = { nascimento: 'data', codigo_postal: 'postal', sexo: 'categoria' };
const auxiliar = { linhas: clube, mapa: Object.fromEntries(Object.keys(QI).map((c) => [c, c])) };

const colunas = (indices) => [
  ...Object.entries(QI).map(([coluna, tipo], i) => ({ coluna, tipo, papel: 'qi', nivel: NIVEIS[tipo][indices[i]] })),
  { coluna: 'diagnostico', tipo: 'categoria', papel: 'sensivel', nivel: 'original' },
];
const nomes = (chave) => chave.split(',').map((n, i) => Object.values(QI).map((t) => NIVEIS[t])[i][n]).join(' / ');
const lethe = (chave, minimo) => globalThis.LetheAnalise.analisar(hospital, {
  colunas: colunas(chave.split(',').map(Number)), minimo, tirarUnicos: false, auxiliar,
});

async function principal() {
  const [java, jar] = process.argv.slice(2);
  if (!java || !jar) throw new Error('Uso: node scripts/arx/comparar.js <java> <libarx.jar>');
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'lethe-arx-'));
  let saida;
  try {
    const tsv = path.join(pasta, 'hospital.tsv');
    fs.writeFileSync(tsv, hospital.map((l) => [...Object.keys(QI), 'diagnostico'].map((c) => l[c]).join('\t')).join('\n') + '\n');
    saida = execFileSync(java, ['-cp', jar, path.join(__dirname, 'CompararArx.java'), tsv], { encoding: 'utf8' });
  } finally {
    fs.rmSync(pasta, { recursive: true });
  }
  const linhas = saida.trim().split('\n').map((l) => l.split('\t'));

  let casos = 0;
  let diferentes = 0;
  console.log('níveis | mínimo | registos, únicos, k, em grupos < 5, l, únicos com o diagnóstico');
  for (const [, chave, minimo, ...arx] of linhas.filter((l) => l[0] === 'C')) {
    const r = lethe(chave, Number(minimo));
    const nosso = [r.mantidos.length, r.isolar.unicas, r.isolar.k, r.isolar.emGruposPequenos, r.inferir.lMin, r.isolarTodas.unicas].join(', ');
    const igual = nosso === arx.join(', ');
    casos++;
    if (!igual) diferentes++;
    console.log(`${nomes(chave)} | ${minimo} | ${igual ? `iguais: ${nosso}` : `DIFERENTES: LETHE ${nosso}; ARX ${arx.join(', ')}`}`);
  }
  console.log(`\n${casos} casos, ${diferentes} diferentes`);

  const s = await globalThis.LetheSugerir.sugerir(hospital, { colunas: colunas([0, 0, 0]), auxiliar });
  console.log(`\nLETHE sugere: ${Object.values(s.niveis).join(' / ')}, mínimo ${s.minimo}, tirar únicos ${s.tirarUnicos}, perda ${s.perda.toFixed(3)}`);
  for (const [, metrica, chave, ficam, otimo] of linhas.filter((l) => l[0] === 'O')) {
    const r = lethe(chave, 5);
    const niveis = Object.fromEntries(colunas(chave.split(',').map(Number)).map((c) => [c.coluna, c.nivel]));
    const perda = globalThis.LetheSugerir.perda(hospital, colunas([0, 0, 0]), niveis, r.mantidos.length);
    console.log(`ARX, ${metrica}: ${nomes(chave)}, ficam ${ficam}, ótimo ${otimo} | no LETHE: isolar ${r.estadoIsolar}, ligar ${r.ligar.estado}, inferir ${r.inferir.estado}, perda ${perda.toFixed(3)}`);
  }
  process.exitCode = casos === 64 && diferentes === 0 ? 0 : 1;
}

principal();
