/* LETHE Red Team — liga os cálculos à página.
   Há um só objeto de estado; desenhar() refaz tudo a partir dele, por isso o ecrã
   nunca mostra resultados de uma escolha anterior. Os dados entram com textContent. */
(function () {
  'use strict';

  const G = window.LetheGeneralizar;
  const A = window.LetheAtaques;
  const { hospital, clube, verdade } = window.LetheExemplo;

  const QI = ['nascimento', 'codigo_postal', 'sexo'];
  const SENSIVEL = 'diagnostico';
  const TIPOS = { nascimento: 'data', codigo_postal: 'postal', sexo: 'categoria' };
  const CONTROLOS = { nascimento: 'c-nascimento', codigo_postal: 'c-postal', sexo: 'c-sexo' };
  const PARES = QI.map((c) => ({ a: c, b: c }));
  const ORIGINAL = { nascimento: 'original', codigo_postal: 'original', sexo: 'original', minimo: 1 };
  const RECOMENDADA = { nascimento: 'decada', codigo_postal: 'removida', sexo: 'original', minimo: 5 };
  const N_AMOSTRA = 6;

  const estado = { idioma: 'pt', atacado: false, correcao: { ...ORIGINAL } };
  const certas = new Set(verdade.map(([h, c]) => `${h},${c}`));

  const el = (id) => document.getElementById(id);
  const t = (chave) => window.LetheTextos[estado.idioma][chave];

  function criar(tag, classe, texto) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined) e.textContent = texto;
    return e;
  }

  // ---------- cálculo ----------

  function calcular(correcao) {
    const config = {};
    for (const c of QI) config[c] = { tipo: TIPOS[c], nivel: correcao[c] };
    // A mesma generalização nos dois ficheiros: se só um mudasse, a ligação falharia
    // pelo formato e pareceria proteção.
    let a = G.generalizarLinhas(hospital.map((l, i) => ({ ...l, i })), config);
    const b = G.generalizarLinhas(clube, config);
    const completo = a;
    if (correcao.minimo > 1) a = G.suprimirPequenos(a, QI, correcao.minimo).linhas;

    const isolar = A.isolar(a, QI);
    const isolarTodas = A.isolar(a, [...QI, SENSIVEL]);
    const ligar = A.ligar(a, b, PARES);
    const inferir = A.inferir(a, QI, SENSIVEL, 0.9, completo);
    const ligacoes = new Map(ligar.ligacoes.map((l) => [a[l.indiceA].i, l.indiceB]));
    return {
      linhas: a,
      porIndice: new Map(a.map((l) => [l.i, l])),
      unicos: new Set(isolar.indicesUnicos.map((i) => a[i].i)),
      isolar, isolarTodas, ligar, inferir, ligacoes,
      estadoIsolar: isolarTodas.estado === 'conseguido' ? 'conseguido' : isolar.estado,
      acertos: [...ligacoes].filter(([h, c]) => certas.has(`${h},${c}`)).length,
      distintos: Object.fromEntries(QI.map((c) => [c, new Set(a.map((l) => l[c])).size])),
    };
  }

  const original = calcular(ORIGINAL);
  // Seis registos que o ataque inicial identifica bem, espalhados pelo ficheiro.
  const boas = [...original.ligacoes].filter(([h, c]) => certas.has(`${h},${c}`)).map(([h]) => h).sort((x, y) => x - y);
  const amostra = Array.from({ length: N_AMOSTRA }, (_, i) => boas[Math.floor((i * boas.length) / N_AMOSTRA)]);

  // ---------- formatação ----------

  function mostrar(coluna, valor) {
    if (valor === '*') return t('removido');
    if (coluna === 'codigo_postal' && /^\d{7}$/.test(valor)) return `${valor.slice(0, 4)}-${valor.slice(4)}`;
    if (coluna === 'sexo') return t(`sexo_${valor}`);
    if (coluna === SENSIVEL) return t(`diag_${valor}`);
    return valor;
  }

  function percentagem(valor) {
    return new Intl.NumberFormat(t('lang'), { style: 'percent', maximumFractionDigits: 0, roundingMode: 'floor' }).format(valor);
  }

  // Só as colunas que ainda dizem alguma coisa, para a explicação bater certo com o ficheiro.
  function colunasQueFicaram() {
    const nomes = QI.filter((c) => estado.correcao[c] !== 'removida').map((c) => t(`col_${c}`).toLowerCase());
    return nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} ${t('e')} ${nomes.at(-1)}`;
  }

  function nomeExposto(indiceHospital, indiceClube) {
    const nome = criar('span', 'exposto', clube[indiceClube].nome);
    if (!certas.has(`${indiceHospital},${indiceClube}`)) nome.append(criar('small', '', ` (${t('nome_errado')})`));
    return nome;
  }

  function rasura() {
    const s = criar('span', 'rasura');
    s.append(criar('span', 'so-leitor', t('nome_oculto')));
    return s;
  }

  // ---------- partes da página ----------

  function celula(linha, coluna, conteudo) {
    const td = criar('td', `c-${coluna}`);
    td.setAttribute('role', 'cell');
    td.append(conteudo);
    linha.append(td);
    return td;
  }

  function desenharFicheiro(tabela, r, comNomes) {
    const colunas = ['nome', ...QI, SENSIVEL];
    const thead = criar('thead');
    const cab = criar('tr');
    for (const c of colunas) {
      const th = criar('th', `c-${c}`, t(`col_${c}`));
      th.scope = 'col';
      cab.append(th);
    }
    thead.append(cab);
    const tbody = criar('tbody');
    for (const i of amostra) {
      const tr = criar('tr');
      tr.setAttribute('role', 'row');
      const linha = r.porIndice.get(i);
      if (!linha) {
        tr.className = 'retirada';
        celula(tr, 'nome', t('linha_retirada')).colSpan = colunas.length;
        tbody.append(tr);
        continue;
      }
      const c = comNomes ? r.ligacoes.get(i) : undefined;
      celula(tr, 'nome', c === undefined ? rasura() : nomeExposto(i, c));
      for (const col of [...QI, SENSIVEL]) celula(tr, col, mostrar(col, linha[col]));
      tbody.append(tr);
    }
    tabela.setAttribute('role', 'table');
    tabela.replaceChildren(thead, tbody);
  }

  function preencherAtaque(id, estadoAtaque, valor, unidade, explica, extra) {
    const s = el(id);
    const v = s.querySelector('.veredito');
    v.textContent = t(estadoAtaque);
    v.dataset.estado = estadoAtaque;
    s.querySelector('.valor').textContent = String(valor);
    s.querySelector('.unidade').textContent = unidade;
    const vazio = estadoAtaque === 'nao_testado';
    s.querySelector('.explica').textContent = vazio ? t('nada_testado') : explica;
    s.querySelector('.extra').textContent = vazio ? '' : extra;
  }

  function desenharPontos(r) {
    const f = document.createDocumentFragment();
    hospital.forEach((_, i) => {
      f.append(criar('i', r.unicos.has(i) ? 'unico' : r.porIndice.has(i) ? '' : 'fora'));
    });
    el('pontos').replaceChildren(f);
  }

  function ficha(titulo, campos) {
    const d = criar('div', 'ficha');
    d.append(criar('h3', '', titulo));
    const dl = criar('dl');
    for (const [rotulo, conteudo, comum] of campos) {
      const g = criar('div', comum ? 'comum' : '');
      const dd = criar('dd');
      dd.append(conteudo);
      g.append(criar('dt', '', rotulo), dd);
      dl.append(g);
    }
    d.append(dl);
    return d;
  }

  function desenharPar(r) {
    const caixa = el('par');
    const candidatos = [...amostra, ...r.ligacoes.keys()].filter((i) => r.ligacoes.has(i));
    const i = candidatos.find((h) => certas.has(`${h},${r.ligacoes.get(h)}`)) ?? candidatos[0];
    if (i === undefined) {
      caixa.replaceChildren(criar('p', 'vazio', t(r.linhas.length ? 'par_nada' : 'nada_testado')));
      return;
    }
    const linha = r.porIndice.get(i);
    const comuns = QI.map((c) => [t(`col_${c}`), mostrar(c, linha[c]), true]);
    caixa.replaceChildren(
      ficha(t('par_hospital'), [[t('col_nome'), rasura()], ...comuns, [t('col_diagnostico'), mostrar(SENSIVEL, linha[SENSIVEL])]]),
      ficha(t('par_clube'), [[t('col_nome'), nomeExposto(i, r.ligacoes.get(i))], ...comuns]),
    );
  }

  function desenharGrupo(r) {
    const caixa = el('grupo');
    const maior = r.inferir.grupos.reduce((m, g) => (!m || g.indices.length > m.indices.length ? g : m), null);
    if (!maior) {
      caixa.replaceChildren(criar('p', 'vazio', t(r.linhas.length ? 'grupo_nada' : 'nada_testado')));
      return;
    }
    const exemplo = r.linhas[maior.indices[0]];
    const quem = QI.filter((c) => exemplo[c] !== '*').map((c) => mostrar(c, exemplo[c])).join(', ');
    const ul = criar('ul', 'membros');
    for (const i of maior.indices.slice(0, 8)) {
      const li = criar('li');
      li.append(rasura(), criar('span', '', mostrar(SENSIVEL, r.linhas[i][SENSIVEL])));
      ul.append(li);
    }
    caixa.replaceChildren(criar('h3', '', t('grupo_titulo')(maior.indices.length, quem)), ul);
    if (maior.indices.length > 8) caixa.append(criar('p', 'legenda', t('grupo_mais')(maior.indices.length - 8)));
  }

  function desenharTabela(tabela, titulo, cabecalhos, linhas) {
    const thead = criar('thead');
    const cab = criar('tr');
    for (const c of cabecalhos) {
      const th = criar('th', '', c);
      th.scope = 'col';
      cab.append(th);
    }
    thead.append(cab);
    const tbody = criar('tbody');
    for (const [rotulo, antes, depois, res] of linhas) {
      const tr = criar('tr');
      const th = criar('th', '', rotulo);
      th.scope = 'row';
      tr.append(th, criar('td', 'num', String(antes)), criar('td', 'num', String(depois)));
      if (res) {
        const td = criar('td', 'res', t(res));
        td.dataset.estado = res;
        tr.append(td);
      }
      tbody.append(tr);
    }
    tabela.replaceChildren(criar('caption', '', titulo), thead, tbody);
  }

  function desenharControlos() {
    for (const c of QI) {
      const select = el(CONTROLOS[c]);
      select.replaceChildren(...G.NIVEIS[TIPOS[c]].map((nivel) => {
        const o = criar('option', '', t(nivel === 'removida' ? 'op_removida' : `op_${TIPOS[c]}_${nivel}`));
        o.value = nivel;
        return o;
      }));
      select.value = estado.correcao[c];
    }
    el('c-minimo').value = String(estado.correcao.minimo);
    const valor = t('minimo_valor')(estado.correcao.minimo);
    el('v-minimo').textContent = valor;
    el('c-minimo').setAttribute('aria-valuetext', valor);
  }

  // ---------- desenho completo ----------

  function desenhar() {
    document.documentElement.lang = t('lang');
    document.title = t('pagina_titulo');
    for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
    for (const id of ['idioma', 'recomendada', 'repor']) el(id).textContent = t(id);
    el('atacar').textContent = t(estado.atacado ? 'atacar_feito' : 'atacar');
    el('limites').replaceChildren(...t('limites').map((x) => criar('li', '', x)));
    desenharControlos();

    const r = calcular(estado.correcao);
    desenharFicheiro(el('ficheiro'), r, estado.atacado);
    el('resultados').hidden = !estado.atacado;
    if (!estado.atacado) return;

    el('resumo').textContent = r.linhas.length ? t('resumo')(r.ligar.ligacoes.length, r.acertos, hospital.length) : t('nada_testado');
    preencherAtaque('isolar', r.estadoIsolar, r.isolar.unicas, t('isolar_unidade')(r.isolar.testadas),
      r.isolar.unicas ? t('isolar_explica')(colunasQueFicaram()) : t(r.isolarTodas.unicas ? 'isolar_explica_todas' : 'isolar_explica_ok'), t('isolar_extra')(r.isolarTodas.unicas, r.isolar.k));
    desenharPontos(r);
    const n = r.ligar.ligacoes.length;
    preencherAtaque('ligar', r.ligar.estado, n, t('ligar_unidade')(r.ligar.testadas),
      n ? t('ligar_explica')(colunasQueFicaram()) : t('ligar_explica_ok'),
      n ? t('ligar_extra')(percentagem(r.acertos / n)) : t('ligar_extra_ok'));
    desenharPar(r);
    const g = r.inferir.grupos.length;
    preencherAtaque('inferir', r.inferir.estado, r.inferir.reveladas, t('inferir_unidade')(r.inferir.testadas),
      t(g ? 'inferir_explica' : 'inferir_explica_ok'), g ? t('inferir_extra')(g) : '');
    desenharGrupo(r);

    desenharTabela(el('comparacao'), t('tabela_ataques'), ['', t('antes'), t('depois'), t('resultado')], [
      [t('linha_isolar'), original.isolar.unicas, r.isolar.unicas, r.isolar.estado],
      [t('linha_isolar_todas'), original.isolarTodas.unicas, r.isolarTodas.unicas, r.isolarTodas.estado],
      [t('linha_ligar'), original.ligar.ligacoes.length, n, r.ligar.estado],
      [t('linha_inferir'), original.inferir.reveladas, r.inferir.reveladas, r.inferir.estado],
    ]);
    desenharTabela(el('utilidade'), t('tabela_utilidade'), ['', t('antes'), t('depois')], [
      [t('linha_registos'), hospital.length, r.linhas.length],
      ...QI.map((c) => [t('linha_valores')(t(`col_${c}`)), original.distintos[c], r.distintos[c]]),
    ]);
    desenharFicheiro(el('ficheiro-corrigido'), r, true);
    const vereditos = [['isolar', r.estadoIsolar], ['ligar', r.ligar.estado], ['inferir', r.inferir.estado]];
    el('anuncio').textContent = [...vereditos.map(([id, e]) => `${t(`${id}_titulo`)} ${t(e)}.`), el('resumo').textContent].join(' ');
  }

  // ---------- ações ----------

  function corrigir(mudanca) {
    Object.assign(estado.correcao, mudanca);
    desenhar();
  }

  el('atacar').addEventListener('click', () => {
    if (estado.atacado) {
      el('corrigir').scrollIntoView();
      return;
    }
    estado.atacado = true;
    desenhar();
  });
  el('idioma').addEventListener('click', () => {
    estado.idioma = estado.idioma === 'pt' ? 'en' : 'pt';
    desenhar();
  });
  for (const c of QI) el(CONTROLOS[c]).addEventListener('change', (e) => corrigir({ [c]: e.target.value }));
  el('c-minimo').addEventListener('input', (e) => corrigir({ minimo: Number(e.target.value) }));
  el('recomendada').addEventListener('click', () => corrigir(RECOMENDADA));
  el('repor').addEventListener('click', () => corrigir(ORIGINAL));

  if (new URLSearchParams(location.search).get('lang') === 'en') estado.idioma = 'en';
  desenhar();
})();
