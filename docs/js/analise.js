/* LETHE — análise de um ficheiro qualquer: que papel tem cada coluna, o que os três
   ataques conseguem e como fica o ficheiro corrigido. Funções puras, sem DOM.

   Papéis: direto (identifica sozinho), qi (ajuda a identificar), sensivel,
   outro (fica no ficheiro) e retirar (sai do ficheiro). */
(function (global) {
  'use strict';

  const G = global.LetheGeneralizar;
  const A = global.LetheAtaques;
  const VAZIO = '(vazio)';

  const PISTAS = {
    direto: ['nome', 'name', 'apelido', 'surname', 'morada', 'address', 'utente', 'niss', 'passaporte', 'passport', 'matricula', 'id', 'cc'],
    sensivel: ['diagn', 'doenca', 'disease', 'saude', 'health', 'medic', 'salario', 'salary', 'vencimento', 'relig', 'sindic', 'union', 'politic', 'etnia', 'ethnic', 'orientacao'],
    qi: ['nasc', 'birth', 'idade', 'age', 'sexo', 'sex', 'genero', 'gender', 'postal', 'zip', 'postcode', 'concelho', 'distrito', 'freguesia', 'localidade', 'cidade', 'city', 'profissao', 'job', 'nacionalidade', 'nationality', 'civil'],
  };
  // Pistas curtas só contam como palavra inteira: "id" não pode apanhar "idade".
  const INTEIRAS = new Set(['id', 'cc', 'age', 'sex', 'job', 'zip', 'name']);

  function temPista(coluna, papel) {
    const palavras = G.normalizarTexto(coluna).split(/[^a-z]+/);
    return PISTAS[papel].some((p) => palavras.some((w) => (INTEIRAS.has(p) ? w === p : w.startsWith(p))));
  }

  function tipoDe(coluna, linhas) {
    const valores = linhas.map((l) => l[coluna]).filter((v) => String(v ?? '').trim() !== '').slice(0, 500);
    const quase = (teste) => valores.length > 0 && valores.filter(teste).length / valores.length >= 0.8;
    if (quase((v) => G.lerData(v))) return 'data';
    if (quase((v) => /^\s*\d{4}-\d{3}\s*$/.test(v))) return 'postal';
    if (/postal|postcode|zip/.test(G.normalizarTexto(coluna)) && quase((v) => G.generalizarValor(v, 'postal', '4'))) return 'postal';
    if (quase((v) => G.generalizarValor(v, 'numero', 'original') !== null)) return 'numero';
    return 'categoria';
  }

  function classificar(cabecalhos, linhas) {
    const detecoes = global.LetheValidators.sugerirColunas(cabecalhos, linhas);
    return cabecalhos.map((coluna) => {
      const tipo = tipoDe(coluna, linhas);
      const detecao = detecoes[coluna];
      let papel = 'outro';
      if (detecao || temPista(coluna, 'direto')) papel = 'direto';
      else if (temPista(coluna, 'sensivel')) papel = 'sensivel';
      else if (temPista(coluna, 'qi') || tipo === 'data' || tipo === 'postal') papel = 'qi';
      return { coluna, detecao, papel, tipo, nivel: 'original', tratamento: 'retirar' };
    });
  }

  function analisar(linhas, { colunas, minimo, tirarUnicos, auxiliar }) {
    const qis = colunas.filter((c) => c.papel === 'qi');
    const nomesQi = qis.map((c) => c.coluna);
    const sensiveis = colunas.filter((c) => c.papel === 'sensivel').map((c) => c.coluna);
    const outras = colunas.filter((c) => c.papel === 'sensivel' || c.papel === 'outro').map((c) => c.coluna);
    const config = Object.fromEntries(qis.map((c) => [c.coluna, { tipo: c.tipo, nivel: c.nivel }]));

    // As linhas de trabalho guardam a posição original num índice à parte, para um
    // cabeçalho do ficheiro nunca chocar com um campo nosso.
    const completo = G.generalizarLinhas(linhas, config);
    completo.forEach((l) => sensiveis.forEach((c) => { l[c] = G.normalizarTexto(l[c]); }));
    const posicao = new Map(completo.map((l, i) => [l, i]));
    const semQi = qis.length === 0;
    const comTudo = new Map(completo.map((l) => {
      const nova = { ...l };
      for (const c of outras) nova[c] = G.normalizarTexto(l[c]) || VAZIO;
      return [l, nova];
    }));
    const isolarComTudo = (ls) => A.isolar(ls.map((l) => comTudo.get(l)), [...nomesQi, ...outras]);

    let a = completo;
    // Tirar um registo único encolhe o grupo dele, que pode passar a ser pequeno ou a ter
    // um único. Por isso repete-se até nada mudar.
    for (let antes = -1; !semQi && a.length !== antes;) {
      antes = a.length;
      if (minimo > 1) a = G.suprimirPequenos(a, nomesQi, minimo).linhas;
      if (tirarUnicos) {
        const unicos = new Set([...isolarComTudo(a).indicesUnicos, ...A.isolar(a, nomesQi).indicesUnicos]);
        a = a.filter((_, i) => !unicos.has(i));
      }
    }
    const isolar = semQi ? A.isolar([], []) : A.isolar(a, nomesQi);
    const isolarTodas = semQi ? A.isolar([], []) : isolarComTudo(a);

    let ligar = A.ligar(a, null, []);
    if (auxiliar) {
      const comuns = nomesQi.filter((c) => auxiliar.mapa[c]);
      const b = auxiliar.linhas.map((l) => Object.fromEntries(comuns.map((c) => [c, l[auxiliar.mapa[c]]])));
      const configB = Object.fromEntries(comuns.map((c) => [c, config[c]]));
      ligar = A.ligar(a, G.generalizarLinhas(b, configB), comuns.map((c) => ({ a: c, b: c })));
    }

    let inferir = { ...A.inferir([], [], null), coluna: null };
    if (!semQi) {
      for (const coluna of sensiveis) {
        const r = { ...A.inferir(a, nomesQi, coluna, 0.9, completo), coluna };
        if (inferir.coluna === null || r.reveladas > inferir.reveladas) inferir = r;
      }
    }
    return {
      mantidos: a.map((l) => posicao.get(l)),
      isolar, isolarTodas, ligar, inferir,
      estadoIsolar: isolarTodas.estado === 'conseguido' ? 'conseguido' : isolar.estado,
      distintos: Object.fromEntries(nomesQi.map((c) => [c, new Set(a.map((l) => l[c])).size])),
    };
  }

  function exportar(linhas, colunas, mantidos, pseudonimos) {
    const ficam = colunas.filter((c) => !(
      c.papel === 'retirar' || (c.papel === 'direto' && c.tratamento === 'retirar') || (c.papel === 'qi' && c.nivel === 'removida')
    ));
    for (const c of ficam) {
      if (c.papel === 'direto' && !pseudonimos[c.coluna]) throw new Error(`Falta tratar a coluna ${c.coluna}.`);
    }
    const valor = (c, i) => {
      if (c.papel === 'direto') return pseudonimos[c.coluna][i];
      const bruto = linhas[i][c.coluna];
      if (c.papel !== 'qi' || c.nivel === 'original') return bruto;
      return G.generalizarValor(bruto, c.tipo, c.nivel) ?? '';
    };
    return {
      headers: ficam.map((c) => c.coluna),
      rows: mantidos.map((i) => Object.fromEntries(ficam.map((c) => [c.coluna, valor(c, i)]))),
    };
  }

  global.LetheAnalise = { classificar, analisar, exportar };
})(typeof window !== 'undefined' ? window : globalThis);
