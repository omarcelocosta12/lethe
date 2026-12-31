/* LETHE Red Team — normalização e generalização de colunas.
   Funções puras, sem DOM. Um valor em falta ou impossível de ler é sempre null:
   quem chama decide o que fazer com essa linha, nunca a deixamos passar por engano. */
(function (global) {
  'use strict';

  const NIVEIS = {
    data: ['original', 'ano', 'decada', 'removida'],
    postal: ['original', '4', '2', 'removida'],
    numero: ['original', 'faixa5', 'faixa10', 'removida'],
    categoria: ['original', 'removida'],
  };

  function normalizarTexto(valor) {
    return String(valor == null ? '' : valor)
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function lerData(valor) {
    const texto = normalizarTexto(valor);
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(texto);
    let partes = m && [m[1], m[2], m[3]];
    if (!m) {
      m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(texto);
      partes = m && [m[3], m[2], m[1]];
    }
    if (!partes) return null;
    const [ano, mes, dia] = partes.map(Number);
    const d = new Date(Date.UTC(2000, mes - 1, dia));
    d.setUTCFullYear(ano, mes - 1, dia);
    // O Date aceita 31 de fevereiro e avança para março; aqui isso é uma data inválida.
    if (d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return null;
    return { ano, mes, dia };
  }

  const dois = (n) => String(n).padStart(2, '0');

  function generalizarData(valor, nivel) {
    const d = lerData(valor);
    if (!d) return null;
    if (nivel === 'ano') return String(d.ano);
    if (nivel === 'decada') {
      const inicio = Math.floor(d.ano / 10) * 10;
      return `${inicio}-${inicio + 9}`;
    }
    return `${String(d.ano).padStart(4, '0')}-${dois(d.mes)}-${dois(d.dia)}`;
  }

  function generalizarPostal(valor, nivel) {
    const m = /^(\d{4})(?:[-\s]?(\d{3}))?$/.exec(normalizarTexto(valor));
    if (!m) return null;
    if (nivel === '4') return m[1];
    if (nivel === '2') return m[1].slice(0, 2);
    return m[1] + (m[2] || '');
  }

  function generalizarNumero(valor, nivel) {
    const texto = normalizarTexto(valor).replace(',', '.');
    if (!/^-?\d+(\.\d+)?$/.test(texto)) return null;
    const n = Number(texto);
    if (nivel === 'original') return String(n);
    const largura = nivel === 'faixa5' ? 5 : 10;
    const inicio = Math.floor(n / largura) * largura;
    return `${inicio}-${inicio + largura - 1}`;
  }

  function generalizarValor(valor, tipo, nivel) {
    if (!NIVEIS[tipo] || !NIVEIS[tipo].includes(nivel)) {
      throw new Error(`Nível de generalização desconhecido: ${tipo}/${nivel}`);
    }
    if (nivel === 'removida') return '*';
    if (tipo === 'data') return generalizarData(valor, nivel);
    if (tipo === 'postal') return generalizarPostal(valor, nivel);
    if (tipo === 'numero') return generalizarNumero(valor, nivel);
    return normalizarTexto(valor) || null;
  }

  function generalizarLinhas(linhas, config) {
    const colunas = Object.keys(config);
    return linhas.map((linha) => {
      const nova = { ...linha };
      for (const c of colunas) nova[c] = generalizarValor(linha[c], config[c].tipo, config[c].nivel);
      return nova;
    });
  }

  function suprimirPequenos(linhas, colunas, minimo) {
    const chave = (l) => JSON.stringify(colunas.map((c) => l[c]));
    const contagem = new Map();
    for (const l of linhas) contagem.set(chave(l), (contagem.get(chave(l)) || 0) + 1);
    const mantidas = linhas.filter((l) => contagem.get(chave(l)) >= minimo);
    return { linhas: mantidas, retiradas: linhas.length - mantidas.length };
  }

  global.LetheGeneralizar = {
    NIVEIS, normalizarTexto, lerData, generalizarValor, generalizarLinhas, suprimirPequenos,
  };
})(typeof window !== 'undefined' ? window : globalThis);
