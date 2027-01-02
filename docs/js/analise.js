/* LETHE — análise de um ficheiro qualquer: o que os três ataques conseguem e como fica
   o ficheiro corrigido. O papel de cada coluna vem de LetheClassificar e de quem testa.
   Funções puras, sem DOM.

   Papéis: direto (identifica sozinho), qi (ajuda a identificar), sensivel,
   outro (fica no ficheiro) e retirar (sai do ficheiro). */
(function (global) {
  'use strict';

  const G = global.LetheGeneralizar;
  const A = global.LetheAtaques;
  const VAZIO = '(vazio)';

  // Onde há horas de um lado e só o dia do outro, compara-se também só pelo dia.
  function ligarComDatas(a, b, comuns, config, quem) {
    const pares = comuns.map((c) => ({ a: c, b: c }));
    const exato = A.ligar(a, b, pares, quem);
    const comHora = comuns.filter((c) => config[c].tipo === 'data' && config[c].nivel === 'original'
      && [a, b].some((ls) => ls.some((l) => String(l[c] ?? '').length > 10)));
    if (!comHora.length) return exato;
    const soDia = (ls) => ls.map((l) => ({ ...l, ...Object.fromEntries(comHora.map((c) => [c, l[c] && l[c].slice(0, 10)])) }));
    const porDia = A.ligar(soDia(a), soDia(b), pares, (_l, i) => quem(a[i], i));
    return porDia.ligacoes.length > exato.ligacoes.length ? porDia : exato;
  }

  /* pessoa: coluna que diz de quem é cada registo, ou nada se cada registo for uma pessoa.
     tirarIlegiveis: retira os registos que não se conseguem testar.
     Nada passa por "resistiu" enquanto houver no ficheiro registos por testar. */
  function analisar(linhas, { colunas, minimo, tirarUnicos = false, tirarIlegiveis = false, auxiliar = null, pessoa = null }) {
    const qis = colunas.filter((c) => c.papel === 'qi');
    const nomesQi = qis.map((c) => c.coluna);
    const sensiveis = colunas.filter((c) => c.papel === 'sensivel');
    const outras = colunas.filter((c) => c.papel === 'sensivel' || c.papel === 'outro').map((c) => c.coluna);
    // Registos sem identificador contam como uma só pessoa: assim nunca fingem ser várias.
    const pessoas = pessoa === null ? null : linhas.map((l) => G.normalizarTexto(l[pessoa]) || VAZIO);
    // O que é raro decide-se no ficheiro inteiro, e vale igual para a outra lista.
    const comuns = Object.fromEntries(qis.filter((c) => c.nivel === 'raros')
      .map((c) => [c.coluna, G.valoresComuns(linhas, c.coluna, pessoas ? (_l, i) => pessoas[i] : undefined)]));
    const config = Object.fromEntries(qis.map((c) => [c.coluna, { tipo: c.tipo, nivel: c.nivel, comuns: comuns[c.coluna] }]));

    // As linhas de trabalho guardam a posição original num índice à parte, para um
    // cabeçalho do ficheiro nunca chocar com um campo nosso.
    const completo = G.generalizarLinhas(linhas, config);
    completo.forEach((l) => sensiveis.forEach((c) => { l[c.coluna] = G.normalizarTexto(l[c.coluna]); }));
    const posicao = new Map(completo.map((l, i) => [l, i]));
    const semQi = qis.length === 0;
    const comTudo = new Map(completo.map((l) => {
      const nova = { ...l };
      for (const c of outras) nova[c] = G.normalizarTexto(l[c]) || VAZIO;
      return [l, nova];
    }));
    const quem = pessoas ? (l) => pessoas[posicao.get(l)] : undefined;
    const isolarComTudo = (ls) => A.isolar(ls.map((l) => comTudo.get(l)), [...nomesQi, ...outras], quem && ((_l, i) => quem(ls[i])));
    const ilegivel = (l) => nomesQi.some((c) => l[c] === null);

    let a = tirarIlegiveis ? completo.filter((l) => !ilegivel(l)) : completo;
    // Tirar um registo único encolhe o grupo dele, que pode passar a ser pequeno ou a ter
    // um único. Por isso repete-se até nada mudar.
    for (let antes = -1; !semQi && a.length !== antes;) {
      antes = a.length;
      if (minimo > 1) a = G.suprimirPequenos(a, nomesQi, minimo, quem).linhas;
      if (tirarUnicos) {
        const unicos = new Set([...isolarComTudo(a).indicesUnicos, ...A.isolar(a, nomesQi, quem).indicesUnicos]);
        a = a.filter((_, i) => !unicos.has(i));
      }
    }
    const porTestar = a.filter(ilegivel).length;
    // O mesmo pseudónimo em vários registos junta-os: a sequência pode identificar alguém
    // mesmo que nenhum registo o faça sozinho, e isso o LETHE não testa.
    const sequencia = colunas.some((c) => {
      if (c.papel !== 'direto' || c.tratamento !== 'pseudonimizar') return false;
      const valores = a.map((l) => G.normalizarTexto(l[c.coluna])).filter(Boolean);
      return new Set(valores).size < valores.length;
    });
    const comDuvida = (r, falta = porTestar) => (
      r.estado === A.RESISTIU && (falta > 0 || sequencia) ? { ...r, estado: A.INCONCLUSIVO } : r);

    const isolar = comDuvida(semQi ? A.isolar([], []) : A.isolar(a, nomesQi, quem));
    const isolarTodas = comDuvida(semQi ? A.isolar([], []) : isolarComTudo(a));

    let ligar = A.ligar(a, null, []);
    if (auxiliar) {
      const comuns = nomesQi.filter((c) => auxiliar.mapa[c]);
      const b = auxiliar.linhas.map((l) => Object.fromEntries(comuns.map((c) => [c, l[auxiliar.mapa[c]]])));
      const configB = Object.fromEntries(comuns.map((c) => [c, config[c]]));
      ligar = ligarComDatas(a, G.generalizarLinhas(b, configB), comuns, config, quem || ((_l, i) => i));
      ligar = comDuvida(ligar, ligar.excluidas + ligar.excluidasB);
    }

    // `inferir` é a coluna sensível com mais registos expostos; `inferencias` tem todas.
    const inferencias = [];
    let inferir = { ...A.inferir([], [], null), coluna: null };
    if (!semQi) {
      for (const { coluna, tipo } of sensiveis) {
        const numero = tipo === 'numero' ? G.lerNumero : null;
        const r = { ...comDuvida(A.inferir(a, nomesQi, coluna, A.LIMIAR, completo, { numero, quem })), coluna };
        inferencias.push(r);
        if (inferir.coluna === null || r.reveladas > inferir.reveladas) inferir = r;
      }
    }
    return {
      mantidos: a.map((l) => posicao.get(l)),
      isolar, isolarTodas, ligar, inferir, inferencias, porTestar, sequencia, comuns,
      pessoas: pessoas ? new Set(a.map((l) => quem(l))).size : null,
      estadoIsolar: isolarTodas.estado === A.CONSEGUIDO ? A.CONSEGUIDO : isolar.estado,
      distintos: Object.fromEntries(nomesQi.map((c) => [c, new Set(a.map((l) => l[c])).size])),
    };
  }

  // `comuns` vem de analisar: diz que valores ficam quando se juntam os raros.
  function exportar(linhas, colunas, mantidos, pseudonimos, comuns = {}) {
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
      const novo = G.generalizarValor(bruto, c.tipo, c.nivel, comuns[c.coluna]) ?? '';
      if (c.nivel !== 'raros' || !novo) return novo;
      return comuns[c.coluna].has(novo) ? bruto : G.OUTROS;
    };
    return {
      headers: ficam.map((c) => c.coluna),
      rows: mantidos.map((i) => Object.fromEntries(ficam.map((c) => [c.coluna, valor(c, i)]))),
    };
  }

  global.LetheAnalise = { analisar, exportar };
})(typeof window !== 'undefined' ? window : globalThis);
