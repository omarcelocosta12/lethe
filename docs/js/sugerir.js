/* LETHE — procura a correção que resiste aos três ataques com a menor perda de detalhe,
   e mede quanto cada coluna expõe as pessoas. Sem DOM.

   A procura percorre as combinações de níveis da mais leve para a mais pesada. Uma
   contagem rápida afasta as que ainda deixam pessoas únicas; as restantes são
   confirmadas por LetheAnalise, a mesma que dá os resultados no ecrã. */
(function (global) {
  'use strict';

  const G = global.LetheGeneralizar;
  const A = global.LetheAtaques;
  const N = global.LetheAnalise;
  const MINIMO = 5;
  const RETIRAR_MAXIMO = 0.1;
  const LIMITE_MS = 4000;
  const MAXIMO_COMBINACOES = 20000;
  const PESO_IMPORTANTE = 3; // quanto mais custa mexer na coluna que faz falta a quem usa

  const distintos = (valores) => new Set(valores.filter((v) => v !== null)).size;

  // 0 é não perder nada, 1 é perder a coluna. O logaritmo mede informação: passar de
  // 400 datas para 50 anos custa menos do que passar de 50 anos para um valor só.
  function perdaColuna(antes, depois) {
    if (antes <= 1) return 0;
    return 1 - Math.log(Math.max(depois, 1)) / Math.log(antes);
  }

  // Perder registos pesa o dobro: enviesa o ficheiro e não só o deixa menos preciso.
  function total(perdas, mantidas, linhas) {
    const media = perdas.length ? perdas.reduce((s, p) => s + p, 0) / perdas.length : 0;
    return media + 2 * (1 - mantidas / linhas);
  }

  function tabelaNiveis(linhas, qis, importante) {
    return qis.map((c) => {
      const peso = c.coluna === importante ? PESO_IMPORTANTE : 1;
      const base = distintos(linhas.map((l) => G.generalizarValor(l[c.coluna], c.tipo, 'original')));
      return G.NIVEIS[c.tipo].map((nivel) => {
        const valores = linhas.map((l) => G.generalizarValor(l[c.coluna], c.tipo, nivel));
        const codigos = new Map();
        return {
          nivel,
          perda: peso * perdaColuna(base, distintos(valores)) + (nivel === 'removida' ? 1e-6 : 0),
          codigos: valores.map((v) => {
            if (v === null) return -1;
            if (!codigos.has(v)) codigos.set(v, codigos.size);
            return codigos.get(v);
          }),
        };
      });
    });
  }

  function perda(linhas, colunas, niveis, mantidas) {
    const qis = colunas.filter((c) => c.papel === 'qi');
    const t = tabelaNiveis(linhas, qis);
    return total(qis.map((c, i) => t[i].find((x) => x.nivel === niveis[c.coluna]).perda), mantidas, linhas.length);
  }

  // Com muitas colunas as combinações explodem. Corta níveis intermédios, sempre na coluna
  // que tem mais, mas mantém o original e a remoção: há sempre uma saída.
  function aparar(tabela) {
    const r = tabela.map((n) => [...n]);
    const total = () => r.reduce((p, n) => p * n.length, 1);
    while (total() > MAXIMO_COMBINACOES) {
      const maior = r.reduce((m, n) => (n.length > m.length ? n : m));
      if (maior.length > 2) maior.splice(1, 1);
      else maior.splice(0, 1); // só resta remover: abdica-se de tentar manter esta coluna
    }
    return r;
  }

  function combinacoes(tabela) {
    let r = [{ indices: [], perda: 0 }];
    for (const niveis of tabela) {
      r = r.flatMap((x) => niveis.map((n, i) => ({ indices: [...x.indices, i], perda: x.perda + n.perda })));
    }
    return r.sort((a, b) => a.perda - b.perda);
  }

  // Funde os códigos das colunas num só número de grupo por linha.
  function agrupar(listas, n) {
    let grupo = new Array(n).fill(0);
    for (const lista of listas) {
      const novos = new Map();
      grupo = grupo.map((g, i) => {
        if (g < 0 || lista[i] < 0) return -1;
        const chave = g * 1e6 + lista[i];
        if (!novos.has(chave)) novos.set(chave, novos.size);
        return novos.get(chave);
      });
    }
    const tamanhos = [];
    for (const g of grupo) if (g >= 0) tamanhos[g] = (tamanhos[g] || 0) + 1;
    return { grupo, tamanhos };
  }

  async function sugerir(linhas, { colunas, auxiliar, importante }) {
    const qis = colunas.filter((c) => c.papel === 'qi');
    const outras = colunas.filter((c) => c.papel === 'outro' || c.papel === 'sensivel').map((c) => c.coluna);
    const originais = Object.fromEntries(qis.map((c) => [c.coluna, 'original']));
    const testar = (niveis, minimo, tirarUnicos) => N.analisar(linhas, {
      colunas: colunas.map((c) => ({ ...c, nivel: niveis[c.coluna] || c.nivel })), minimo, tirarUnicos, auxiliar,
    });
    const falha = (r) => [r.isolar.estado, r.ligar.estado, r.inferir.estado].includes('conseguido');

    const inicial = testar(originais, 1, false);
    if (!falha(inicial) && inicial.estadoIsolar === 'resistiu') {
      return { resultado: 'ja_resiste', niveis: originais, minimo: 1, tirarUnicos: false, perda: 0, culpadas: [] };
    }

    const inteira = tabelaNiveis(linhas, qis, importante);
    const tabela = aparar(inteira);
    const codigosOutras = outras.map((c) => {
      const m = new Map();
      return linhas.map((l) => {
        const v = G.normalizarTexto(l[c]);
        if (!m.has(v)) m.set(v, m.size);
        return m.get(v);
      });
    });
    const inicio = performance.now();
    let pausa = inicio;
    let completa = null;
    let parcial = null;
    let acabou = tabela.every((n, i) => n.length === inteira[i].length);
    for (const { indices, perda: soma } of combinacoes(tabela)) {
      const base = soma / qis.length;
      if (completa && base >= completa.perda) break;
      if (performance.now() - inicio > LIMITE_MS) { acabou = false; break; }
      if (performance.now() - pausa > 50) {
        await new Promise((r) => setTimeout(r, 0)); // deixa o browser respirar
        pausa = performance.now();
      }
      const codigos = indices.map((n, i) => tabela[i][n].codigos);
      const { grupo, tamanhos } = agrupar(codigos, linhas.length);
      const todas = agrupar([...codigos, ...codigosOutras], linhas.length);
      for (const [minimo, tirarUnicos] of [[1, false], [MINIMO, false], [1, true], [MINIMO, true]]) {
        const fica = (i) => grupo[i] < 0 || minimo === 1 || tamanhos[grupo[i]] >= minimo;
        let mantidas = 0;
        let unicoQi = false;
        let unicoTodas = false;
        for (let i = 0; i < linhas.length; i++) {
          if (!fica(i)) continue;
          const soQi = grupo[i] >= 0 && tamanhos[grupo[i]] === 1;
          const soTodas = todas.grupo[i] >= 0 && todas.tamanhos[todas.grupo[i]] === 1;
          if (tirarUnicos && (soQi || soTodas)) continue;
          mantidas++;
          if (soQi) unicoQi = true;
          if (soTodas) unicoTodas = true;
        }
        if (unicoQi || mantidas < linhas.length * (1 - RETIRAR_MAXIMO)) continue;
        const perdas = indices.map((n, i) => tabela[i][n].perda);
        const melhora = (v) => (unicoTodas ? !completa && (!parcial || v < parcial.perda) : !completa || v < completa.perda);
        // Aqui mantidas pode ser otimista (falta repetir até estabilizar), por isso só serve para afastar.
        if (!melhora(total(perdas, mantidas, linhas.length))) continue;
        const niveis = Object.fromEntries(qis.map((c, i) => [c.coluna, tabela[i][indices[i]].nivel]));
        const r = testar(niveis, minimo, tirarUnicos);
        const valor = total(perdas, r.mantidos.length, linhas.length);
        if (falha(r) || r.mantidos.length < linhas.length * (1 - RETIRAR_MAXIMO) || !melhora(valor)) continue;
        const solucao = { niveis, minimo, tirarUnicos, perda: valor };
        if (r.estadoIsolar === 'resistiu') completa = solucao;
        else if (!parcial || valor < parcial.perda) parcial = solucao;
      }
    }
    if (completa) return { resultado: 'resiste', ...completa, completa: acabou, culpadas: [] };
    // Sem solução completa: as outras colunas ainda tornam alguém único por si só.
    const culpadas = outras.filter((c, i) => agrupar([codigosOutras[i]], linhas.length).tamanhos.includes(1));
    if (parcial) return { resultado: 'parcial', ...parcial, completa: acabou, culpadas };
    return { resultado: 'nada', niveis: originais, minimo: 1, tirarUnicos: false, perda: 0, completa: acabou, culpadas };
  }

  function exposicao(linhas, colunas) {
    const qis = colunas.filter((c) => c.papel === 'qi');
    const config = Object.fromEntries(qis.map((c) => [c.coluna, { tipo: c.tipo, nivel: 'original' }]));
    const l = G.generalizarLinhas(linhas, config);
    const nomes = qis.map((c) => c.coluna);
    const antes = A.isolar(l, nomes).unicas;
    return nomes
      .map((coluna) => {
        const resto = nomes.filter((n) => n !== coluna);
        return { coluna, antes, sem: resto.length ? A.isolar(l, resto).unicas : 0 };
      })
      .sort((a, b) => a.sem - b.sem);
  }

  global.LetheSugerir = { sugerir, exposicao, perda };
})(typeof window !== 'undefined' ? window : globalThis);
