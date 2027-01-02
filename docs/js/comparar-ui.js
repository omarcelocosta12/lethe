/* LETHE — secção "Antes e depois". Desenha o que LetheComparar juntou e dá os mesmos
   textos ao relatório. */
(function (global) {
  'use strict';

  const { criar } = global.LetheDom;
  const { tabela, enumerar, numero, parte, vulnerabilidade } = global.LethePainelUi;

  // [onde, o que se fez, se dá para desfazer]
  function transformacao(t, x) {
    const onde = x.coluna ?? (x.colunas ? enumerar(t, x.colunas) : t('cmp_registos'));
    const feito = x.codigo === 'nivel' ? t('cmp_nivel')(t(`op_${x.tipo}_${x.nivel}`)) : x.codigo === 'minimo' ? t('cmp_minimo')(x.minimo) : t(`cmp_${x.codigo}`);
    return [onde, feito, t(x.codigo === 'pseudonimo' ? 'cmp_volta_chave' : 'cmp_nao_volta')];
  }

  const valor = (t, m) => (m.estado === 'nao_testado' ? t('nao_testado') : t('cmp_de')(numero(t, m.n), numero(t, m.total)));
  const rotulo = (t, m) => (m.medida === 'inferir' && m.coluna ? t('cmp_revela')(m.coluna) : t(`linha_${m.medida}`));

  // [medida, antes, depois, mudança, resultado depois]
  const linhaMedida = (t, m) => [rotulo(t, m), valor(t, m.antes), valor(t, m.depois), t(`cmp_${m.mudanca}`), t(m.depois.estado)];

  const percentagem = (t, { antes, depois }) => (depois ? `${numero(t, depois)} (${parte(t, depois, antes)})` : '0');

  function frase(t, r) {
    const { antes, depois } = r.vulnerabilidades;
    return r.registos.depois ? t('cmp_frase')(antes, depois) : t('geral_vazio');
  }

  const cabecalhos = (t) => ({
    medidas: [t('cmp_medida'), t('antes'), t('depois'), t('cmp_mudanca'), t('cmp_resultado')],
    transformacoes: [t('cmp_onde'), t('cmp_feito'), t('cmp_desfazer')],
  });

  function desenhar(caixa, t, r, utilidade) {
    caixa.hidden = !r.transformacoes.length;
    if (caixa.hidden) return caixa.replaceChildren();
    const quadro = (titulo, cab, linhas) => {
      const tab = criar('table', 'colunas');
      tab.append(...tabela(cab, linhas));
      // No telemóvel a linha de títulos não cabe: cada valor leva o seu.
      for (const tr of tab.tBodies[0].rows) [...tr.cells].forEach((c, i) => { if (i) c.dataset.rotulo = cab[i]; });
      return [criar('h3', '', titulo), tab];
    };
    const cab = cabecalhos(t);
    const restam = criar('ul', 'encontrado');
    for (const v of r.restam) restam.append(criar('li', '', vulnerabilidade(t, v)));
    return caixa.replaceChildren(
      criar('h2', '', t('cmp_titulo')), criar('p', 'entrada', t('cmp_entrada')), criar('p', 'geral', frase(t, r)),
      ...quadro(t('cmp_ataques'), cab.medidas, r.medidas.map((m) => linhaMedida(t, m))),
      criar('h3', '', t('cmp_restam')), r.restam.length ? restam : criar('p', 'explica', t('cmp_nada_resta')),
      ...quadro(t('cmp_transformacoes'), cab.transformacoes, r.transformacoes.map((x) => transformacao(t, x))),
      ...quadro(t('tabela_utilidade'), ['', t('antes'), t('depois')], utilidade),
      criar('p', 'nota', t('cmp_nota')),
    );
  }

  function linhasUtilidade(t, r, distintos) {
    return [
      [t('linha_registos'), numero(t, r.registos.antes), percentagem(t, r.registos)],
      [t('p_colunas'), numero(t, r.colunas.antes), numero(t, r.colunas.depois)],
      ...distintos.map(([coluna, antes, depois, fora]) => [t('linha_valores')(coluna), numero(t, antes), fora ? t('cmp_saiu') : numero(t, depois)]),
    ];
  }

  global.LetheCompararUi = { desenhar, transformacao, linhaMedida, linhasUtilidade, frase, cabecalhos };
})(window);
