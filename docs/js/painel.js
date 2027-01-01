/* LETHE — resumo dos ataques, vulnerabilidades encontradas e o que fazer a seguir.
   Funções puras, sem DOM. Só lê o que LetheAnalise mediu: não volta a atacar, não estima
   e não dá nenhuma nota global, porque nenhuma teria uma definição defensável.

   Vulnerabilidade é cada forma medida de expor alguém no ficheiro testado. */
(function (global) {
  'use strict';

  const { CONSEGUIDO, RESISTIU, NAO_TESTADO, INCONCLUSIVO } = global.LetheAtaques;
  const ATAQUES = ['isolar', 'ligar', 'inferir'];

  function vulnerabilidadesDe(r, texto) {
    const v = [];
    const { isolar, isolarTodas, ligar } = r;
    if (isolar.unicas) v.push({ ataque: 'isolar', codigo: 'unicos', n: isolar.unicas, total: isolar.testadas });
    if (isolarTodas.unicas > isolar.unicas) v.push({ ataque: 'isolar', codigo: 'unicos_todas', n: isolarTodas.unicas, total: isolarTodas.testadas });
    if (ligar.ligacoes.length) v.push({ ataque: 'ligar', codigo: 'ligados', n: ligar.ligacoes.length, total: ligar.testadas });
    for (const i of r.inferencias) {
      if (i.reveladas) v.push({ ataque: 'inferir', codigo: 'revelados', n: i.reveladas, total: i.testadas, coluna: i.coluna });
    }
    if (texto.length) v.push({ ataque: 'texto', codigo: 'texto', colunas: texto });
    return v;
  }

  // O que impede um ataque sem casos de contar como resistência.
  function porEsclarecer(r, daLista) {
    const a = [];
    if (r.sequencia) a.push({ codigo: 'retirar_pseudonimos' });
    if (r.porTestar) a.push({ codigo: 'tirar_ilegiveis', n: r.porTestar });
    if (daLista) a.push({ codigo: 'limpar_lista', n: daLista });
    return a;
  }

  function acoesIsolar(r, colunas, exposicao) {
    const qis = colunas.filter((c) => c.papel === 'qi' && c.nivel !== 'removida');
    if (r.estadoIsolar === NAO_TESTADO) return [{ codigo: r.mantidos.length ? 'ver_qualidade' : 'baixar_minimo' }];
    if (r.estadoIsolar === INCONCLUSIVO) return porEsclarecer(r, 0);
    if (r.estadoIsolar === RESISTIU) return [{ codigo: 'repetir' }];
    const resto = r.porTestar ? [{ codigo: 'tirar_ilegiveis', n: r.porTestar }] : [];
    if (!r.isolar.unicas) {
      const outras = colunas.filter((c) => c.papel === 'outro' || c.papel === 'sensivel').map((c) => c.coluna);
      return [{ codigo: 'retirar_outras', colunas: outras }, ...resto];
    }
    // `exposicao` mede o original, por isso só aconselha colunas que ainda lá estejam.
    const pior = exposicao.filter((x) => x.sem < x.antes && qis.some((c) => c.coluna === x.coluna && c.nivel === 'original'))
      .sort((x, y) => x.sem - y.sem)[0];
    const jaReduziu = colunas.some((c) => c.papel === 'qi' && c.nivel !== 'original');
    const acao = pior && !jaReduziu ? { codigo: 'reduzir', ...pior } : { codigo: 'reduzir_mais', colunas: qis.map((c) => c.coluna) };
    return [acao, ...resto];
  }

  function acoesLigar(r, colunas, mapa) {
    const { estado } = r.ligar;
    const comuns = colunas.filter((c) => c.papel === 'qi' && c.nivel !== 'removida' && mapa[c.coluna]).map((c) => c.coluna);
    if (estado === NAO_TESTADO) {
      if (!r.mantidos.length) return [{ codigo: 'baixar_minimo' }];
      return [comuns.length ? { codigo: 'ver_listas' } : { codigo: 'juntar_lista' }];
    }
    if (estado === CONSEGUIDO) return [{ codigo: 'reduzir_comuns', colunas: comuns }];
    return estado === INCONCLUSIVO ? porEsclarecer(r, r.ligar.excluidasB) : [{ codigo: 'outra_lista' }];
  }

  function acoesInferir(r, colunas) {
    const { estado } = r.inferir;
    if (estado === NAO_TESTADO) {
      if (!colunas.some((c) => c.papel === 'sensivel')) return [{ codigo: 'marcar_sensivel' }];
      return [{ codigo: r.mantidos.length ? 'ver_qualidade' : 'baixar_minimo' }];
    }
    if (estado === INCONCLUSIVO) return porEsclarecer(r, 0);
    if (estado === RESISTIU) return [{ codigo: 'repetir' }];
    return [
      { codigo: 'juntar_grupos', colunas: colunas.filter((c) => c.papel === 'qi' && c.nivel !== 'removida').map((c) => c.coluna) },
      { codigo: 'retirar_sensivel', colunas: r.inferencias.filter((i) => i.reveladas).map((i) => i.coluna) },
    ];
  }

  /* resultado: o que LetheAnalise.analisar devolveu; exposicao: de LetheSugerir.exposicao;
     mapa: colunas em comum com a outra lista; texto: colunas onde ficam dados pessoais no texto. */
  function resumir({ colunas, resultado: r, exposicao = [], mapa = {}, texto = [] }) {
    const estados = { isolar: r.estadoIsolar, ligar: r.ligar.estado, inferir: r.inferir.estado };
    const contagem = { [CONSEGUIDO]: 0, [RESISTIU]: 0, [INCONCLUSIVO]: 0, [NAO_TESTADO]: 0 };
    for (const a of ATAQUES) contagem[estados[a]]++;
    const vulnerabilidades = vulnerabilidadesDe(r, texto);
    const geral = !r.mantidos.length ? 'vazio'
      : vulnerabilidades.length ? 'exposto'
        : contagem[RESISTIU] === ATAQUES.length ? 'resistiu' : 'por_concluir';
    const de = (ataque, lista) => lista.map((x) => ({ ataque, ...x }));
    return {
      estados, contagem, geral, vulnerabilidades,
      medidas: {
        isolar: [r.isolar.unicas || r.isolarTodas.unicas, r.isolar.testadas],
        ligar: [r.ligar.ligacoes.length, r.ligar.testadas],
        inferir: [r.inferir.reveladas, r.inferir.testadas],
      },
      acoes: [
        ...de('isolar', acoesIsolar(r, colunas, exposicao)), ...de('ligar', acoesLigar(r, colunas, mapa)),
        ...de('inferir', acoesInferir(r, colunas)), ...(texto.length ? [{ ataque: 'texto', codigo: 'tapar', colunas: texto }] : []),
      ],
    };
  }

  global.LethePainel = { resumir, ATAQUES };
})(typeof window !== 'undefined' ? window : globalThis);
