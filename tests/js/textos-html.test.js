const test = require('node:test');
const assert = require('node:assert/strict');
const { PAGINAS, preencher, ler } = require('../../scripts/textos-html.js');

for (const nome of Object.keys(PAGINAS)) {
  test(`${nome} já traz os textos em português (se falhar: node scripts/textos-html.js)`, () => {
    const html = ler(nome);
    assert.equal(preencher(nome, html), html);
    assert.doesNotMatch(html, /data-t="[^"]+"[^>]*><\//);
  });
}
