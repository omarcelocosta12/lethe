/* LETHE — pequenas peças de interface usadas pelas duas páginas. */
(function (global) {
  'use strict';

  function criar(tag, classe, texto) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined) e.textContent = texto;
    return e;
  }

  function escolha(id, rotulo, opcoes, valor, aoMudar) {
    const s = criar('select');
    s.id = id;
    if (rotulo) s.setAttribute('aria-label', rotulo);
    for (const [v, texto] of opcoes) {
      const o = criar('option', '', texto);
      o.value = v;
      s.append(o);
    }
    s.value = valor;
    s.addEventListener('change', () => aoMudar(s.value));
    return s;
  }

  // linhas: [rótulo, antes, depois, texto do resultado?, estado?]
  function tabelaComparacao(tabela, titulo, cabecalhos, linhas) {
    const thead = criar('thead');
    const cab = criar('tr');
    for (const c of cabecalhos) {
      const th = criar('th', '', c);
      th.scope = 'col';
      cab.append(th);
    }
    thead.append(cab);
    const tbody = criar('tbody');
    for (const [rotulo, antes, depois, resultado, estado] of linhas) {
      const tr = criar('tr');
      const th = criar('th', '', rotulo);
      th.scope = 'row';
      tr.append(th, criar('td', 'num', String(antes)), criar('td', 'num', String(depois)));
      if (resultado) {
        const td = criar('td', 'res', resultado);
        td.dataset.estado = estado;
        tr.append(td);
      }
      tbody.append(tr);
    }
    tabela.replaceChildren(criar('caption', '', titulo), thead, tbody);
  }

  global.LetheDom = { criar, escolha, tabelaComparacao };
})(window);
