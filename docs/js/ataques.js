/* LETHE Red Team — os três ataques: isolar, ligar e inferir.
   Seguem os três critérios das Guidelines 02/2026 do CEPD (versão 1.0, rascunho).
   Funções puras, sem DOM. Recebem linhas já normalizadas por LetheGeneralizar.
   Uma linha com um valor em falta nas colunas usadas fica fora do teste e é contada.

   `quem(linha, indice)` diz de que pessoa é cada linha. Sem ele, cada linha é uma pessoa.
   Os tamanhos dos grupos contam pessoas; os totais e as percentagens contam linhas. */
(function (global) {
  'use strict';

  const CONSEGUIDO = 'conseguido';
  const RESISTIU = 'resistiu';
  const NAO_TESTADO = 'nao_testado';
  const INCONCLUSIVO = 'inconclusivo';
  const GRUPO_PEQUENO = 5;
  const LIMIAR = 0.9;
  const PROXIMIDADE = 0.1;

  const cadaLinha = (_linha, indice) => indice;
  const emFalta = (v) => v === null || v === undefined || v === '';
  const percentagem = (parte, total) => (total > 0 ? (parte / total) * 100 : 0);

  // JSON.stringify em vez de um separador: nenhum carácter nos dados pode fundir dois grupos.
  function agrupar(linhas, colunas) {
    const grupos = new Map();
    let testadas = 0;
    linhas.forEach((linha, indice) => {
      const valores = colunas.map((c) => linha[c]);
      if (valores.some(emFalta)) return;
      testadas++;
      const chave = JSON.stringify(valores);
      if (!grupos.has(chave)) grupos.set(chave, []);
      grupos.get(chave).push(indice);
    });
    return { grupos, testadas, excluidas: linhas.length - testadas };
  }

  const contarPessoas = (linhas, indices, quem) => (
    quem === cadaLinha ? indices.length : new Set(indices.map((i) => quem(linhas[i], i))).size);

  function estadoDe(testadas, conseguiu) {
    if (testadas === 0) return NAO_TESTADO;
    return conseguiu ? CONSEGUIDO : RESISTIU;
  }

  function isolar(linhas, colunas, quem = cadaLinha) {
    const { grupos, testadas, excluidas } = agrupar(linhas, colunas);
    const indicesUnicos = [];
    let k = testadas ? Infinity : 0;
    let emGruposPequenos = 0;
    for (const indices of grupos.values()) {
      const pessoas = contarPessoas(linhas, indices, quem);
      k = Math.min(k, pessoas);
      if (pessoas === 1) for (const i of indices) indicesUnicos.push(i);
      if (pessoas < GRUPO_PEQUENO) emGruposPequenos += indices.length;
    }
    const unicas = indicesUnicos.length;
    return {
      estado: estadoDe(testadas, unicas > 0),
      testadas, excluidas, unicas, k, emGruposPequenos, indicesUnicos,
      percentagem: percentagem(unicas, testadas),
    };
  }

  // A outra lista tem uma linha por pessoa: duas linhas iguais nela não permitem escolher.
  function ligar(a, b, pares, quem = cadaLinha) {
    const nada = { estado: NAO_TESTADO, testadas: 0, excluidas: 0, excluidasB: 0, percentagem: 0, ligacoes: [] };
    if (!b || !pares.length) return nada;
    const gA = agrupar(a, pares.map((p) => p.a));
    const gB = agrupar(b, pares.map((p) => p.b));
    if (gB.testadas === 0) return { ...nada, excluidas: gA.excluidas, excluidasB: gB.excluidas };
    const ligacoes = [];
    for (const [chave, indices] of gA.grupos) {
      const outros = gB.grupos.get(chave);
      if (outros && outros.length === 1 && contarPessoas(a, indices, quem) === 1) {
        for (const i of indices) ligacoes.push({ indiceA: i, indiceB: outros[0] });
      }
    }
    return {
      estado: estadoDe(gA.testadas, ligacoes.length > 0),
      testadas: gA.testadas, excluidas: gA.excluidas, excluidasB: gB.excluidas, ligacoes,
      percentagem: percentagem(ligacoes.length, gA.testadas),
    };
  }

  // Quantas pessoas têm cada valor. Quem tem vários registos com o mesmo valor conta uma vez.
  function contarValores(linhas, indices, coluna, quem) {
    const contagem = new Map();
    if (quem === cadaLinha) {
      for (const i of indices) contagem.set(linhas[i][coluna], (contagem.get(linhas[i][coluna]) || 0) + 1);
      return contagem;
    }
    const pessoas = new Map();
    for (const i of indices) {
      const v = linhas[i][coluna];
      if (!pessoas.has(v)) pessoas.set(v, new Set());
      pessoas.get(v).add(quem(linhas[i], i));
    }
    for (const [v, s] of pessoas) contagem.set(v, s.size);
    return contagem;
  }

  // Primeira posição que passa no teste, por pesquisa binária.
  function posicaoDe(ordenados, teste) {
    let [de, ate] = [0, ordenados.length];
    while (de < ate) {
      const meio = (de + ate) >> 1;
      if (teste(ordenados[meio].n)) ate = meio;
      else de = meio + 1;
    }
    return de;
  }

  // O centro do intervalo mais curto que apanha `precisas` pessoas, se for curto o bastante:
  // no máximo 10% do valor central. Devolve null se não houver nenhum.
  function centroProximo(pontos, precisas) {
    const ordenados = [...pontos].sort((a, b) => a.n - b.n);
    const dentro = new Map();
    let melhor = null;
    for (let fim = 0, inicio = 0; fim < ordenados.length; fim++) {
      dentro.set(ordenados[fim].p, (dentro.get(ordenados[fim].p) || 0) + 1);
      while (dentro.size >= precisas) {
        const { n: baixo, p } = ordenados[inicio];
        const largura = ordenados[fim].n - baixo;
        const centro = baixo + largura / 2;
        if (largura <= PROXIMIDADE * Math.abs(centro) && (!melhor || largura < melhor.largura)) melhor = { largura, centro };
        if (dentro.get(p) === 1) dentro.delete(p);
        else dentro.set(p, dentro.get(p) - 1);
        inicio++;
      }
    }
    return melhor && melhor.centro;
  }

  // `referencia` é o ficheiro antes de se retirarem linhas. Sem ela, um ficheiro reduzido
  // a um só diagnóstico pareceria não revelar nada, por já ser esse o valor mais comum.
  // `numero` lê o valor sensível como quantidade (ou null) e liga o teste dos valores próximos.
  function inferir(linhas, colunas, sensivel, limiar = LIMIAR, referencia = linhas, { numero = null, quem = cadaLinha } = {}) {
    if (!sensivel) {
      return { estado: NAO_TESTADO, testadas: 0, excluidas: 0, reveladas: 0, proximas: 0, percentagem: 0, lMin: 0, grupos: [] };
    }
    const comSensivel = agrupar(linhas, [...colunas, sensivel]);
    const validos = [...comSensivel.grupos.values()].flat();
    const daReferencia = [...agrupar(referencia, [sensivel]).grupos.values()].flat();
    const total = contarValores(referencia, daReferencia, sensivel, quem);
    const pessoasReferencia = contarPessoas(referencia, daReferencia, quem);
    const jaSabido = (valor) => (total.get(valor) || 0) / pessoasReferencia;

    const pontos = (ls, indices) => indices
      .map((i) => ({ n: numero(ls[i][sensivel]), p: quem(ls[i], i) }))
      .filter((x) => x.n !== null && Number.isFinite(x.n));
    const ordenados = numero ? pontos(referencia, daReferencia).sort((x, y) => x.n - y.n) : [];
    const calculados = new Map();
    // Que parte das pessoas do ficheiro já está à volta deste valor, até 10% para cada lado.
    function jaProximo(centro) {
      const margem = PROXIMIDADE * Math.abs(centro);
      const de = posicaoDe(ordenados, (n) => n >= centro - margem);
      const ate = posicaoDe(ordenados, (n) => n > centro + margem);
      // Nunca há mais pessoas do que pontos: na maioria dos grupos isto chega.
      if ((ate - de) / pessoasReferencia < limiar) return 0;
      const chave = `${de},${ate}`;
      if (!calculados.has(chave)) calculados.set(chave, new Set(ordenados.slice(de, ate).map((x) => x.p)).size / pessoasReferencia);
      return calculados.get(chave);
    }

    const porGrupo = new Map();
    for (const i of validos) {
      const chave = JSON.stringify(colunas.map((c) => linhas[i][c]));
      if (!porGrupo.has(chave)) porGrupo.set(chave, []);
      porGrupo.get(chave).push(i);
    }

    let lMin = validos.length ? Infinity : 0;
    let reveladas = 0;
    let proximas = 0;
    const grupos = [];
    for (const indices of porGrupo.values()) {
      const contagem = contarValores(linhas, indices, sensivel, quem);
      lMin = Math.min(lMin, contagem.size);
      const pessoas = contarPessoas(linhas, indices, quem);
      if (pessoas < 2) continue; // uma pessoa sozinha já conta em isolar()
      const [valor, n] = [...contagem].reduce((m, e) => (e[1] > m[1] ? e : m));
      const proporcao = n / pessoas;
      // Se quase todo o ficheiro tem este valor, o grupo não ensinou nada de novo.
      if (proporcao >= limiar) {
        if (jaSabido(valor) < limiar) {
          reveladas += indices.length;
          grupos.push({ indices, valor, proporcao });
        }
        continue;
      }
      if (!numero) continue;
      // A margem evita que 0,9 × 10 dê 9,000000000000002 e passe a exigir dez pessoas.
      const centro = centroProximo(pontos(linhas, indices), Math.ceil(limiar * pessoas - 1e-9));
      if (centro !== null && jaProximo(centro) < limiar) {
        reveladas += indices.length;
        proximas += indices.length;
        grupos.push({ indices, valor: null, proporcao: limiar });
      }
    }
    return {
      estado: estadoDe(validos.length, grupos.length > 0),
      testadas: validos.length, excluidas: comSensivel.excluidas, reveladas, proximas, lMin, grupos,
      percentagem: percentagem(reveladas, validos.length),
    };
  }

  global.LetheAtaques = { isolar, ligar, inferir, CONSEGUIDO, RESISTIU, NAO_TESTADO, INCONCLUSIVO, LIMIAR, PROXIMIDADE };
})(typeof window !== 'undefined' ? window : globalThis);
