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

  const semEfeito = (a, b) => a.codigos.every((c, i) => c === b.codigos[i]);

  function tabelaNiveis(linhas, qis, importante, quem) {
    return qis.map((c) => {
      const peso = c.coluna === importante ? PESO_IMPORTANTE : 1;
      const base = distintos(linhas.map((l) => G.generalizarValor(l[c.coluna], c.tipo, 'original')));
      const niveis = G.NIVEIS[c.tipo].map((nivel) => {
        const comuns = nivel === 'raros' ? G.valoresComuns(linhas, c.coluna, quem) : undefined;
        const valores = linhas.map((l) => G.generalizarValor(l[c.coluna], c.tipo, nivel, comuns));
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
      // Juntar raros numa coluna que não os tem só gastava tempo de procura.
      return niveis.filter((n) => n.nivel !== 'raros' || !semEfeito(n, niveis[0]));
    });
  }

  function perda(linhas, colunas, niveis, mantidas) {
    const qis = colunas.filter((c) => c.papel === 'qi');
    const t = tabelaNiveis(linhas, qis);
    return total(qis.map((c, i) => (t[i].find((x) => x.nivel === niveis[c.coluna]) || t[i][0]).perda), mantidas, linhas.length);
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

  // Números em vez de textos, para as contagens rápidas.
  function codificar(valores) {
    const m = new Map();
    return valores.map((v) => {
      if (!m.has(v)) m.set(v, m.size);
      return m.get(v);
    });
  }

  // Funde os códigos das colunas num só número de grupo por linha. Os tamanhos contam
  // pessoas, tal como em LetheAtaques; sem `pessoas`, cada linha é uma.
  function agrupar(listas, n, pessoas) {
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
    const vistas = new Set();
    grupo.forEach((g, i) => {
      if (g < 0) return;
      if (pessoas) {
        const par = g * n + pessoas[i];
        if (vistas.has(par)) return;
        vistas.add(par);
      }
      tamanhos[g] = (tamanhos[g] || 0) + 1;
    });
    return { grupo, tamanhos };
  }

  async function sugerir(linhas, { colunas, auxiliar, importante, pessoa = null }) {
    const qis = colunas.filter((c) => c.papel === 'qi');
    const outras = colunas.filter((c) => c.papel === 'outro' || c.papel === 'sensivel').map((c) => c.coluna);
    const originais = Object.fromEntries(qis.map((c) => [c.coluna, 'original']));
    const testar = (niveis, minimo, tirarUnicos, tirarIlegiveis) => N.analisar(linhas, {
      colunas: colunas.map((c) => ({ ...c, nivel: niveis[c.coluna] || c.nivel })), minimo, tirarUnicos, tirarIlegiveis, auxiliar, pessoa,
    });
    const falha = (r) => [r.isolar.estado, r.ligar.estado, r.inferir.estado].includes('conseguido');
    const resiste = (r) => !falha(r) && r.porTestar === 0 && r.isolar.testadas > 0 && r.estadoIsolar !== 'conseguido';
    // Nenhuma correção resolve um pseudónimo repetido nem uma lista com valores ilegíveis.
    const duvida = (r) => [r.estadoIsolar, r.ligar.estado, r.inferir.estado].includes('inconclusivo');
    const semMudar = { niveis: originais, minimo: 1, tirarUnicos: false, tirarIlegiveis: false, perda: 0 };

    const inicial = testar(originais, 1, false, false);
    if (resiste(inicial)) return { resultado: 'ja_resiste', ...semMudar, duvida: duvida(inicial), culpadas: [] };

    const pessoas = pessoa === null ? null : codificar(linhas.map((l) => G.normalizarTexto(l[pessoa])));
    const inteira = tabelaNiveis(linhas, qis, importante, pessoas ? (_l, i) => pessoas[i] : undefined);
    const tabela = aparar(inteira);
    const codigosOutras = outras.map((c) => codificar(linhas.map((l) => G.normalizarTexto(l[c]))));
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
      const { grupo, tamanhos } = agrupar(codigos, linhas.length, pessoas);
      const todas = agrupar([...codigos, ...codigosOutras], linhas.length, pessoas);
      const tirarIlegiveis = grupo.some((g) => g < 0);
      for (const [minimo, tirarUnicos] of [[1, false], [MINIMO, false], [1, true], [MINIMO, true]]) {
        const fica = (i) => grupo[i] >= 0 && tamanhos[grupo[i]] >= minimo;
        let mantidas = 0;
        let unicoQi = false;
        let unicoTodas = false;
        for (let i = 0; i < linhas.length; i++) {
          if (!fica(i)) continue;
          const soQi = tamanhos[grupo[i]] === 1;
          const soTodas = todas.tamanhos[todas.grupo[i]] === 1;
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
        const r = testar(niveis, minimo, tirarUnicos, tirarIlegiveis);
        const valor = total(perdas, r.mantidos.length, linhas.length);
        if (falha(r) || r.mantidos.length < linhas.length * (1 - RETIRAR_MAXIMO) || !melhora(valor)) continue;
        const solucao = { niveis, minimo, tirarUnicos, tirarIlegiveis, perda: valor, duvida: duvida(r) };
        if (resiste(r)) completa = solucao;
        else if (!parcial || valor < parcial.perda) parcial = solucao;
      }
    }
    if (completa) return { resultado: 'resiste', ...completa, completa: acabou, culpadas: [] };
    // Sem solução completa: as outras colunas ainda tornam alguém único por si só.
    const culpadas = outras.filter((c, i) => agrupar([codigosOutras[i]], linhas.length, pessoas).tamanhos.includes(1));
    if (parcial) return { resultado: 'parcial', ...parcial, completa: acabou, culpadas };
    return { resultado: 'nada', ...semMudar, completa: acabou, culpadas };
  }

  function exposicao(linhas, colunas, pessoa = null) {
    const qis = colunas.filter((c) => c.papel === 'qi');
    const config = Object.fromEntries(qis.map((c) => [c.coluna, { tipo: c.tipo, nivel: 'original' }]));
    const l = G.generalizarLinhas(linhas, config);
    const nomes = qis.map((c) => c.coluna);
    const quem = pessoa === null ? undefined : (_l, i) => G.normalizarTexto(linhas[i][pessoa]);
    const antes = A.isolar(l, nomes, quem).unicas;
    return nomes
      .map((coluna) => {
        const resto = nomes.filter((n) => n !== coluna);
        return { coluna, antes, sem: resto.length ? A.isolar(l, resto, quem).unicas : 0 };
      })
      .sort((a, b) => a.sem - b.sem);
  }

  global.LetheSugerir = { sugerir, exposicao, perda };
})(typeof window !== 'undefined' ? window : globalThis);
