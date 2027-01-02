/* LETHE Red Team — normalização e generalização de colunas.
   Funções puras, sem DOM. Um valor em falta ou impossível de ler é sempre null:
   quem chama decide o que fazer com essa linha, nunca a deixamos passar por engano. */
(function (global) {
  'use strict';

  const NIVEIS = {
    data: ['original', 'ano', 'decada', 'removida'],
    postal: ['original', '4', '2', 'removida'],
    numero: ['original', 'faixa5', 'faixa10', 'removida'],
    categoria: ['original', 'raros', 'removida'],
  };
  const RARO = 5; // um valor de menos de 5 pessoas é raro
  const OUTROS = '[OUTROS]';

  function normalizarTexto(valor) {
    return String(valor == null ? '' : valor)
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  const HORA = '(?:[ t](\\d{1,2}):(\\d{2})(?::(\\d{2})(?:\\.\\d+)?)?(?:z|[+-]\\d{2}:?\\d{2})?)?';
  const ANO_PRIMEIRO = new RegExp(`^(\\d{4})([-/.])(\\d{1,2})\\2(\\d{1,2})${HORA}$`);
  const DIA_PRIMEIRO = new RegExp(`^(\\d{1,2})([-/.])(\\d{1,2})\\2(\\d{4})${HORA}$`);

  // `hora` é '' quando não existe ou é meia-noite certa, que é como as bases de dados
  // escrevem uma data sem hora.
  function lerData(valor) {
    const texto = normalizarTexto(valor);
    let m = ANO_PRIMEIRO.exec(texto);
    let partes = m && [m[1], m[3], m[4]];
    if (!m) {
      m = DIA_PRIMEIRO.exec(texto);
      partes = m && [m[4], m[3], m[1]];
    }
    if (!m || !partes) return null;
    const [ano, mes, dia] = partes.map(Number);
    const d = new Date(Date.UTC(2000, mes - 1, dia));
    d.setUTCFullYear(ano, mes - 1, dia);
    // O Date aceita 31 de fevereiro e avança para março; aqui isso é uma data inválida.
    if (d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return null;
    const [h, min, seg] = [m[5], m[6], m[7]].map((x) => Number(x || 0));
    if (h > 23 || min > 59 || seg > 59) return null;
    const hora = h || min || seg ? `${dois(h)}:${dois(min)}${seg ? `:${dois(seg)}` : ''}` : '';
    return { ano, mes, dia, hora };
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
    return `${String(d.ano).padStart(4, '0')}-${dois(d.mes)}-${dois(d.dia)}${d.hora ? ` ${d.hora}` : ''}`;
  }

  function generalizarPostal(valor, nivel) {
    const m = /^(\d{4})(?:[-\s]?(\d{3}))?$/.exec(normalizarTexto(valor));
    if (!m) return null;
    if (nivel === '4') return m[1];
    if (nivel === '2') return m[1].slice(0, 2);
    return m[1] + (m[2] || '');
  }

  // Separador de milhares: pontos ou espaços com vírgula decimal (PT), ou vírgulas com ponto (EN).
  const MILHARES = [
    [/^-?\d{1,3}(?:\.\d{3})+,\d+$/, /\./g],
    [/^-?\d{1,3}(?:\.\d{3}){2,}$/, /\./g],
    [/^-?\d{1,3}(?: \d{3})+(?:[.,]\d+)?$/, / /g],
    [/^-?\d{1,3}(?:,\d{3})+\.\d+$/, /,/g],
    [/^-?\d{1,3}(?:,\d{3}){2,}$/, /,/g],
  ];

  // Um só separador com três casas, como "1.234", é ambíguo e lê-se como decimal.
  function lerNumero(valor) {
    let texto = normalizarTexto(valor).replace(/^(?:€|\$|£|eur)\s*|\s*(?:€|\$|£|eur|euros)$/g, '').replace(/\s/g, ' ');
    const milhares = MILHARES.find(([padrao]) => padrao.test(texto));
    if (milhares) texto = texto.replace(milhares[1], '');
    texto = texto.replace(',', '.');
    return /^-?\d+(\.\d+)?$/.test(texto) ? Number(texto) : null;
  }

  function generalizarNumero(valor, nivel) {
    const n = lerNumero(valor);
    if (n === null) return null;
    if (nivel === 'original') return String(n);
    const largura = nivel === 'faixa5' ? 5 : 10;
    const inicio = Math.floor(n / largura) * largura;
    return `${inicio}-${inicio + largura - 1}`;
  }

  // Os valores que pelo menos RARO pessoas têm. Os restantes juntam-se em OUTROS.
  function valoresComuns(linhas, coluna, quem = (_linha, indice) => indice) {
    const pessoas = new Map();
    linhas.forEach((l, i) => {
      const v = normalizarTexto(l[coluna]);
      if (!pessoas.has(v)) pessoas.set(v, new Set());
      pessoas.get(v).add(quem(l, i));
    });
    return new Set([...pessoas].filter(([, p]) => p.size >= RARO).map(([v]) => v));
  }

  // `comuns` só faz falta ao nível 'raros', que depende dos outros valores da coluna.
  function generalizarValor(valor, tipo, nivel, comuns) {
    if (!NIVEIS[tipo] || !NIVEIS[tipo].includes(nivel)) {
      throw new Error(`Nível de generalização desconhecido: ${tipo}/${nivel}`);
    }
    if (nivel === 'removida') return '*';
    if (tipo === 'data') return generalizarData(valor, nivel);
    if (tipo === 'postal') return generalizarPostal(valor, nivel);
    if (tipo === 'numero') return generalizarNumero(valor, nivel);
    const texto = normalizarTexto(valor) || null;
    if (nivel !== 'raros' || texto === null) return texto;
    if (!comuns) throw new Error('Faltam os valores comuns da coluna.');
    return comuns.has(texto) ? texto : normalizarTexto(OUTROS);
  }

  function generalizarLinhas(linhas, config) {
    const colunas = Object.keys(config);
    const comuns = Object.fromEntries(colunas.map((c) => [c, config[c].nivel === 'raros' ? config[c].comuns || valoresComuns(linhas, c) : undefined]));
    return linhas.map((linha) => {
      const nova = { ...linha };
      for (const c of colunas) nova[c] = generalizarValor(linha[c], config[c].tipo, config[c].nivel, comuns[c]);
      return nova;
    });
  }

  // `quem` diz de que pessoa é cada linha. Sem ele, cada linha é uma pessoa.
  function suprimirPequenos(linhas, colunas, minimo, quem = (_linha, indice) => indice) {
    const chaves = linhas.map((l) => JSON.stringify(colunas.map((c) => l[c])));
    const pessoas = new Map();
    linhas.forEach((l, i) => {
      if (!pessoas.has(chaves[i])) pessoas.set(chaves[i], new Set());
      pessoas.get(chaves[i]).add(quem(l, i));
    });
    const mantidas = linhas.filter((_, i) => pessoas.get(chaves[i]).size >= minimo);
    return { linhas: mantidas, retiradas: linhas.length - mantidas.length };
  }

  global.LetheGeneralizar = {
    NIVEIS, RARO, OUTROS, valoresComuns, normalizarTexto, lerData, lerNumero, generalizarValor, generalizarLinhas, suprimirPequenos,
  };
})(typeof window !== 'undefined' ? window : globalThis);
