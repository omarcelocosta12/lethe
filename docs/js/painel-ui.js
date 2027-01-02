/* LETHE — painel de resultados e qualidade dos dados. Desenha o que LethePainel e
   LetheQualidade calcularam, e dá os mesmos textos ao relatório. */
(function (global) {
  'use strict';

  const { criar } = global.LetheDom;
  const { ATAQUES } = global.LethePainel;

  const enumerar = (t, nomes) => (nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} ${t('e')} ${nomes.at(-1)}`);
  const numero = (t, n) => new Intl.NumberFormat(t('lang')).format(n);

  // Uma percentagem pequena não pode aparecer como 0%, nem uma quase total como 100%.
  function parte(t, n, total) {
    const p = (n / total) * 100;
    return p > 0 && p < 1 ? t('menos_de_1') : p > 99 && p < 100 ? t('mais_de_99') : `${Math.round(p)}%`;
  }

  const frase = (t, r) => `${t(`geral_${r.geral}`)} ${t('geral_contagem')(r.contagem, ATAQUES.length)}`.trim();
  const acao = (t, a) => {
    const texto = t(`acao_${a.codigo}`);
    return typeof texto === 'function' ? texto({ ...a, nomes: enumerar(t, a.colunas || []) }) : texto;
  };
  const vulnerabilidade = (t, v) => t(`vuln_${v.codigo}`)({ ...v, nomes: enumerar(t, v.colunas || []) });
  const medida = (t, r, id) => (r.estados[id] === 'nao_testado' ? t('sem_medida') : t('medida_de')(numero(t, r.medidas[id][0]), numero(t, r.medidas[id][1])));

  function lista(classe, textos) {
    const ul = criar('ul', classe);
    for (const x of textos) ul.append(criar('li', '', x));
    return ul;
  }

  function tabela(cabecalhos, linhas) {
    const thead = criar('thead');
    const cab = criar('tr');
    for (const c of cabecalhos) {
      const th = criar('th', '', c);
      th.scope = 'col';
      cab.append(th);
    }
    thead.append(cab);
    const tbody = criar('tbody');
    for (const [primeira, ...resto] of linhas) {
      const tr = criar('tr');
      const th = criar('th');
      th.scope = 'row';
      th.append(primeira);
      tr.append(th, ...resto.map((x) => { const td = criar('td'); td.append(x); return td; }));
      tbody.append(tr);
    }
    return [thead, tbody];
  }

  function factos(t, d) {
    const papel = (p) => d.colunas.filter((c) => c.papel === p).length;
    return [
      [t('p_registos'), d.registos], ...(d.pessoas === null ? [] : [[t('p_pessoas'), d.pessoas]]), [t('p_colunas'), d.colunas.length],
      [t('papel_direto'), papel('direto')], [t('papel_qi'), papel('qi')], [t('papel_sensivel'), papel('sensivel')],
      [t('p_vulnerabilidades'), d.resumo.vulnerabilidades.length],
    ];
  }

  /* d: { resumo, colunas, registos, pessoas, corrigido } */
  function desenharPainel(caixa, t, d) {
    const r = d.resumo;
    const dl = criar('dl', 'factos contas');
    for (const [rotulo, n] of factos(t, d)) {
      const div = criar('div');
      div.append(criar('dt', '', rotulo), criar('dd', '', numero(t, n)));
      dl.append(div);
    }
    const quadro = criar('table', 'colunas');
    quadro.append(...tabela([t('p_ataque'), t('resultado'), t('p_medido'), t('p_fazer')], ATAQUES.map((id) => {
      const a = criar('a', '', t(`${id}_nome`));
      a.href = `#${id}`;
      const estado = criar('span', 'res', t(r.estados[id]));
      estado.dataset.estado = r.estados[id];
      return [a, estado, medida(t, r, id), acao(t, r.acoes.find((x) => x.ataque === id))];
    })));
    const partes = [
      criar('h2', '', t('p_titulo')), criar('p', 'versao', t(d.corrigido ? 'p_corrigido' : 'p_original')),
      criar('p', 'geral', frase(t, r)), dl, quadro,
    ];
    const doTexto = r.vulnerabilidades.filter((v) => v.ataque === 'texto');
    if (doTexto.length) partes.push(criar('p', 'estado', [...doTexto.map((v) => vulnerabilidade(t, v)), acao(t, r.acoes.at(-1))].join(' ')));
    partes.push(criar('p', 'nota', t('p_nota')));
    const ligacao = criar('a', 'seguir', t('p_corrigir'));
    ligacao.href = '#corrigir';
    if (r.geral !== 'resistiu') partes.push(ligacao);
    caixa.replaceChildren(...partes);
  }

  // O que acompanha cada ataque: o que se encontrou, o que fazer, e como se mediu.
  function detalhesDe(t, r, id, aberto) {
    const encontradas = r.vulnerabilidades.filter((v) => v.ataque === id);
    const caixa = criar('div', 'detalhes');
    // Com um só caso, o número já está por cima.
    if (encontradas.length > 1) caixa.append(criar('h3', '', t('p_encontrado')), lista('encontrado', encontradas.map((v) => vulnerabilidade(t, v))));
    caixa.append(criar('h3', '', t('p_fazer')), lista('acoes', r.acoes.filter((a) => a.ataque === id).map((a) => acao(t, a))));
    const d = criar('details');
    d.open = aberto;
    d.append(criar('summary', '', t('p_metodo')), criar('p', '', t(`metodo_${id}`)), criar('h4', '', t('p_limites')), lista('', t(`limites_${id}`)));
    caixa.append(d);
    return caixa;
  }

  // O que pode estar errado depende do que a coluna guarda.
  function aviso(t, a, colunas) {
    const c = colunas.find((x) => x.coluna === a.coluna);
    const texto = a.codigo === 'invalidos' ? t('qual_invalidos')[c.detecao ? c.detecao.tipo : c.tipo] : t(`qual_${a.codigo}`);
    return [texto, a.afeta ? t('qual_afeta') : ''].join(' ').trim();
  }
  const linhasQualidade = (t, avisos, colunas) => avisos.map((a) => [a.coluna ?? t('qual_todas'), aviso(t, a, colunas), `${numero(t, a.n)} (${parte(t, a.n, a.total)})`]);

  function desenharQualidade(t, avisos, colunas) {
    const el = (id) => document.getElementById(id);
    const afetam = avisos.filter((a) => a.afeta).length;
    el('qualidade-resumo').textContent = t('qual_resumo')(avisos.length, afetam);
    el('qualidade-detalhe').hidden = !avisos.length;
    el('qualidade-tabela').replaceChildren(...(avisos.length ? tabela([t('c_coluna'), t('qual_problema'), t('p_registos')], linhasQualidade(t, avisos, colunas)) : []));
  }

  global.LethePainelUi = { desenharPainel, detalhesDe, desenharQualidade, linhasQualidade, frase, acao, vulnerabilidade, factos, medida, tabela, enumerar, numero, parte };
})(window);
