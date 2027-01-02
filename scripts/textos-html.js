/* Escreve no HTML os textos em português, para a página se ler antes de os scripts chegarem.
   Os textos continuam a mudar-se só em docs/js/textos*.js. Depois corre:
     node scripts/textos-html.js */
const fs = require('node:fs');
const path = require('node:path');

const DOCS = path.join(__dirname, '../docs');
for (const f of ['textos', 'textos-lethe']) require(path.join(DOCS, `js/${f}.js`));
require(path.join(DOCS, 'exemplo/dados.js'));
const comum = globalThis.LetheTextos.pt;
const pagina = { ...comum, ...globalThis.LetheTextosPagina.pt };

// Elementos sem data-t, porque o texto muda durante o uso: o que mostram ao abrir.
const PAGINAS = {
  'ataque.html': [comum, { idioma: comum.idioma, atacar: comum.atacar, recomendada: comum.recomendada, repor: comum.repor }],
  'index.html': [pagina, { idioma: pagina.idioma, 'estado-ficheiro': pagina.exemplo_ativo(globalThis.LetheExemplo.hospital.length) }],
};
const escapar = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function preencher(nome, html) {
  const [textos, porId] = PAGINAS[nome];
  return html.replace(/(<(\w+)[^>]*?\b(data-t|id)="([^"]+)"[^>]*>)([^<]*)(<\/\2>)/g, (tudo, abre, _tag, _attr, _chave, _velho, fecha) => {
    const chave = /\bdata-t="([^"]+)"/.exec(abre)?.[1];
    const id = /\bid="([^"]+)"/.exec(abre)?.[1];
    const texto = chave ? textos[chave] : porId[id];
    if (chave && typeof texto !== 'string') throw new Error(`${nome}: falta o texto ${chave}`);
    return texto === undefined ? tudo : abre + escapar(texto) + fecha;
  });
}

const ler = (nome) => fs.readFileSync(path.join(DOCS, nome), 'utf8');
if (require.main === module) for (const nome of Object.keys(PAGINAS)) fs.writeFileSync(path.join(DOCS, nome), preencher(nome, ler(nome)));
module.exports = { PAGINAS, preencher, ler };
