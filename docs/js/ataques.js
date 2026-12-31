/* LETHE Red Team — os três ataques: isolar, ligar e inferir.
   Seguem os três critérios das Guidelines 02/2026 do CEPD (versão 1.0, rascunho).
   Funções puras, sem DOM. Recebem linhas já normalizadas por LetheGeneralizar.
   Uma linha com um valor em falta nas colunas usadas fica fora do teste e é contada. */
(function (global) {
  'use strict';

  const CONSEGUIDO = 'conseguido';
  const RESISTIU = 'resistiu';
  const NAO_TESTADO = 'nao_testado';
  const GRUPO_PEQUENO = 5;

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

  function estadoDe(testadas, conseguiu) {
    if (testadas === 0) return NAO_TESTADO;
    return conseguiu ? CONSEGUIDO : RESISTIU;
  }

  function isolar(linhas, colunas) {
    const { grupos, testadas, excluidas } = agrupar(linhas, colunas);
    const indicesUnicos = [];
    let k = testadas ? Infinity : 0;
    let emGruposPequenos = 0;
    for (const indices of grupos.values()) {
      k = Math.min(k, indices.length);
      if (indices.length === 1) indicesUnicos.push(indices[0]);
      if (indices.length < GRUPO_PEQUENO) emGruposPequenos += indices.length;
    }
    const unicas = indicesUnicos.length;
    return {
      estado: estadoDe(testadas, unicas > 0),
      testadas, excluidas, unicas, k, emGruposPequenos, indicesUnicos,
      percentagem: percentagem(unicas, testadas),
    };
  }

  function ligar(a, b, pares) {
    const nada = { estado: NAO_TESTADO, testadas: 0, excluidas: 0, percentagem: 0, ligacoes: [] };
    if (!b || !pares.length) return nada;
    const gA = agrupar(a, pares.map((p) => p.a));
    const gB = agrupar(b, pares.map((p) => p.b));
    if (gB.testadas === 0) return { ...nada, excluidas: gA.excluidas };
    const ligacoes = [];
    for (const [chave, indices] of gA.grupos) {
      const outros = gB.grupos.get(chave);
      if (indices.length === 1 && outros && outros.length === 1) {
        ligacoes.push({ indiceA: indices[0], indiceB: outros[0] });
      }
    }
    return {
      estado: estadoDe(gA.testadas, ligacoes.length > 0),
      testadas: gA.testadas, excluidas: gA.excluidas, ligacoes,
      percentagem: percentagem(ligacoes.length, gA.testadas),
    };
  }

  function contarValores(linhas, indices, coluna) {
    const contagem = new Map();
    for (const i of indices) contagem.set(linhas[i][coluna], (contagem.get(linhas[i][coluna]) || 0) + 1);
    return contagem;
  }

  // `referencia` é o ficheiro antes de se retirarem linhas. Sem ela, um ficheiro reduzido
  // a um só diagnóstico pareceria não revelar nada, por já ser esse o valor mais comum.
  function inferir(linhas, colunas, sensivel, limiar = 0.9, referencia = linhas) {
    if (!sensivel) {
      return { estado: NAO_TESTADO, testadas: 0, excluidas: 0, reveladas: 0, percentagem: 0, lMin: 0, grupos: [] };
    }
    const comSensivel = agrupar(linhas, [...colunas, sensivel]);
    const validos = [...comSensivel.grupos.values()].flat();
    const daReferencia = [...agrupar(referencia, [sensivel]).grupos.values()].flat();
    const total = contarValores(referencia, daReferencia, sensivel);
    const jaSabido = (valor) => (total.get(valor) || 0) / daReferencia.length;

    const porGrupo = new Map();
    for (const i of validos) {
      const chave = JSON.stringify(colunas.map((c) => linhas[i][c]));
      if (!porGrupo.has(chave)) porGrupo.set(chave, []);
      porGrupo.get(chave).push(i);
    }

    let lMin = validos.length ? Infinity : 0;
    let reveladas = 0;
    const grupos = [];
    for (const indices of porGrupo.values()) {
      const contagem = contarValores(linhas, indices, sensivel);
      lMin = Math.min(lMin, contagem.size);
      if (indices.length < 2) continue; // um registo único já conta em isolar()
      const [valor, n] = [...contagem].reduce((m, e) => (e[1] > m[1] ? e : m));
      const proporcao = n / indices.length;
      // Se quase todo o ficheiro tem este valor, o grupo não ensinou nada de novo.
      if (proporcao >= limiar && jaSabido(valor) < limiar) {
        reveladas += indices.length;
        grupos.push({ indices, valor, proporcao });
      }
    }
    return {
      estado: estadoDe(validos.length, grupos.length > 0),
      testadas: validos.length, excluidas: comSensivel.excluidas, reveladas, lMin, grupos,
      percentagem: percentagem(reveladas, validos.length),
    };
  }

  global.LetheAtaques = { isolar, ligar, inferir };
})(typeof window !== 'undefined' ? window : globalThis);
