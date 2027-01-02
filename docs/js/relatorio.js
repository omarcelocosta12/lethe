/* LETHE — relatório para o encarregado de proteção de dados, em PDF ou HTML.
   Só recebe nomes de colunas e contagens: não tem por onde deixar passar um valor do
   ficheiro. Constrói-se em DOM, com textContent, e o mesmo documento serve os dois
   formatos. O PDF sai da janela de impressão do browser: dá texto que se seleciona e
   lê em voz alta, sem nenhuma biblioteca. */
(function (global) {
  'use strict';

  const VERSAO = '0.8.0';
  const { criar } = global.LetheDom;
  const Painel = global.LethePainelUi;
  const Comparar = global.LetheCompararUi;
  const ATAQUES = ['isolar', 'ligar', 'inferir'];
  const TINTA = '#14264a';
  const MARCADOR = '#ffdb4d';
  const CONTORNO = '#8f7300';
  const MEIO = '#93a7c8';
  const PAUTA = '#b3c3da';

  const ESTILO = `
.rel{font:10pt/1.5 "Atkinson Hyperlegible Next",Verdana,sans-serif;color:#14264a;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-variant-numeric:tabular-nums}
.rel *{box-sizing:border-box}
.rel h1,.rel h2,.rel h3,.rel p,.rel ul,.rel ol,.rel table,.rel dl,.rel dd,.rel figure{margin:0;padding:0}
.rel h1,.rel h2,.rel h3{line-height:1.12;text-wrap:balance;break-after:avoid}
.rel h2{font-size:17pt;font-weight:750;letter-spacing:-.01em;border-top:2.5pt solid #14264a;padding-top:7pt;margin-top:26pt}
.rel section h2 span{display:inline-block;min-width:28pt}
.rel h3{font-size:11.5pt;font-weight:700;margin-top:15pt}
.rel p{margin-top:7pt;max-width:38em;orphans:3;widows:3}
.rel ul{margin-top:5pt;padding-left:13pt;max-width:38em}
.rel li{margin-top:3pt}
.rel p,.rel li,.rel td,.rel th,.rel dd{overflow-wrap:anywhere}
.rel table{width:100%;border-collapse:collapse;margin-top:8pt}
.rel th,.rel td{text-align:left;vertical-align:top;padding:5pt 9pt 5pt 0;border-bottom:.75pt solid #b3c3da}
.rel thead{display:table-header-group}
.rel thead th{font-size:8.5pt;font-weight:500;color:#465778;vertical-align:bottom}
.rel tbody th{font-weight:650;min-width:7.5em}
.rel td{min-width:4.6em}
.rel tr,.rel figure,.rel li,.rel .decisao,.rel .aviso{break-inside:avoid}
.rel .geral{font-size:13pt;line-height:1.35;font-weight:650}
.rel .suave{color:#465778}
.rel .estado{display:inline-block;font-weight:700;font-size:9pt;line-height:1.2;padding:3pt 6pt;border:1.25pt solid #14264a;border-radius:2pt}
.rel .estado[data-estado=conseguido]{background:#a81e2d;border-color:#a81e2d;color:#fff}
.rel .estado[data-estado=inconclusivo]{border-style:dashed}
.rel .estado[data-estado=nao_testado]{border-style:dotted;border-color:#465778;color:#465778}
.rel .contas{display:flex;flex-wrap:wrap;gap:9pt 22pt;margin-top:12pt}
.rel dt{font-size:8.5pt;color:#465778}
.rel .contas dd{font-size:16pt;font-weight:750;line-height:1.2}
.rel .pares{display:flex;flex-wrap:wrap;gap:10pt 26pt;margin-top:10pt}
.rel .pares figure{flex:1 1 150pt;max-width:225pt}
.rel figure.larga{margin-top:10pt}
.rel figcaption{font-size:8.5pt;color:#465778;margin-top:5pt}
.rel svg{display:block;width:100%;height:auto}
.rel .amostra{display:inline-block;width:11pt;height:8pt;margin-right:3pt}
.rel .aviso{border:1.5pt solid #14264a;padding:9pt 12pt;margin-top:12pt}
.rel .aviso p{margin:0;max-width:none}
.rel .decisao{border:1.5pt solid #14264a;padding:10pt 12pt 34pt;margin-top:10pt}
.rel .decisao p{margin:0 0 34pt}
.rel .decisao p:last-child{margin:0}
.rel .capa{background:#dfe8f3;border-top:7pt solid #14264a;padding:22pt 26pt 24pt;display:flex;flex-direction:column;min-height:248mm;break-after:page}
.rel .marca{font-size:14pt;font-weight:750;margin:0}
.rel .capa h1{font-size:37pt;font-weight:750;letter-spacing:-.022em;line-height:1.02;margin-top:58pt;max-width:12em}
.rel .capa .nome{font-size:14pt;font-weight:600;margin-top:13pt}
.rel .capa .provas{margin:auto 0;padding-block:30pt}
.rel .prova{margin-top:15pt;break-inside:avoid}
.rel .prova .linha{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:3pt 12pt;margin:0 0 5pt;max-width:none}
.rel .prova b{font-size:13pt}
.rel .prova svg{height:17pt}
.rel .capa dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9pt 22pt}
.rel .capa dd{font-weight:650}
.rel .capa .legal{font-size:8.5pt;line-height:1.45;border-top:.75pt solid #14264a;padding-top:8pt;margin-top:18pt;max-width:none}
.rel .indice{list-style:none;columns:2;column-gap:26pt;padding:0;max-width:none}
.rel .indice li{padding:3pt 0;margin:0}
.rel .indice span{display:inline-block;min-width:20pt;font-weight:700}
.rel .indice a{color:inherit;text-decoration:none}
.rel nav h2{border:0;padding:0;margin:0}
.rel .final{break-inside:avoid}
@media screen{.rel{max-width:50rem;margin:0 auto;padding:1.25rem;font-size:1rem}.rel .capa{min-height:0;margin-bottom:2rem}.rel .tabela{overflow-x:auto}}
@media screen and (max-width:36rem){.rel .capa{padding:1rem}.rel .capa h1{font-size:2.1rem;margin-top:2rem}.rel .capa dl{grid-template-columns:minmax(0,1fr)}.rel .indice{columns:1}.rel .tabela table{min-width:32rem}}
`;

  // Texto entre aspas dentro de CSS: sem isto, um nome estranho podia fechar a regra.
  const emCss = (s) => `"${String(s).replace(/[^\p{L}\p{N} .,:_/()-]/gu, ' ')}"`;
  const pagina = (t) => `
@page{size:A4;margin:17mm 18mm 19mm;
@bottom-left{content:${emCss(t('rel_rodape'))};font:8pt "Atkinson Hyperlegible Next",Verdana,sans-serif;color:#465778}
@bottom-right{content:${emCss(t('rel_pagina'))} " " counter(page) " / " counter(pages);font:8pt "Atkinson Hyperlegible Next",Verdana,sans-serif;color:#465778}}
@page :first{@bottom-left{content:""}@bottom-right{content:""}}`;

  // ---------- peças ----------

  const p = (texto, classe) => criar('p', classe, texto);
  const nota = (texto) => p(texto, 'suave');

  function lista(textos) {
    const ul = criar('ul');
    for (const x of textos) ul.append(criar('li', '', x));
    return ul;
  }

  function tabela(cab, linhas) {
    const caixa = criar('div', 'tabela');
    caixa.tabIndex = 0; // num ecrã estreito a tabela desliza, e tem de dar para o fazer com o teclado
    const tab = criar('table');
    const [thead, tbody] = Painel.tabela(cab || [], linhas.map((l) => l.map((x) => (x instanceof Node ? x : String(x ?? '')))));
    tab.append(...(cab ? [thead, tbody] : [tbody]));
    caixa.append(tab);
    return caixa;
  }

  function selo(t, estado) {
    const s = criar('span', 'estado', t(estado));
    s.dataset.estado = estado;
    return s;
  }

  function svg(largura, altura, rotulo, formas) {
    const de = (tag, atributos) => {
      const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, String(v));
      return e;
    };
    const s = de('svg', { viewBox: `0 0 ${largura} ${altura}`, ...(rotulo ? { role: 'img', 'aria-label': rotulo } : { 'aria-hidden': 'true' }) });
    s.append(...formas.map(([tag, a]) => de(tag, a)));
    return s;
  }

  // Um só registo apanhado tem de se ver, mesmo que seja menos de 1%.
  const centesimas = (m) => (m.estado === 'nao_testado' || !m.total ? 0 : Math.ceil((m.n / m.total) * 100));

  function rasura(m) {
    const semTeste = m.estado === 'nao_testado';
    const s = svg(500, 20, '', semTeste
      ? [['rect', { x: 0.75, y: 0.75, width: 498.5, height: 18.5, fill: 'none', stroke: TINTA, 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }]]
      : [['rect', { x: 0, y: 0, width: 500, height: 20, fill: TINTA }], ...(m.n ? [['rect', { x: 0, y: 0, width: centesimas(m) * 5, height: 20, fill: MARCADOR }]] : [])]);
    s.setAttribute('preserveAspectRatio', 'none');
    return s;
  }

  function pontos(t, titulo, m) {
    const cheios = centesimas(m);
    const texto = m.estado === 'nao_testado' ? t('nao_testado') : t('medida_de')(m.n, m.total);
    const figura = criar('figure');
    figura.append(svg(200, 50, `${titulo}: ${texto}`, Array.from({ length: 100 }, (_, i) => ['circle', {
      cx: 5 + (i % 20) * 10, cy: 5 + Math.floor(i / 20) * 10, r: 3.7,
      ...(m.estado === 'nao_testado' ? { fill: 'none', stroke: PAUTA } : i < cheios ? { fill: MARCADOR, stroke: CONTORNO, 'stroke-width': 0.8 } : { fill: TINTA }),
    }])), criar('figcaption', '', `${titulo}: ${texto}`));
    return figura;
  }

  const CORES = { sos: MARCADOR, pequenos: MEIO, maiores: TINTA, por_testar: '#fff' };
  function barraGrupos(t, titulo, g) {
    const total = Object.values(g).reduce((s, n) => s + n, 0);
    const figura = criar('figure', 'larga');
    let x = 0;
    const formas = Object.entries(g).filter(([, n]) => n > 0).map(([id, n]) => {
      const largura = (n / total) * 498;
      const f = ['rect', { x: 1 + x, y: 1, width: Math.max(largura, 1.5), height: 18, fill: CORES[id], stroke: TINTA, 'stroke-width': 0.8 }];
      x += largura;
      return f;
    });
    figura.append(svg(500, 20, `${titulo}: ${Object.entries(g).map(([id, n]) => `${t(`rel_grupo_${id}`)}, ${n}`).join('; ')}`, formas), criar('figcaption', '', titulo));
    return figura;
  }

  function legenda(t, id) {
    const caixa = criar('span');
    const s = svg(12, 9, '', [['rect', { x: 0.5, y: 0.5, width: 8, height: 8, fill: CORES[id], stroke: TINTA, 'stroke-width': 0.8 }]]);
    s.setAttribute('class', 'amostra');
    caixa.append(s, t(`rel_grupo_${id}`));
    return caixa;
  }

  // ---------- documento ----------

  function capa(d, t) {
    const caixa = criar('header', 'capa');
    const provas = criar('div', 'provas');
    for (const a of ATAQUES) {
      const [n, total] = d.resumo.medidas[a];
      const estado = d.resumo.estados[a];
      const prova = criar('div', 'prova');
      const linha = p('', 'linha');
      linha.append(criar('b', '', t(`${a}_nome`)), criar('span', '', estado === 'nao_testado' ? t(estado) : `${t(estado)}: ${t('medida_de')(n, total)}`));
      prova.append(linha, rasura({ estado, n, total }));
      provas.append(prova);
    }
    provas.append(nota(t('rel_capa_legenda')));
    const dl = criar('dl');
    for (const [rotulo, valor] of [[t('rel_id'), d.id], [t('rel_data'), d.data], [t('rel_testado'), d.versao], [t('rel_versao'), VERSAO]]) {
      const div = criar('div');
      div.append(criar('dt', '', rotulo), criar('dd', '', valor));
      dl.append(div);
    }
    caixa.append(p('LETHE', 'marca'), criar('h1', '', t('rel_titulo')), p(d.nome, 'nome'), provas, dl, p(t('rel_legal'), 'legal'));
    return caixa;
  }

  function seccaoAtaque(d, t, id) {
    const r = d.resumo;
    const medidas = d.comparacao.medidas.filter((m) => m.medida.startsWith(id));
    const partes = [criar('p')];
    partes[0].append(selo(t, r.estados[id]));
    partes.push(p(t(`rel_pergunta_${id}`)));
    for (const m of medidas) {
      const pares = criar('div', 'pares');
      if (d.corrigido) pares.append(pontos(t, t('antes'), m.antes), pontos(t, t('depois'), m.depois));
      else pares.append(pontos(t, t('p_medido'), m.depois));
      partes.push(criar('h3', '', Comparar.linhaMedida(t, m)[0]), pares);
    }
    partes.push(nota(t('regua')), criar('h3', '', t('p_limites')), lista(t(`limites_${id}`)));
    return partes;
  }

  function seccoes(d, t) {
    const r = d.resumo;
    const c = d.comparacao;
    const cab = Comparar.cabecalhos(t);
    const contas = criar('dl', 'contas');
    for (const [rotulo, n] of d.contas) {
      const div = criar('div');
      div.append(criar('dt', '', rotulo), criar('dd', '', String(n)));
      contas.append(div);
    }
    const aviso = criar('div', 'aviso');
    aviso.append(p(t('rel_legal')));
    const decisao = criar('div', 'decisao');
    decisao.append(p(`${t('rel_nome')}:`), p(`${t('rel_assinatura')}:`));

    return [
      ['rel_s_identificacao', tabela(null, [
        [t('rel_id'), d.id], [t('rel_data'), d.data], [t('rel_versao'), VERSAO], [t('rel_ficheiro'), d.nome], [t('rel_sha'), d.sha],
        [t('rel_lista'), d.lista ? d.lista.nome : t('rel_nenhuma')], ...(d.lista ? [[t('rel_sha'), d.lista.sha]] : []),
      ])],
      ['rel_s_ficheiro', tabela(null, [...d.factos, [t('rel_registos'), d.registos], [t('p_colunas'), c.colunas.antes], [t('rel_texto'), d.texto]]),
        criar('h3', '', t('rel_colunas')), tabela([t('c_coluna'), t('c_papel'), t('rel_origem'), t('rel_nivel')], d.colunas)],
      ['p_titulo', nota(d.versao), p(Painel.frase(t, r), 'geral'), contas,
        tabela([t('p_ataque'), t('resultado'), t('p_medido'), t('p_fazer')], ATAQUES.map((a) => [
          t(`${a}_nome`), selo(t, r.estados[a]), Painel.medida(t, r, a), Painel.acao(t, r.acoes.find((x) => x.ataque === a))])), nota(t('p_nota'))],
      ['rel_s_metodo', p(t('rel_metodo_entrada')), tabela([t('p_ataque'), t('rel_como'), t('rel_criterio')], ATAQUES.map((a) => [t(`${a}_nome`), t(`metodo_${a}`), t(`rel_par_${a}`)])),
        tabela(null, [[t('rel_pessoa'), d.pessoa], [t('rel_regra'), t('rel_regra_texto')], ...(d.perfil ? [[t('perfil'), t('rel_perfil')(t(`perfil_${d.perfil}`))]] : []), [t('rel_metodo'), t('fonte')]]), nota(t('rel_metodo_mais'))],
      ['rel_s_isolar', ...seccaoAtaque(d, t, 'isolar')],
      ['rel_s_ligar', ...seccaoAtaque(d, t, 'ligar')],
      ['rel_s_inferir', ...seccaoAtaque(d, t, 'inferir')],
      ['p_vulnerabilidades', nota(d.versao), r.vulnerabilidades.length
        ? tabela([t('p_ataque'), t('p_encontrado')], r.vulnerabilidades.map((v) => [t(`${v.ataque}_nome`), Painel.vulnerabilidade(t, v)])) : p(t('rel_nada_encontrado'))],
      ['rel_s_evidencia', p(t('rel_evidencia_entrada')), criar('h3', '', t('rel_grupos')), p(t('rel_grupos_explica')),
        barraGrupos(t, t(d.corrigido ? 'antes' : 'p_medido'), c.grupos.antes), ...(d.corrigido ? [barraGrupos(t, t('depois'), c.grupos.depois)] : []),
        tabela(['', ...(d.corrigido ? [t('antes'), t('depois')] : [t('p_medido')])], Object.keys(c.grupos.antes).map((g) => [legenda(t, g), c.grupos.antes[g], ...(d.corrigido ? [c.grupos.depois[g]] : [])])),
        ...(d.exposicao.length > 1 ? [criar('h3', '', t('exposicao_titulo')), tabela([t('c_coluna'), t('exposicao_com'), t('exposicao_sem')], d.exposicao.map((x) => [x.coluna, x.antes, x.sem]))] : []),
        criar('h3', '', t('rel_exemplo')), p(t('rel_exemplo_texto'))],
      ['rel_s_melhorias', tabela([t('p_ataque'), t('p_fazer')], r.acoes.map((a) => [t(`${a.ataque}_nome`), Painel.acao(t, a)]))],
      ['cmp_titulo', ...(c.transformacoes.length ? [
        p(Comparar.frase(t, c), 'geral'),
        criar('h3', '', t('cmp_ataques')), tabela(cab.medidas, c.medidas.map((m) => [...Comparar.linhaMedida(t, m).slice(0, 4), selo(t, m.depois.estado)])),
        criar('h3', '', t('cmp_transformacoes')), tabela(cab.transformacoes, c.transformacoes.map((x) => Comparar.transformacao(t, x))),
        criar('h3', '', t('tabela_utilidade')), tabela(['', t('antes'), t('depois')], d.utilidade),
        criar('h3', '', t('cmp_restam')), r.vulnerabilidades.length ? lista(r.vulnerabilidades.map((v) => Painel.vulnerabilidade(t, v))) : p(t('cmp_nada_resta')),
        nota(t('cmp_nota')),
      ] : [p(t('rel_sem_comparacao'))])],
      ['qual_titulo', p(t('qual_entrada')), d.qualidade.length ? tabela([t('c_coluna'), t('qual_problema'), t('p_registos')], d.qualidade) : p(t('qual_resumo')(0, 0))],
      ['rel_s_limites', lista([...t('rel_leituras'), ...t('rel_limites_mais')]), tabela(null, [[t('rel_fora'), d.fora]]),
        ...(d.perfil ? [criar('h3', '', t('rel_perfil_listas')(t(`perfil_${d.perfil}`))), lista(t(`perfil_${d.perfil}_listas`))] : [])],
      ['rel_s_final', p(Painel.frase(t, r), 'geral'), p(t(`rel_final_${r.geral}`)), aviso, criar('h3', '', t('rel_decisao')), decisao],
    ];
  }

  function construir(d, t) {
    const rel = criar('main', 'rel');
    rel.lang = t('lang');
    const indice = criar('ol', 'indice');
    const todas = seccoes(d, t).map(([chave, ...partes], i) => {
      const s = criar('section');
      s.id = `s${i + 1}`;
      if (chave === 'rel_s_final') s.className = 'final';
      const h2 = criar('h2');
      h2.append(criar('span', '', String(i + 1)), ` ${t(chave)}`);
      s.append(h2, ...partes);
      const li = criar('li');
      const a = criar('a');
      a.href = `#${s.id}`;
      a.append(criar('span', '', String(i + 1)), ` ${t(chave)}`);
      li.append(a);
      indice.append(li);
      return s;
    });
    const inicio = criar('nav');
    inicio.setAttribute('aria-label', t('rel_indice'));
    inicio.append(criar('h2', '', t('rel_indice')), indice);
    rel.append(capa(d, t), inicio, ...todas);
    return rel;
  }

  function gerar(d, t) {
    const doc = document.implementation.createHTMLDocument(`${t('rel_titulo')}: ${d.nome}`);
    doc.documentElement.lang = t('lang');
    const meta = (a) => {
      const m = doc.createElement('meta');
      for (const [k, v] of Object.entries(a)) m.setAttribute(k, v);
      return m;
    };
    doc.head.prepend(meta({ charset: 'utf-8' }), meta({ name: 'viewport', content: 'width=device-width, initial-scale=1' }));
    doc.body.append(construir(d, t));
    // A página não admite estilos no HTML, nem num documento à parte. Juntam-se no fim, já em texto.
    const html = new XMLSerializer().serializeToString(doc.documentElement)
      .replace(/ xmlns="http:\/\/www\.w3\.org\/(?:1999\/xhtml|2000\/svg)"/g, '');
    return `<!DOCTYPE html>\n${html.replace('</head>', () => `<style>body{margin:0}${ESTILO}${pagina(t)}</style></head>`)}\n`;
  }

  /* Junta o relatório à página, só visível na impressão, e abre a janela de imprimir.
     Fica numa árvore à parte (shadow root), para os estilos da página não lhe chegarem. */
  function imprimir(d, t, nome) {
    const folha = (css) => {
      const f = new CSSStyleSheet();
      f.replaceSync(css);
      return f;
    };
    const caixa = criar('div');
    caixa.id = 'impressao';
    const raiz = caixa.attachShadow({ mode: 'open' });
    raiz.adoptedStyleSheets = [folha(ESTILO)];
    raiz.append(construir(d, t));
    const daPagina = folha(`#impressao{display:none}@media print{html,body{background:#fff;margin:0}body > *{display:none!important}body > #impressao{display:block!important}}${pagina(t)}`);
    const titulo = document.title;
    // Há browsers que avisam do fim cedo demais: por isso também se limpa ao voltar à página.
    const limpar = () => {
      if (!caixa.isConnected) return;
      caixa.remove();
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((f) => f !== daPagina);
      if (document.title === nome) document.title = titulo;
    };
    document.getElementById('impressao')?.remove();
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, daPagina];
    document.body.append(caixa);
    document.title = nome; // é o nome que o browser propõe para o PDF
    for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, limpar, { once: true });
    window.addEventListener('afterprint', () => setTimeout(limpar, 500), { once: true });
    window.print();
  }

  global.LetheRelatorio = { gerar, imprimir, VERSAO };
})(window);
