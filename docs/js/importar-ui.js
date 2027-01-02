/* LETHE — as peças das etapas de importação: dados do ficheiro, folha do Excel,
   resumo e tabela das colunas, classificações próprias. Recebem os dados e a função de
   textos; quem decide o que muda é lethe-ui.js. Só mostram títulos e contagens. */
(function (global) {
  'use strict';

  const { criar, escolha } = global.LetheDom;
  const G = global.LetheGeneralizar;
  const PAPEIS = ['direto', 'qi', 'sensivel', 'outro', 'retirar'];

  const porRever = (c) => c.confianca === 'baixa' && !c.revista;
  const percentagem = (t, v) => new Intl.NumberFormat(t('lang'), { style: 'percent', maximumFractionDigits: 0, roundingMode: 'floor' }).format(v);

  function tamanho(t, bytes) {
    const [valor, unidade] = bytes < 1000 ? [bytes, 'bytes'] : bytes < 1e6 ? [bytes / 1000, 'KB'] : [bytes / 1e6, 'MB'];
    return `${new Intl.NumberFormat(t('lang'), { maximumFractionDigits: 1 }).format(valor)} ${unidade}`;
  }

  // [rótulo, valor] do que se sabe do ficheiro. Serve ao ecrã e ao relatório.
  function factos(t, f) {
    const formato = f.encoding
      ? [[t('f_codificacao'), t(`enc_${f.encoding.replace(/-/g, '_')}`)], [t('f_separador'), t({ ';': 'sep_pv', ',': 'sep_v', '\t': 'sep_tab' }[f.delimitador])]]
      : [[t('f_formato'), t('f_excel')]];
    return [[t('f_tamanho'), tamanho(t, f.bytes)], ...formato];
  }

  function desenharFactos(dl, t, f) {
    dl.hidden = !f;
    dl.replaceChildren(...(f ? factos(t, f) : []).map(([rotulo, valor]) => {
      const div = criar('div');
      div.append(criar('dt', '', rotulo), criar('dd', '', valor));
      return div;
    }));
  }

  function desenharAvisos(caixa, t, avisos) {
    caixa.hidden = !avisos.length;
    caixa.replaceChildren(...(avisos.length ? [criar('h3', '', t('avisos_titulo'))] : []));
    const ul = criar('ul');
    for (const a of avisos) ul.append(criar('li', '', t(`aviso_${a.codigo}`)(a.colunas ? a.colunas.join(', ') : a.n)));
    if (avisos.length) caixa.append(ul);
  }

  // Com uma só folha não há nada a escolher.
  function desenharFolha(caixa, id, t, livro, aoMudar) {
    const comFoco = document.activeElement?.id === id;
    caixa.hidden = !livro || livro.folhas.length < 2;
    if (caixa.hidden) return caixa.replaceChildren();
    const rotulo = criar('label', '', t('folha'));
    rotulo.htmlFor = id;
    const campo = escolha(id, '', livro.folhas.map((f, i) => [String(i), f.oculta ? t('folha_oculta')(f.nome) : f.nome]), String(livro.indice), (v) => aoMudar(Number(v)));
    caixa.replaceChildren(rotulo, campo);
    if (comFoco) campo.focus();
    return undefined;
  }

  function desenharEtapas(ol, t, estados, atual) {
    ol.replaceChildren(...estados.map(([chave, destino, nota], i) => {
      const li = criar('li');
      if (i === atual) li.setAttribute('aria-current', 'step');
      const a = criar('a', '', t(chave));
      a.href = destino;
      li.append(a, criar('span', 'nota', nota));
      return li;
    }));
  }

  function desenharResumo(dl, t, colunas) {
    const potenciais = colunas.filter((c) => c.potencial && c.papel === 'outro').length;
    const contas = PAPEIS.map((p) => [t(`papel_${p}`), colunas.filter((c) => c.papel === p).length, '']);
    dl.replaceChildren(...contas.filter(([, n], i) => n || i < 3).map(([rotulo, n], i) => {
      const div = criar('div');
      const dd = criar('dd', '', String(n));
      if (PAPEIS[i] === 'outro' && potenciais) dd.append(criar('small', '', ` ${t('potenciais')(potenciais)}`));
      div.append(criar('dt', '', rotulo), dd);
      return div;
    }));
  }

  const nomePapel = (t, c) => (c.propria ? t('propria_opcao')(c.propria, t(`papel_${c.papel}`)) : t(`papel_${c.papel}`));

  const motivo = (t, m) => {
    const texto = t(`motivo_${m.codigo}`);
    return typeof texto === 'function' ? texto(m.parte === undefined ? '' : percentagem(t, m.parte), m.tipo) : texto;
  };
  const explicar = (t, c) => c.motivos.map((m) => motivo(t, m)).join(' ');

  // De onde vem a classificação, para quem lê o relatório.
  function origem(t, c) {
    if (c.revista === 'mudada') return t('rel_mudada');
    const confianca = t(`confianca_${c.confianca}`).toLowerCase();
    const quem = c.revista ? t('rel_confirmada') : t(porRever(c) ? 'rel_por_rever' : 'rel_sugerida');
    return `${quem}, ${confianca}. ${explicar(t, c)}`;
  }

  /* acoes: mudarPapel(i, papel, propria), mudar(i, campo, valor), confirmar(i). */
  function desenharColunas(tabela, t, colunas, proprias, acoes) {
    const rotulo = (chave, c) => t('rotulo_de')(t(chave), c.coluna);

    function tratamento(td, c, i) {
      const opcoes = {
        direto: () => escolha(`tratamento-${i}`, rotulo('c_tratar', c), ['retirar', 'pseudonimizar'].map((x) => [x, t(`tratamento_${x}`)]), c.tratamento, (v) => acoes.mudar(i, { tratamento: v })),
        qi: () => escolha(`tipo-${i}`, rotulo('c_tratar', c), Object.keys(G.NIVEIS).map((x) => [x, t(`tipo_${x}`)]), c.tipo, (v) => acoes.mudar(i, { tipo: v, nivel: 'original' })),
        // Uma quantidade testa-se também por valores próximos; um código, não.
        sensivel: () => escolha(`tipo-${i}`, rotulo('c_tratar', c), ['categoria', 'numero'].map((x) => [x, t(`tipo_sens_${x}`)]), c.tipo === 'numero' ? 'numero' : 'categoria', (v) => acoes.mudar(i, { tipo: v })),
      }[c.papel];
      td.replaceChildren(...(opcoes ? [opcoes()] : []));
    }

    function porque(td, c, i) {
      td.className = porRever(c) ? 'porque por-rever' : 'porque';
      const selo = criar('span', 'confianca', t(c.revista ? `revista_${c.revista}` : `confianca_${c.confianca}`));
      const partes = [selo];
      if (c.revista !== 'mudada') partes.push(criar('span', '', explicar(t, c)));
      if (porRever(c)) {
        const b = criar('button', 'secundario', t('confirmar'));
        b.type = 'button';
        b.id = `confirmar-${i}`;
        b.setAttribute('aria-label', rotulo('confirmar', c));
        b.addEventListener('click', () => {
          acoes.confirmar(i);
          porque(td, c, i);
          document.getElementById(`papel-${i}`).focus(); // o botão desaparece
        });
        partes.push(b);
      }
      td.replaceChildren(...partes);
    }

    const cab = criar('tr');
    for (const chave of ['c_coluna', 'c_papel', 'c_tratar', 'c_porque']) {
      const th = criar('th', '', t(chave));
      th.scope = 'col';
      cab.append(th);
    }
    const thead = criar('thead');
    thead.append(cab);
    const tbody = criar('tbody');
    colunas.forEach((c, i) => {
      const tr = criar('tr');
      tr.dataset.confianca = c.confianca;
      const th = criar('th', '', c.coluna || '-');
      th.scope = 'row';
      const [tdPapel, tdTratar, tdPorque] = [criar('td'), criar('td'), criar('td')];
      const daPropria = proprias.findIndex((p) => p.nome === c.propria);
      const papel = escolha(`papel-${i}`, rotulo('c_papel', c),
        [...PAPEIS.map((p) => [p, t(`papel_${p}`)]), ...proprias.map((p, n) => [`propria-${n}`, t('propria_opcao')(p.nome, t(`papel_${p.papel}`))])],
        daPropria < 0 ? c.papel : `propria-${daPropria}`, (v) => {
          const propria = v.startsWith('propria-') ? proprias[Number(v.slice(8))] : null;
          acoes.mudarPapel(i, propria ? propria.papel : v, propria ? propria.nome : null);
          tratamento(tdTratar, c, i);
          porque(tdPorque, c, i);
        });
      papel.className = 'papel';
      tdPapel.append(papel);
      tratamento(tdTratar, c, i);
      porque(tdPorque, c, i);
      tr.append(th, tdPapel, tdTratar, tdPorque);
      tbody.append(tr);
    });
    tabela.replaceChildren(thead, tbody);
  }

  // Dicas da área escolhida. Os títulos das colunas são os únicos dados do ficheiro que aqui entram.
  function desenharPerfil(caixa, t, perfil, lembretes) {
    caixa.hidden = !perfil;
    if (!perfil) return caixa.replaceChildren();
    const lista = (itens) => {
      const ul = criar('ul');
      ul.append(...itens.map((x) => {
        const li = criar('li');
        li.append(x);
        return li;
      }));
      return ul;
    };
    const partes = [];
    if (lembretes.length) {
      partes.push(criar('h3', '', t('perfil_rever')), lista(lembretes.map((l) => {
        const a = criar('a', '', t(`perfil_lembrete_${l.papel}`)(l.coluna));
        a.href = `#papel-${l.indice}`;
        return a;
      })));
    }
    for (const parte of ['identifica', 'sensivel', 'listas']) {
      const div = criar('div');
      div.append(criar('h3', '', t(`perfil_${parte}`)), lista(t(`perfil_${perfil}_${parte}`)));
      partes.push(div);
    }
    caixa.replaceChildren(...partes, criar('p', 'nota', t('perfil_nota')));
    return undefined;
  }

  function desenharProprias(ul, t, proprias, aoRetirar) {
    ul.replaceChildren(...proprias.map((p, i) => {
      const li = criar('li', '', t('propria_opcao')(p.nome, t(`papel_${p.papel}`)));
      const b = criar('button', 'discreto', t('propria_retirar'));
      b.type = 'button';
      b.setAttribute('aria-label', t('rotulo_de')(t('propria_retirar'), p.nome));
      b.addEventListener('click', () => aoRetirar(i));
      li.append(b);
      return li;
    }));
  }

  global.LetheImportarUi = {
    porRever, percentagem, factos, nomePapel, origem,
    desenharFactos, desenharAvisos, desenharFolha, desenharEtapas, desenharResumo, desenharColunas, desenharPerfil, desenharProprias,
  };
})(window);
