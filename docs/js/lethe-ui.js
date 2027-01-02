/* LETHE — página para ficheiros próprios.
   Tudo o que se vê sai do objeto estado. Do ficheiro só chegam ao ecrã e ao relatório
   nomes de colunas e contagens: cruzar pessoas reais mostra quantas, nunca quem. */
(function () {
  'use strict';

  const G = window.LetheGeneralizar;
  const N = window.LetheAnalise;
  const K = window.LetheClassificar;
  const Csv = window.LetheCsv;
  const Ui = window.LetheImportarUi;
  const Painel = window.LethePainelUi;
  const CompararUi = window.LetheCompararUi;
  const { criar, escolha, tabelaComparacao } = window.LetheDom;
  const { ATAQUES } = window.LethePainel;

  // Sem herança: uma coluna chamada "constructor" não pode parecer já ligada a outra.
  const semNada = () => Object.create(null);

  const estado = {
    idioma: 'pt', ficheiro: null, linhas: [], achados: [], exposicao: [], colunas: [], perfil: '', proprias: [], livro: null, origem: null, livroLista: null, origemLista: null, lista: null, mapa: semNada(), pessoa: null, minimo: 1, tirarUnicos: false, tirarIlegiveis: false, atacado: false, exemplo: true, mensagem: null, mensagemLista: null,
  };

  /** @type {(id: string) => any} os controlos têm tipos diferentes */

  const el = (id) => document.getElementById(id);
  const t = (chave) => {
    const proprio = window.LetheTextosPagina[estado.idioma][chave];
    return proprio !== undefined ? proprio : window.LetheTextos[estado.idioma][chave];
  };
  const enumerar = (nomes) => (nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} ${t('e')} ${nomes.at(-1)}`);

  // ---------- leitura ----------

  async function resumoSha(bytes) {
    const h = await crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  // Devolve o ficheiro lido, ou { erro } com uma função que dá a mensagem na língua atual.
  async function ler(nome, bytes, indice) {
    const excel = /\.xls[xm]$/i.test(nome);
    if (!excel && !/\.(csv|txt)$/i.test(nome)) return { erro: () => t('erro_tipo') };
    let lido;
    let livro = null;
    try {
      if (excel) {
        const x = await window.LetheXlsx.ler(bytes, indice);
        livro = { folhas: x.folhas, indice: x.indice };
        // No Excel, uma linha mais curta é só uma linha com células vazias no fim.
        lido = { ...Csv.tabelaDeMatriz(x.matriz), desiguais: 0, delimitador: ';', encoding: null };
      } else lido = Csv.lerCsvDeArrayBuffer(bytes);
    } catch (e) {
      if (e.codigo === 'grande') return { livro, erro: () => t(`erro_grande_${e.limite}`) };
      if (e.codigo === 'repetidas') return { livro, erro: () => t('erro_repetidas')(e.colunas.join(', ')) };
      if (e.codigo === 'sem_nome') return { livro, erro: () => t('erro_sem_nome') };
      if (e.codigo === 'aspas') return { erro: () => t('erro_aspas')(e.linha) };
      return { erro: () => t(excel ? 'erro_excel' : 'erro_leitura') };
    }
    if (!lido.headers.length || !lido.rows.length) return { livro, erro: () => t('erro_vazio') };
    const avisos = Csv.avisos(lido);
    if (/\.xlsm$/i.test(nome)) avisos.push({ codigo: 'macros' });
    if (lido.rows.length > 100000) avisos.push({ codigo: 'lento', n: lido.rows.length });
    return {
      nome, livro, avisos, cabecalhos: lido.headers, linhas: lido.rows, delimitador: lido.delimitador,
      encoding: lido.encoding, bytes: bytes.byteLength, sha: await resumoSha(bytes),
    };
  }

  const descrever = (f) => [t('ficheiro_ok')(f.nome, f.linhas.length, f.cabecalhos.length), f.livro?.folhas.length > 1 ? t('folha_lida')(f.livro.folhas[f.livro.indice].nome) : ''].join(' ').trim();

  function limparLista() {
    Object.assign(estado, { lista: null, mapa: semNada(), mensagemLista: null, livroLista: null, origemLista: null });
    el('lista').value = '';
  }

  // Só conta o último ficheiro pedido: o exemplo inicial nunca pode tapar o de quem usa.
  let pedido = 0;

  function usarFicheiro(f) {
    limparLista();
    el('legitimo').checked = false;
    el('chave').value = '';
    el('tapar').checked = true;
    el('tapar-org').checked = false;
    Object.assign(estado, { ficheiro: f.erro ? null : f, minimo: 1, tirarUnicos: false, tirarIlegiveis: false, atacado: false, exemplo: false });
    estado.livro = f.livro || null;
    estado.proprias = [];
    estado.colunas = f.erro ? [] : K.classificar(f.cabecalhos, f.linhas).map((c) => ({ ...c, sugerido: c.papel, propria: null, revista: null }));
    estado.pessoa = f.erro ? null : K.sugerirPessoa(estado.colunas, f.linhas);
    el('so-incertas').checked = false;
    estado.mensagem = f.erro || (() => descrever(f));
    el('estado-ficheiro').classList.toggle('erro', Boolean(f.erro));
    avisar('preparar-aviso', '');
    avisar('guardar-aviso', '');
    desenhar();
  }

  function usarLista(f) {
    estado.lista = f.erro ? null : f;
    estado.livroLista = f.livro || null;
    estado.mapa = semNada();
    if (!f.erro) {
      // Só liga sozinho o que tem o mesmo nome; o resto é escolha de quem testa.
      for (const c of estado.colunas) if (f.cabecalhos.includes(c.coluna)) estado.mapa[c.coluna] = c.coluna;
    }
    estado.mensagemLista = f.erro || (() => descrever(f));
    el('estado-lista').classList.toggle('erro', Boolean(f.erro));
    desenhar();
  }

  async function usarExemplo() {
    const meu = ++pedido;
    const { hospital, clube } = window.LetheExemplo;
    const comoFicheiro = async (nome, linhas) => {
      const bytes = new TextEncoder().encode(Csv.paraCsv(Object.keys(linhas[0]), linhas, ';'));
      return ler(nome, bytes.buffer);
    };
    const [a, b] = [await comoFicheiro(t('exemplo_nome'), hospital), await comoFicheiro(t('exemplo_lista'), clube)];
    if (meu !== pedido) return;
    estado.origem = null;
    usarFicheiro(a);
    Object.assign(estado, { exemplo: true, atacado: true, mensagem: () => t('exemplo_ativo')(hospital.length) });
    el('legitimo').checked = true;
    usarLista(b);
  }

  // ---------- cálculo ----------

  const auxiliar = () => (estado.lista ? { linhas: estado.lista.linhas, mapa: estado.mapa } : null);

  function calcular(original) {
    const colunas = original ? noOriginal() : estado.colunas;
    return N.analisar(original ? estado.ficheiro.linhas : estado.linhas, {
      colunas,
      minimo: original ? 1 : estado.minimo,
      tirarUnicos: !original && estado.tirarUnicos,
      tirarIlegiveis: !original && estado.tirarIlegiveis,
      pessoa: estado.pessoa,
      auxiliar: auxiliar(),
    });
  }

  function linhasComparacao(o, r) {
    return [
      [t('linha_isolar'), o.isolar.unicas, r.isolar.unicas, r.isolar.estado],
      [t('linha_isolar_todas'), o.isolarTodas.unicas, r.isolarTodas.unicas, r.isolarTodas.estado],
      [t('linha_ligar'), o.ligar.ligacoes.length, r.ligar.ligacoes.length, r.ligar.estado],
      [t('linha_inferir'), o.inferir.reveladas, r.inferir.reveladas, r.inferir.estado],
    ].map(([rotulo, a, d, e]) => (e === 'nao_testado' ? [rotulo, '–', '–', t(e), e] : [rotulo, a, d, t(e), e]));
  }

  function linhasUtilidade(o, r) {
    return [
      [t('linha_registos'), estado.ficheiro.linhas.length, r.mantidos.length],
      ...estado.colunas.filter((c) => c.papel === 'qi').map((c) => [t('linha_valores')(c.coluna), o.distintos[c.coluna], r.distintos[c.coluna]]),
    ];
  }

  // ---------- desenho ----------

  function avisar(id, texto) { el(id).textContent = texto; }

  function desenharColunas() {
    Ui.desenharColunas(el('colunas'), t, estado.colunas, estado.proprias, {
      mudarPapel(i, papel, propria) {
        const c = estado.colunas[i];
        const igual = papel === c.sugerido && !propria;
        Object.assign(c, { papel, propria, nivel: 'original', revista: igual ? 'confirmada' : 'mudada' });
        atualizar();
      },
      mudar(i, campos) {
        Object.assign(estado.colunas[i], campos);
        atualizar();
      },
      confirmar(i) {
        estado.colunas[i].revista = 'confirmada';
        desenharRevisao();
      },
    });
    Ui.desenharProprias(el('propria-lista'), t, estado.proprias, (i) => {
      const [fora] = estado.proprias.splice(i, 1);
      for (const c of estado.colunas) if (c.propria === fora.nome) c.propria = null;
      desenharColunas();
      el('propria-nome').focus();
    });
    el('propria-papel-campo').replaceChildren(escolha('propria-papel', '', ['direto', 'qi', 'sensivel', 'outro'].map((p) => [p, t(`papel_${p}`)]),
      el('propria-papel')?.value || 'sensivel', () => {}));
  }

  function desenharPerfil() {
    el('perfil-campo').replaceChildren(escolha('perfil', '', [['', t('perfil_nenhum')], ...window.LethePerfis.NOMES.map((p) => [p, t(`perfil_${p}`)])],
      estado.perfil, (v) => { estado.perfil = v; desenharDicas(); }));
    desenharDicas();
  }

  const desenharDicas = () => Ui.desenharPerfil(el('perfil-ajuda'), t, estado.perfil, window.LethePerfis.lembretes(estado.perfil, estado.colunas));

  // O que muda quando se revê uma coluna, sem refazer a tabela nem os ataques.
  function desenharRevisao() {
    const { colunas, ficheiro } = estado;
    const faltam = colunas.filter(Ui.porRever);
    avisar('por-rever', colunas.length ? t('por_rever')(faltam.length) : '');
    el('aceitar-todas').hidden = !faltam.length;
    el('so-incertas-area').hidden = !colunas.some((c) => c.confianca === 'baixa');
    if (el('so-incertas-area').hidden) el('so-incertas').checked = false;
    el('colunas').classList.toggle('so-incertas', el('so-incertas').checked);
    el('nao-revistas').hidden = !faltam.length;
    avisar('nao-revistas', faltam.length ? t('nao_revistas')(faltam.length, enumerar(faltam.map((c) => c.coluna || '-'))) : '');
    Ui.desenharResumo(el('resumo-colunas'), t, colunas);
    desenharDicas();
    el('etapas').hidden = !ficheiro;
    if (!ficheiro) return;
    Ui.desenharEtapas(el('etapas'), t, [
      ['etapa_1', '#largar', ficheiro.nome],
      ['etapa_2', '#classificar', t('etapa_2_nota')(colunas.length)],
      ['etapa_3', '#confirmar', t('por_rever')(faltam.length)],
      ['etapa_4', '#passo-atacar', t(estado.atacado ? 'etapa_4_feita' : 'etapa_4_falta')],
    ], estado.atacado ? 3 : 2);
  }

  function desenharPessoa() {
    const i = estado.colunas.findIndex((c) => c.coluna === estado.pessoa);
    el('pessoa-campo').replaceChildren(escolha('pessoa', '', [['', t('pessoa_nenhuma')], ...estado.colunas.map((c, n) => [String(n), c.coluna || '-'])],
      i < 0 ? '' : String(i), (v) => {
        estado.pessoa = v === '' ? null : estado.colunas[Number(v)].coluna;
        atualizar();
        notaPessoa();
      }));
    notaPessoa();
  }

  function notaPessoa() {
    const { ficheiro, pessoa } = estado;
    const n = ficheiro && pessoa !== null ? new Set(ficheiro.linhas.map((l) => G.normalizarTexto(l[pessoa]))).size : 0;
    avisar('pessoa-nota', [n ? t('pessoa_contagem')(ficheiro.linhas.length, n) : '', t('pessoa_nota')].join(' ').trim());
  }

  function desenharMapa() {
    const caixa = el('mapa');
    const qis = estado.colunas.map((c, i) => [c, i]).filter(([c]) => c.papel === 'qi');
    caixa.hidden = !estado.lista || !qis.length;
    if (caixa.hidden) return;
    caixa.replaceChildren(criar('legend', '', t('mapa_titulo')), ...qis.map(([c, i]) => {
      const div = criar('div');
      const rotulo = criar('label', '', c.coluna);
      rotulo.htmlFor = `mapa-${i}`;
      div.append(rotulo, escolha(`mapa-${i}`, '', [['', t('mapa_nenhuma')], ...estado.lista.cabecalhos.map((h) => [h, h])],
        estado.mapa[c.coluna] || '', (v) => { estado.mapa[c.coluna] = v; atualizar(); }));
      return div;
    }));
  }

  function desenharNiveis() {
    el('niveis').replaceChildren(...estado.colunas.flatMap((c, i) => {
      if (c.papel !== 'qi') return [];
      const rotulo = criar('label', '', c.coluna);
      rotulo.htmlFor = `nivel-${i}`;
      return [rotulo, escolha(`nivel-${i}`, '', G.NIVEIS[c.tipo].map((n) => [n, t(n === 'removida' ? 'op_removida' : `op_${c.tipo}_${n}`)]),
        c.nivel, (v) => { c.nivel = v; avisar('sugestao', ''); desenharResultados(); })];
    }));
  }

  function desenharAtaque(resumo, id, valor, testadas, unidade, explica, extra) {
    const estadoAtaque = resumo.estados[id];
    const texto = criar('div', 'ataque-texto');
    const v = criar('p', 'veredito', t(estadoAtaque));
    v.dataset.estado = estadoAtaque;
    texto.append(criar('h2', '', t(`${id}_titulo`)), v);
    const testado = estadoAtaque !== 'nao_testado';
    if (testado) {
      const m = criar('p', 'medida');
      m.append(criar('span', 'valor', String(valor)), ` ${t(unidade)(testadas)}`);
      texto.append(m);
    }
    texto.append(criar('p', 'explica', explica), criar('p', 'extra', testado ? extra : ''));
    // Mexer numa correção refaz a secção: o que estava aberto continua aberto.
    texto.append(Painel.detalhesDe(t, resumo, id, Boolean(el(id).querySelector('details')?.open)));

    const prova = criar('div', 'prova');
    const regua = criar('div', testado ? 'regua' : 'regua sem-teste');
    regua.setAttribute('aria-hidden', 'true');
    // Um só registo apanhado tem de se ver, mesmo que seja menos de 1%.
    const cheios = testado ? Math.ceil((valor / testadas) * 100) : 0;
    for (let i = 0; i < 100; i++) regua.append(criar('i', i < cheios ? 'apanhado' : ''));
    prova.append(regua, criar('p', 'legenda', testado ? t('regua') : ''));
    el(id).replaceChildren(texto, prova);
  }

  // Porque é que um ataque que não conseguiu nada também não pode contar como resistência.
  function explicarDuvida(r, daLista) {
    if (r.sequencia) return t('duvida_sequencia');
    return daLista ? t('duvida_lista')(daLista) : t('duvida_falta')(r.porTestar);
  }

  const colunasCom = (quer) => estado.achados.filter((a) => tiposDe(a).some(quer)).map((a) => a.coluna);
  const noOriginal = () => estado.colunas.map((c) => ({ ...c, nivel: 'original' }));

  const resumir = (r, original = false) => window.LethePainel.resumir({
    colunas: original ? noOriginal() : estado.colunas, resultado: r, exposicao: estado.exposicao, mapa: estado.lista ? estado.mapa : {},
    texto: !original && el('tapar').checked ? [] : colunasCom(pessoal),
  });

  const comparar = (o, r, resumo) => window.LetheComparar.comparar({
    antes: o, depois: r, resumoAntes: resumir(o, true), resumoDepois: resumo, colunas: estado.colunas, registos: estado.ficheiro.linhas.length,
    minimo: estado.minimo, tirarUnicos: estado.tirarUnicos, tirarIlegiveis: estado.tirarIlegiveis,
    tapado: el('tapar').checked ? colunasCom(pessoal) : [], organizacoes: el('tapar-org').checked ? colunasCom((x) => !pessoal(x)) : [],
  });

  const utilidadeCompleta = (o, r, c) => CompararUi.linhasUtilidade(t, c, estado.colunas.filter((x) => x.papel === 'qi')
    .map((x) => [x.coluna, o.distintos[x.coluna], r.distintos[x.coluna], x.nivel === 'removida']));

  function paraPainel(r, resumo) {
    const corrigido = estado.minimo > 1 || estado.tirarUnicos || estado.tirarIlegiveis || estado.colunas.some((c) => c.papel === 'qi' && c.nivel !== 'original');
    return { resumo, corrigido, colunas: estado.colunas, registos: r.mantidos.length, pessoas: r.pessoas };
  }

  // Só muda com o ficheiro ou com o que é cada coluna, e pesa em ficheiros grandes.
  let avaliado = { linhas: null, chave: '', avisos: [] };
  function qualidade() {
    const { ficheiro, colunas } = estado;
    const chave = JSON.stringify(colunas.map((c) => [c.papel, c.tipo]));
    if (avaliado.linhas !== ficheiro.linhas || avaliado.chave !== chave) {
      const iguais = ficheiro.avisos.find((a) => a.codigo === 'iguais')?.n || 0;
      avaliado = { linhas: ficheiro.linhas, chave, avisos: window.LetheQualidade.avaliar(ficheiro.linhas, colunas, { iguais }) };
    }
    return avaliado.avisos;
  }

  function desenharResultados() {
    const visivel = estado.atacado && estado.ficheiro && estado.colunas.some((c) => c.papel === 'qi');
    el('resultados').hidden = !visivel;
    if (!visivel) return;
    const o = calcular(true);
    const r = calcular(false);
    const vazio = r.mantidos.length === 0;
    const resumo = resumir(r);
    Painel.desenharPainel(el('painel'), t, paraPainel(r, resumo));
    const diretos = estado.colunas.filter((c) => c.papel === 'direto').map((c) => c.coluna);
    avisar('diretos', diretos.length ? t('diretos')(diretos.length, enumerar(diretos)) : '');

    const qis = estado.colunas.filter((c) => c.papel === 'qi' && c.nivel !== 'removida').map((c) => c.coluna);
    const comPessoa = (chave) => t(estado.pessoa === null ? chave : `${chave}_pessoa`);
    const explicaIsolar = r.isolar.unicas ? t('isolar_mau')(enumerar(qis)) : r.isolarTodas.unicas ? t('isolar_todas_mau')
      : r.estadoIsolar === 'inconclusivo' ? explicarDuvida(r) : comPessoa('isolar_bom');
    const extraIsolar = [comPessoa('isolar_mais')(r.isolar.k, r.isolarTodas.unicas), r.porTestar && r.estadoIsolar === 'conseguido' ? t('fora')(r.porTestar) : ''].join(' ').trim();
    // Quando só o conjunto de todas as colunas isola, é esse o número que interessa mostrar.
    const unicas = r.isolar.unicas || r.isolarTodas.unicas;
    desenharAtaque(resumo, 'isolar', unicas, r.isolar.testadas, estado.pessoa === null ? 'unidade_unicos' : 'unidade_unicos_pessoa',
      r.estadoIsolar === 'nao_testado' ? t('nada_testado') : explicaIsolar, extraIsolar);

    const n = r.ligar.ligacoes.length;
    desenharAtaque(resumo, 'ligar', n, r.ligar.testadas, 'unidade_ligados',
      r.ligar.estado === 'nao_testado' ? t(vazio ? 'nada_testado' : 'ligar_falta')
        : n ? t('ligar_mau')(enumerar(qis.filter((c) => estado.mapa[c])))
          : r.ligar.estado === 'inconclusivo' ? explicarDuvida(r, r.ligar.excluidas ? 0 : r.ligar.excluidasB) : t('ligar_bom'), t('ligar_mais'));

    desenharAtaque(resumo, 'inferir', r.inferir.reveladas, r.inferir.testadas, 'unidade_expostos',
      r.inferir.estado === 'nao_testado' ? t(vazio ? 'nada_testado' : 'inferir_falta')
        : r.inferir.reveladas ? t(r.inferir.proximas ? 'inferir_proximo' : 'inferir_mau')(r.inferir.coluna)
          : r.inferir.estado === 'inconclusivo' ? explicarDuvida(r)
            : t(estado.colunas.some((c) => c.papel === 'sensivel' && c.tipo === 'numero') ? 'inferir_bom_numero' : 'inferir_bom'), '');

    tabelaComparacao(el('comparacao'), t('tabela_ataques'), ['', t('antes'), t('depois'), t('resultado')], linhasComparacao(o, r));
    tabelaComparacao(el('utilidade'), t('tabela_utilidade'), ['', t('antes'), t('depois')], linhasUtilidade(o, r));

    const c = comparar(o, r, resumo);
    CompararUi.desenhar(el('comparar'), t, c, utilidadeCompleta(o, r, c));

    el('c-unicos').checked = estado.tirarUnicos;
    el('c-ilegiveis').checked = estado.tirarIlegiveis;
    el('c-minimo').value = String(estado.minimo);
    const minimo = t('minimo_valor')(estado.minimo);
    el('v-minimo').textContent = minimo;
    el('c-minimo').setAttribute('aria-valuetext', minimo);
    el('chave-area').hidden = !paraPseudonimizar().length;
    avisar('anuncio', ATAQUES.map((id) => `${t(`${id}_titulo`)} ${t(resumo.estados[id])}.`).join(' '));
  }

  // Uma organização não é uma pessoa: avisa-se, mas só se tapa a pedido.
  const pessoal = (tipo) => tipo !== 'ORGANIZACAO';
  const tiposDe = (a) => Object.keys(a.contagens);

  function textoNoRelatorio() {
    const tipos = estado.achados.flatMap(tiposDe);
    return [
      tipos.length ? `${estado.achados.map(descreverAchado).join('; ')}.` : t('rel_texto_nada'),
      tipos.some(pessoal) ? t(el('tapar').checked ? 'rel_texto_tapado' : 'rel_texto_fica') : '',
      tipos.every(pessoal) ? '' : t(el('tapar-org').checked ? 'rel_org_tapada' : 'rel_org_fica'),
      t('rel_texto_limite'),
    ].filter(Boolean).join(' ');
  }

  // Guarda em estado.linhas o ficheiro como vai sair: com ou sem os dados tapados no texto.
  function procurarTexto() {
    if (!estado.ficheiro) return;
    estado.achados = window.LetheTextoLivre.procurar(estado.ficheiro.linhas, estado.colunas);
    const tipos = estado.achados.flatMap(tiposDe);
    const quer = (tipo) => el(pessoal(tipo) ? 'tapar' : 'tapar-org').checked;
    estado.linhas = tipos.some(quer) ? window.LetheTextoLivre.tapar(estado.ficheiro.linhas, estado.achados, quer) : estado.ficheiro.linhas;
    el('texto-livre').hidden = !tipos.length;
    el('tapar').closest('p').hidden = !tipos.some(pessoal);
    el('tapar-org-linha').hidden = tipos.every(pessoal);
    avisar('texto-achados', tipos.length ? t('texto_achados')(estado.achados.map(descreverAchado).join('; ')) : '');
  }

  function descreverAchado({ coluna, contagens }) {
    return `${coluna} (${enumerar(Object.entries(contagens).map(([tipo, n]) => t('achado')(tipo, n)))})`;
  }

  function desenharImportante() {
    const anterior = el('importante')?.value || '';
    const qis = estado.colunas.filter((c) => c.papel === 'qi').map((c) => c.coluna);
    el('importante-area').hidden = qis.length < 2;
    el('importante-campo').replaceChildren(escolha('importante', '', [['', t('importante_nenhuma')], ...qis.map((c) => [c, c])],
      qis.includes(anterior) ? anterior : '', () => avisar('sugestao', '')));
  }

  function desenharExposicao() {
    const qis = estado.colunas.filter((c) => c.papel === 'qi');
    el('exposicao').hidden = qis.length < 2;
    estado.exposicao = [];
    if (!qis.length) return;
    estado.exposicao = window.LetheSugerir.exposicao(estado.ficheiro.linhas, estado.colunas, estado.pessoa);
    if (qis.length < 2) return;
    tabelaComparacao(el('exposicao'), t('exposicao_titulo'), ['', t('exposicao_com'), t('exposicao_sem')],
      estado.exposicao.map((x) => [x.coluna, x.antes, x.sem]));
  }

  async function sugerir() {
    const botao = el('sugerir');
    const { ficheiro } = estado;
    const versao = JSON.stringify([estado.colunas, estado.mapa, estado.pessoa]);
    botao.disabled = true;
    avisar('sugestao', t('sugerir_procura'));
    await new Promise((r) => setTimeout(r, 30)); // deixa aparecer a mensagem
    let s;
    try {
      s = await window.LetheSugerir.sugerir(estado.linhas, { colunas: estado.colunas, auxiliar: auxiliar(), importante: el('importante')?.value, pessoa: estado.pessoa });
    } finally {
      botao.disabled = false;
    }
    // Se entretanto mudaram o ficheiro ou as colunas, esta resposta já não serve.
    if (ficheiro !== estado.ficheiro || versao !== JSON.stringify([estado.colunas, estado.mapa, estado.pessoa])) return avisar('sugestao', '');
    if (s.resultado !== 'nada') {
      estado.colunas.forEach((c) => { if (c.papel === 'qi') c.nivel = s.niveis[c.coluna]; });
      estado.minimo = s.minimo;
      estado.tirarUnicos = s.tirarUnicos;
      estado.tirarIlegiveis = s.tirarIlegiveis;
      atualizar();
    }
    const chave = { resiste: s.completa === false ? 'sugerir_resiste_tempo' : 'sugerir_resiste', ja_resiste: 'sugerir_ja', nada: s.completa ? 'sugerir_nada' : 'sugerir_nada_tempo' }[s.resultado];
    const texto = chave ? t(chave) : s.culpadas.length ? t('sugerir_parcial')(enumerar(s.culpadas)) : t('sugerir_parcial_juntas');
    avisar('sugestao', s.duvida ? `${texto} ${t('sugerir_duvida')}` : texto);
    return botao.focus({ preventScroll: true });
  }

  // Depois de mudar colunas ou lista. A tabela de colunas não se refaz, para não tirar o foco.
  function atualizar() {
    avisar('preparar-aviso', '');
    avisar('guardar-aviso', '');
    avisar('sugestao', '');
    desenharRevisao();
    if (estado.ficheiro) Painel.desenharQualidade(t, qualidade(), estado.colunas);
    procurarTexto();
    desenharMapa();
    desenharNiveis();
    desenharExposicao();
    desenharImportante();
    desenharResultados();
  }

  function desenhar() {
    document.documentElement.lang = t('lang');
    document.title = t('pagina_titulo');
    for (const e of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('[data-t]'))) e.textContent = t(e.dataset.t);
    // Quem está a ler em inglês continua em inglês ao mudar de página.
    for (const l of /** @type {NodeListOf<HTMLAnchorElement>} */ (document.querySelectorAll('a[href*=".html"]'))) l.search = estado.idioma === 'en' ? '?lang=en' : '';
    el('idioma').textContent = t('idioma');
    el('chave-mostrar').textContent = t(el('chave').type === 'password' ? 'chave_mostrar' : 'chave_ocultar');
    el('limites').replaceChildren(...t('limites').map((x) => criar('li', '', x)));
    avisar('estado-ficheiro', estado.mensagem ? estado.mensagem() : '');
    avisar('estado-lista', estado.mensagemLista ? estado.mensagemLista() : '');
    el('preparar').hidden = !estado.ficheiro;
    Ui.desenharFactos(el('detalhes'), t, estado.exemplo ? null : estado.ficheiro);
    Ui.desenharAvisos(el('avisos-ficheiro'), t, estado.exemplo || !estado.ficheiro ? [] : estado.ficheiro.avisos);
    Ui.desenharFolha(el('folha-area'), 'folha', t, estado.livro, (i) => abrirFicheiro(estado.origem, i));
    Ui.desenharFolha(el('folha-lista-area'), 'folha-lista', t, estado.livroLista, (i) => abrirLista(estado.origemLista, i));
    el('exemplo').hidden = estado.exemplo;
    el('lista').disabled = !el('legitimo').checked;
    desenharColunas();
    desenharPerfil();
    desenharPessoa();
    atualizar();
  }

  // ---------- guardar ----------

  const paraPseudonimizar = () => estado.colunas.filter((c) => c.papel === 'direto' && c.tratamento === 'pseudonimizar');
  const nomeBase = () => estado.ficheiro.nome.replace(/\.[^.]+$/, '');

  async function descarregar(nome, conteudo, tipo) {
    let ok;
    try { ok = await window.LetheDescarregar.texto(nome, conteudo, tipo); } catch (e) { ok = false; }
    avisar('guardar-aviso', ok ? t('guardado')(nome) : t('nao_guardado'));
  }

  async function guardarCsv() {
    const { mantidos, comuns } = calcular(false);
    if (!mantidos.length) return avisar('guardar-aviso', t('vazio_guardar'));
    const chave = el('chave').value;
    if (paraPseudonimizar().length && !chave) {
      avisar('guardar-aviso', t('chave_falta'));
      return el('chave').focus();
    }
    const pseudonimos = {};
    for (const c of paraPseudonimizar()) {
      const valores = estado.ficheiro.linhas.map((l) => l[c.coluna]);
      const r = await window.LetheCrypto.pseudonimizarColuna(window.LetheCrypto.paraBytes(chave), valores, c.detecao ? c.detecao.tipo : 'ID');
      pseudonimos[c.coluna] = r.valores;
    }
    const { headers, rows } = N.exportar(estado.linhas, estado.colunas, mantidos, pseudonimos, comuns);
    const seguro = Csv.neutralizarFormula;
    const linhas = rows.map((l) => Object.fromEntries(headers.map((h) => [seguro(h), seguro(l[h])])));
    return descarregar(`${nomeBase()}${t('sufixo_csv')}.csv`, Csv.paraCsv(headers.map(seguro), linhas, estado.ficheiro.delimitador), 'text/csv');
  }

  function tratamentoFinal(c) {
    if (c.papel === 'retirar' || (c.papel === 'direto' && c.tratamento === 'retirar') || c.nivel === 'removida') return t('rel_sai');
    if (c.papel === 'direto') return t('tratamento_pseudonimizar');
    if (c.papel === 'qi' && c.nivel !== 'original') return t(`op_${c.tipo}_${c.nivel}`);
    return t('rel_fica');
  }

  function dadosDoRelatorio() {
    const o = calcular(true);
    const r = calcular(false);
    const resumo = resumir(r);
    const c = comparar(o, r, resumo);
    const painel = paraPainel(r, resumo);
    const corrigido = c.transformacoes.length > 0;
    const agora = new Date();
    const dois = (n) => String(n).padStart(2, '0');
    const dia = [agora.getFullYear(), agora.getMonth() + 1, agora.getDate()].map(dois).join('');
    return {
      id: `LETHE-${dia}-${dois(agora.getHours())}${dois(agora.getMinutes())}-${estado.ficheiro.sha.slice(0, 8)}`,
      nome: estado.ficheiro.nome,
      sha: estado.ficheiro.sha,
      registos: estado.ficheiro.linhas.length,
      lista: estado.lista,
      data: new Intl.DateTimeFormat(t('lang'), { dateStyle: 'long', timeStyle: 'short' }).format(agora),
      factos: Ui.factos(t, estado.ficheiro),
      colunas: estado.colunas.map((x) => [x.coluna, Ui.nomePapel(t, x), Ui.origem(t, x), tratamentoFinal(x)]),
      resumo, comparacao: c, corrigido,
      versao: t(corrigido ? 'rel_corrigido' : 'p_original'),
      contas: Painel.factos(t, painel),
      utilidade: utilidadeCompleta(o, r, c),
      exposicao: estado.exposicao,
      qualidade: Painel.linhasQualidade(t, qualidade(), estado.colunas),
      fora: r.porTestar,
      pessoa: estado.pessoa === null ? t('rel_pessoa_registo') : t('rel_pessoa_coluna')(estado.pessoa || '-', o.pessoas),
      texto: textoNoRelatorio(),
      perfil: estado.perfil,
    };
  }

  const guardarRelatorio = () => descarregar(`${nomeBase()}${t('sufixo_relatorio')}.html`, window.LetheRelatorio.gerar(dadosDoRelatorio(), t), 'text/html');

  function guardarPdf() {
    avisar('guardar-aviso', '');
    window.LetheRelatorio.imprimir(dadosDoRelatorio(), t, `${nomeBase()}${t('sufixo_relatorio')}`);
  }

  // ---------- ações ----------

  // O tamanho vê-se antes de ler: um ficheiro enorme podia bloquear o browser só ao abrir.
  async function lerDoDisco(f, indice, onde) {
    if (f.size > Csv.LIMITES.bytes) return { erro: () => t('erro_grande_bytes') };
    if (f.size > 1e6) {
      avisar(onde, t('a_ler')(f.name));
      await new Promise((r) => { setTimeout(r, 30); }); // dá tempo de o aviso aparecer
    }
    return ler(f.name, await f.arrayBuffer(), indice);
  }

  async function abrirFicheiro(f, indice) {
    if (!f) return;
    const meu = ++pedido;
    const lido = await lerDoDisco(f, indice, 'estado-ficheiro');
    if (meu !== pedido) return;
    estado.origem = f;
    usarFicheiro(lido);
  }

  async function abrirLista(f, indice) {
    if (!f) return;
    const dono = estado.ficheiro;
    const lido = await lerDoDisco(f, indice, 'estado-lista');
    if (dono !== estado.ficheiro) return;
    estado.origemLista = f;
    usarLista(lido);
  }

  el('ficheiro').addEventListener('change', () => abrirFicheiro(el('ficheiro').files[0]));
  // Permite voltar a escolher o mesmo ficheiro depois de o corrigir.
  el('ficheiro').addEventListener('click', () => { el('ficheiro').value = ''; });
  el('lista').addEventListener('change', () => abrirLista(el('lista').files[0]));
  el('exemplo').addEventListener('click', usarExemplo);
  el('legitimo').addEventListener('change', () => {
    if (!el('legitimo').checked) limparLista();
    desenhar();
  });
  const zona = el('largar');
  zona.addEventListener('dragover', (e) => { e.preventDefault(); zona.classList.add('por-cima'); });
  zona.addEventListener('dragleave', () => zona.classList.remove('por-cima'));
  zona.addEventListener('drop', (e) => {
    e.preventDefault();
    zona.classList.remove('por-cima');
    abrirFicheiro(e.dataTransfer.files[0]);
  });
  el('atacar').addEventListener('click', () => {
    if (!estado.colunas.some((c) => c.papel === 'qi')) return avisar('preparar-aviso', t('aviso_sem_qi'));
    estado.atacado = true;
    atualizar();
    return el('resultados').scrollIntoView();
  });
  el('so-incertas').addEventListener('change', desenharRevisao);
  el('aceitar-todas').addEventListener('click', () => {
    for (const c of estado.colunas) if (Ui.porRever(c)) c.revista = 'confirmada';
    desenharColunas();
    desenharRevisao();
    el('por-rever').focus(); // o botão desaparece
  });
  el('propria-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const nome = el('propria-nome').value.trim();
    const repetida = estado.proprias.some((p) => p.nome.toLowerCase() === nome.toLowerCase());
    avisar('propria-aviso', !nome ? t('propria_falta') : repetida ? t('propria_repetida') : t('propria_junta')(nome));
    if (!nome || repetida) return el('propria-nome').focus();
    estado.proprias.push({ nome, papel: el('propria-papel').value });
    el('propria-nome').value = '';
    desenharColunas();
    return el('propria-nome').focus();
  });
  el('idioma').addEventListener('click', () => {
    estado.idioma = estado.idioma === 'pt' ? 'en' : 'pt';
    desenhar();
  });
  el('c-minimo').addEventListener('input', () => { el('v-minimo').textContent = t('minimo_valor')(Number(el('c-minimo').value)); });
  el('c-minimo').addEventListener('change', () => { estado.minimo = Number(el('c-minimo').value); avisar('sugestao', ''); desenharResultados(); });
  el('c-unicos').addEventListener('change', () => { estado.tirarUnicos = el('c-unicos').checked; avisar('sugestao', ''); desenharResultados(); });
  el('c-ilegiveis').addEventListener('change', () => { estado.tirarIlegiveis = el('c-ilegiveis').checked; avisar('sugestao', ''); desenharResultados(); });
  el('sugerir').addEventListener('click', sugerir);
  el('tapar').addEventListener('change', atualizar);
  el('tapar-org').addEventListener('change', atualizar);
  el('repor').addEventListener('click', () => {
    estado.minimo = 1;
    estado.tirarUnicos = false;
    estado.tirarIlegiveis = false;
    estado.colunas.forEach((c) => { c.nivel = 'original'; });
    atualizar();
  });
  el('chave-mostrar').addEventListener('click', () => {
    el('chave').type = el('chave').type === 'password' ? 'text' : 'password';
    el('chave-mostrar').textContent = t(el('chave').type === 'password' ? 'chave_mostrar' : 'chave_ocultar');
  });
  el('chave-gerar').addEventListener('click', () => { el('chave').value = window.LetheCrypto.gerarChaveAleatoria(); });
  el('chave-copiar').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(el('chave').value);
      avisar('guardar-aviso', t('chave_copiada'));
    } catch (e) {
      avisar('guardar-aviso', t('chave_nao_copiada'));
    }
  });
  el('guardar-csv').addEventListener('click', guardarCsv);
  el('guardar-relatorio').addEventListener('click', guardarRelatorio);
  el('guardar-pdf').addEventListener('click', guardarPdf);

  if (new URLSearchParams(location.search).get('lang') === 'en') estado.idioma = 'en';
  desenhar();
  // Numa ligação lenta, alguém pode ter escolhido um ficheiro antes de isto correr.
  if (el('ficheiro').files[0]) abrirFicheiro(el('ficheiro').files[0]);
  else usarExemplo();
})();
