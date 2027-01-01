/* LETHE — qualidade dos dados: o que no ficheiro parece errado ou incompleto.
   Não é risco para as pessoas e não entra nos ataques. A única ligação é `afeta`: diz se
   o problema deixa registos por testar. Funções puras, sem DOM, que não mudam os dados.
   Os avisos levam só o título da coluna e contagens, nunca valores. */
(function (global) {
  'use strict';

  const G = global.LetheGeneralizar;
  const V = global.LetheValidators;
  const VALIDAR = { NIF: V.validarNif, IBAN: V.validarIban, EMAIL: V.validarEmail, TELEFONE: V.validarTelefone };
  // O que se escreve numa célula para dizer que não há valor, e os erros do Excel.
  const MARCADORES = new Set(['-', '--', '?', '.', 'n/a', 'na', 'n/d', 'nd', 'n.d.', 's/i', 'null', 'none', 'nan', 'desconhecido', 'desconhecida', 'unknown',
    'sem informacao', 'sem dados', '#n/d', '#n/a', '#ref!', '#valor!', '#value!', '#nome?', '#name?', '#div/0!', '#num!', '#nulo!', '#null!']);
  const MINIMO_AFASTADOS = 20;
  const AMPLITUDES = 3;

  const soma = (pares) => pares.reduce((s, [, n]) => s + n, 0);

  // Registos fora do formato mais usado. Com um só formato, nenhum.
  function foraDoMaisUsado(contagem) {
    const n = [...contagem.values()];
    return n.length > 1 ? n.reduce((a, b) => a + b, 0) - Math.max(...n) : 0;
  }

  const juntar = (mapa, chave, n) => mapa.set(chave, (mapa.get(chave) || 0) + n);

  function formatoDe(v, tipo) {
    if (tipo === 'data') return `${/^\d{4}/.test(v) ? 'ano' : 'dia'}${/[-/.]/.exec(v)[0]}`;
    if (tipo === 'postal') return v.length > 4 ? 'completo' : 'curto';
    if (/,\d{1,2}\D*$/.test(v)) return 'virgula';
    return /\.\d{1,2}\D*$/.test(v) ? 'ponto' : null;
  }

  // Muito longe do meio: mais de 3 amplitudes interquartis para lá dos quartis.
  function afastados(numeros) {
    const total = soma(numeros);
    if (total < MINIMO_AFASTADOS) return 0;
    const ordem = [...numeros].sort((a, b) => a[0] - b[0]);
    const quantil = (q) => {
      let vistos = 0;
      for (const [x, n] of ordem) { vistos += n; if (vistos >= q * total) return x; }
      return ordem.at(-1)[0];
    };
    const [q1, q3] = [quantil(0.25), quantil(0.75)];
    const margem = AMPLITUDES * (q3 - q1);
    return margem > 0 ? soma(numeros.filter(([x]) => x < q1 - margem || x > q3 + margem)) : 0;
  }

  function avaliarColuna(linhas, c, hoje) {
    // Conta-se cada valor diferente uma vez: em ficheiros grandes poupa quase tudo.
    const valores = new Map();
    for (const l of linhas) juntar(valores, String(l[c.coluna] ?? '').trim(), 1);
    const faltam = valores.get('') || 0;
    valores.delete('');
    if (!valores.size) return [{ codigo: 'vazia', n: faltam, afeta: c.papel === 'qi' }];

    const palavras = G.normalizarTexto(c.coluna).split(/[^a-z]+/);
    const nascimento = palavras.some((w) => /^(nasc|birth)/.test(w));
    const idade = palavras.some((w) => /^(idade|age$)/.test(w));
    const conta = { marcadores: 0, invalidos: 0, inesperados: 0 };
    let ilegiveis = 0;
    const formatos = new Map();
    const grafias = new Map();
    const numeros = [];
    const validar = c.detecao && VALIDAR[c.detecao.tipo];

    for (const [v, n] of valores) {
      if (MARCADORES.has(G.normalizarTexto(v))) { conta.marcadores += n; continue; }
      if (validar) { if (!validar(v)) conta.invalidos += n; continue; }
      if (c.tipo === 'categoria') {
        const igual = G.normalizarTexto(v).replace(/\s+/g, ' ');
        if (!grafias.has(igual)) grafias.set(igual, new Map());
        juntar(grafias.get(igual), v, n);
        continue;
      }
      const lido = c.tipo === 'data' ? G.lerData(v) : c.tipo === 'numero' ? G.lerNumero(v) : G.generalizarValor(v, 'postal', 'original');
      if (lido === null) {
        // Com ar de data ou de código postal, mas impossível; ou outra coisa qualquer.
        const parecido = c.tipo === 'data' ? /^\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}/.test(v) : c.tipo === 'postal' && /^[\d\s-]+$/.test(v);
        conta[parecido ? 'invalidos' : 'inesperados'] += n;
        ilegiveis += parecido ? n : 0;
        continue;
      }
      const formato = formatoDe(v, c.tipo);
      if (formato) juntar(formatos, formato, n);
      if (c.tipo === 'data' && nascimento && (lido.ano < 1900 || Date.UTC(lido.ano, lido.mes - 1, lido.dia) > hoje.getTime())) conta.invalidos += n;
      else if (c.tipo === 'numero' && idade && (lido < 0 || lido > 120)) conta.invalidos += n;
      else if (c.tipo === 'numero') numeros.push([lido, n]);
    }

    const qi = c.papel === 'qi';
    const comTipo = qi && c.tipo !== 'categoria';
    // Um código não tem valores "afastados": só as quantidades.
    const quantidade = c.papel !== 'direto' && !c.potencial;
    return [
      { codigo: 'em_falta', n: faltam, afeta: qi },
      { codigo: 'marcadores', n: conta.marcadores, afeta: comTipo },
      { codigo: 'invalidos', n: conta.invalidos, afeta: comTipo && ilegiveis > 0 },
      { codigo: 'inesperados', n: conta.inesperados, afeta: comTipo },
      { codigo: 'formatos', n: foraDoMaisUsado(formatos), afeta: false },
      { codigo: 'grafias', n: [...grafias.values()].reduce((s, g) => s + foraDoMaisUsado(g), 0), afeta: false },
      { codigo: 'afastados', n: quantidade ? afastados(numeros) : 0, afeta: false },
    ].filter((a) => a.n > 0);
  }

  // `iguais`: registos iguais a outro em todas as colunas, já contados na leitura.
  function avaliar(linhas, colunas, { hoje = new Date(), iguais = 0 } = {}) {
    const total = linhas.length;
    const r = colunas.flatMap((c) => avaliarColuna(linhas, c, hoje).map(({ codigo, n, afeta }) => ({ codigo, coluna: c.coluna, n, total, afeta })));
    if (iguais) r.push({ codigo: 'repetidos', coluna: null, n: iguais, total, afeta: false });
    return [...r.filter((a) => a.afeta), ...r.filter((a) => !a.afeta)];
  }

  global.LetheQualidade = { avaliar };
})(typeof window !== 'undefined' ? window : globalThis);
