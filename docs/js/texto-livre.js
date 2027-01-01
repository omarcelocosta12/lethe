/* LETHE — dados pessoais escondidos no meio de texto, como um telefone ou um nome nas observações.
   Números têm formato e, às vezes, dígito de controlo. Nomes, moradas e organizações saem de listas e de
   regras sobre as palavras à volta, por isso falham mais. Os acertos medidos estão em METODO.md. */
(function (global) {
  'use strict';

  const V = global.LetheValidators;
  const N = global.LetheNomes;
  /** @typedef {{tipo: string, inicio: number, fim: number}} Achado */

  const semAcentos = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const NUM = String.raw`(?:\s*(?:n\.?\s?[ºo°]\.?|n[uú]m(?:ero|\.)?|:|é|do|de))*\s*`;
  const DATA = String.raw`(?:\d{1,2}[-/.]\d{1,2}[-/.](?:\d{4}|\d{2})|\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}\s+(?:de\s+)?(?:jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\p{L}*\.?\s+(?:de\s+)?\d{4})(?!\d)`;
  // Os 8 algarismos que faltam depois do 2 ou do 9, nas separações habituais.
  const FONE = String.raw`(?:\d{2}[ .-]?\d{3}[ .-]?\d{3}|\d[ .-]?\d{3}[ .-]?\d{2}[ .-]?\d{2}|\d{2}[ .-]?\d{2}[ .-]?\d{2}[ .-]?\d{2})(?!\d)`;
  const INDICATIVO = String.raw`(?:(?:\+|\b00)351[ .-]?|\(\+?351\)\s?)`;

  // Soma de controlo do cartão de cidadão: letras valem 10 a 35 e dobra-se um caractere em cada dois.
  function validarCartao(v) {
    const c = v.replace(/[\s-]/g, '').toUpperCase();
    if (!/^\d{9}[A-Z0-9]{2}\d$/.test(c)) return false;
    let soma = 0;
    for (let i = 0; i < 12; i++) {
      let n = parseInt(c[i], 36);
      if (i % 2 === 0) n = n * 2 > 9 ? n * 2 - 9 : n * 2;
      soma += n;
    }
    return soma % 10 === 0;
  }
  function validarNiss(v) {
    const c = v.replace(/\D/g, '');
    if (!/^[12]\d{10}$/.test(c)) return false;
    const soma = [29, 23, 19, 17, 13, 11, 7, 5, 3, 2].reduce((s, p, i) => s + p * Number(c[i]), 0);
    return 9 - (soma % 10) === Number(c[10]);
  }

  // A ordem conta: um IBAN contém sequências que pareceriam um NIF ou um telefone.
  // Quando há um grupo "v", só ele é o dado; o resto é a palavra que o anuncia.
  /** @type {[string, RegExp, ((v: string) => boolean)?][]} */
  const FORMATOS = [
    ['EMAIL', /[\p{L}\d._%+-]+@[\p{L}\d-]+(?:\.[\p{L}\d-]+)+/gu],
    ['IBAN', /(?<![A-Z0-9])PT\d{2}(?:[ .-]?\d){21}(?!\d)/gi, (v) => V.validarIban(v.replace(/[.-]/g, ''))],
    ['IBAN', /(?<![A-Z0-9])[A-Z]{2}\d{2}(?: ?[A-Z0-9]){11,30}(?![A-Z0-9])/g, (v) => V.validarIban(v)],
    ['TELEFONE', new RegExp(String.raw`(?<!\d)${INDICATIVO}[29]${FONE}`, 'g')],
    ['DOCUMENTO', new RegExp(String.raw`(?<![\p{L}\d])(?:cart[aã]o\s+(?:de|do)\s+cidad[aã]o|c\.?c\.?|b\.?i\.?|bilhete\s+de\s+identidade)(?:\s+(?:antigo|novo|atual))?${NUM}(?<v>\d{7,8}(?:[ -]?\d[ -]?[A-Z0-9]{2}[ -]?\d|[ -]\d)?)(?![\p{L}\d])`, 'giu')],
    ['DOCUMENTO', new RegExp(String.raw`(?<![\p{L}\d])(?:n\.?i\.?s\.?s\.?|seg(?:uran[cç]a|\.)?\s+social)${NUM}(?<v>\d(?:[ .]?\d){10})(?!\d)`, 'giu')],
    ['DOCUMENTO', new RegExp(String.raw`(?<![\p{L}\d])(?:utente(?:\s+(?:do\s+)?sns)?|sns)${NUM}(?<v>\d{3}[ .]?\d{3}[ .]?\d{3})(?!\d)`, 'giu')],
    ['DOCUMENTO', new RegExp(String.raw`(?<![\p{L}\d])(?:passaporte|passap\.?)(?:\s+\p{L}{6,12})?${NUM}(?<v>[A-Z]{1,2}\s?\d{6,7})(?!\d)`, 'giu')],
    ['DOCUMENTO', new RegExp(String.raw`(?<![\p{L}\d])(?:carta\s+de\s+condu[cç][aã]o|carta\s+cond\.?)${NUM}(?<v>[A-Z]{1,2}\s?-?\s?\d{5,8}(?:\s\d)?)(?!\d)`, 'giu')],
    ['DOCUMENTO', /(?<![\p{L}\d])\d{8}[ -]?\d[ -]?[A-Z0-9]{2}[ -]?\d(?![\p{L}\d])/giu, (v) => /[a-z]/i.test(v) && validarCartao(v)],
    ['DOCUMENTO', /(?<![\d-])[12]\d{2}(?: ?\d){8}(?!\d)/g, validarNiss],
    ['TELEFONE', new RegExp(String.raw`(?<!\d)9(?=[1236])${FONE}`, 'g')],
    ['TELEFONE', new RegExp(String.raw`(?<!\p{L})(?:telefone|telf?|tlf|telem[oó]vel|tlm|contac?to|fixo|ligar)(?!\p{L})[.:]?(?:\s+(?:fixo|para|o|de|casa|n\.?[ºo]|é))*[:\s]*(?<v>2${FONE})`, 'giu')],
    ['NIF', /(?<!\d)[1235689]\d{2}(?:[ .]?\d{3}){2}(?!\d)/g, (v) => V.validarNif(v)],
    ['TELEFONE', /(?<!\d)2(?:\d{2}[ -]\d{3}[ -]\d{3}|\d[ -]\d{3}[ -]\d{2}[ -]?\d{2}|\d{2}[ -]\d{2}[ -]\d{2}[ -]\d{2})(?!\d)/g],
    ['MATRICULA', /(?<![\p{L}\d-])(?:[A-Z]{2}-\d{2}-(?:[A-Z]{2}|\d{2})|\d{2}-(?:[A-Z]{2}-\d{2}|\d{2}-[A-Z]{2}))(?![\p{L}\d-])/giu],
    ['MATRICULA', /(?<!\p{L})(?:matr[ií]cula|viatura|carro|ve[ií]culo)\s*:?\s*(?<v>[A-Z]{2} ?\d{2} ?(?:[A-Z]{2}|\d{2})|\d{2} ?(?:[A-Z]{2} ?\d{2}|\d{2} ?[A-Z]{2}))(?![\p{L}\d])/giu],
    ['NASCIMENTO', new RegExp(String.raw`(?<!\p{L}|rec[eé]m-)(?:nasc(?:id[oa]|eu|imento|\.)?|d\.?\s?n\.?|data\s+de\s+nasc\.?)(?!\p{L})[^\d\n;]{0,25}?(?<v>${DATA})`, 'giu')],
    ['POSTAL', /(?<![\d-/])[1-9]\d{3}\s?-\s?\d{3}(?![\d-/])/g],
  ];
  const REFERENCIA = /(?:fatura|factura|encomenda|enc|ref\p{L}*|processo|proc|guia|or[cç]amento|nota|ticket|pedido|recibo|ft|fr|contrato|ap[oó]lice|sinistro|norma|ordem|iso|lote|artigo|req\p{L}*)\.?\s*(?:n\.?\s?[ºo°]\.?|#|:)?\s*(?:\p{L}{1,4}[ /-]?)?$/iu;

  // ---------- palavras ----------

  const LIGA = new Set(['de', 'da', 'do', 'dos', 'das', 'e', 'di', 'del', 'van', 'von', "d'"]);
  const TITULOS = new Set(('sr sra srs sras srª sr.ª senhor senhora dr dra drª doutor doutora dona d eng enga engº engª engenheiro engenheira prof profa profª '
    + 'professor professora enf enfa enfª enfermeiro enfermeira arq arqº arqª menina menino stora stor padre').split(' '));
  const PISTAS = new Set(('com nome chama-se chamado chamada titular filho filha mae pai marido esposa esposo mulher irmao irma avo neto neta tio tia primo prima '
    + 'doente utente cliente aluno aluna funcionario funcionaria colega socio socia vizinho vizinha tomador segurado segurada paciente colaborador colaboradora '
    + 'condomino condomina tecnico tecnica medico medica responsavel inquilino inquilina proprietario proprietaria ass att cumprimentos obrigado obrigada a o para por').split(' '));
  const FRACAS = new Set(['a', 'o', 'para', 'por', 'com']);
  const SANTOS = new Set(['santa', 'santo', 'sao', 's', 'sta', 'sto']);
  const PARAR = new Set(('janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro segunda terca quarta quinta sexta sabado domingo '
    + 'lda sa nif niss cc bi iban tel tlm telefone telemovel email contacto morada urgente obs nota sala piso turma utente cliente doente ficou pediu ligou faltou').split(' '));

  // Terras cujo nome também parece o de uma pessoa.
  const TERRAS = /(?<!\p{L})(?:viana\s+do\s+(?:castelo|alentejo)|castelo\s+(?:branco|de\s+vide|de\s+paiva)|torres\s+(?:vedras|novas)|marco\s+de\s+canaveses|ponte\s+(?:de\s+(?:lima|sor)|da\s+barca)|figueira\s+(?:da\s+foz|de\s+castelo\s+rodrigo)|oliveira\s+(?:do\s+(?:hospital|bairro)|de\s+(?:azem[eé]is|frades))|miranda\s+do\s+(?:douro|corvo)|castro\s+(?:verde|daire|marim)|vila\s+(?:nova|real|franca|do\s+(?:conde|bispo|porto)|pouca|velha|verde|flor|vi[cç]osa)(?:\s+d[eao]\s+\p{L}+)?|ribeira\s+(?:grande|brava|de\s+pena)|paredes\s+de\s+coura|reguengos\s+de\s+monsaraz|ferreira\s+do\s+(?:z[eê]zere|alentejo)|pa[cç]os\s+de\s+ferreira|freixo\s+de\s+espada|lagoa|serra\s+d[ae]\s+\p{L}+)(?!\p{L})/giu;

  /** @typedef {{t: string, n: string, i: number, f: number, cap: boolean, colado: boolean, frase: boolean}} Palavra */
  /** @returns {Palavra[]} */
  function palavras(texto) {
    const r = [];
    let fim = 0;
    for (const m of texto.matchAll(/\p{L}+(?:['’-]\p{L}+)*[ªº]?/gu)) {
      const entre = texto.slice(fim, m.index);
      const t = m[0];
      r.push({
        t, n: semAcentos(t).replace(/[ªº]/g, ''), i: m.index, f: m.index + t.length,
        cap: /^\p{Lu}/u.test(t),
        colado: r.length > 0 && /^(?:[ \t\u00a0]+|\.[ \t\u00a0]?)$/.test(entre) && (!entre.startsWith('.') || t.length > 0 && (r.at(-1).t.length === 1 || TITULOS.has(r.at(-1).n))),
        frase: r.length === 0 || /[.!?:;\n(]|[-–]\s/.test(entre) && !(TITULOS.has(r.at(-1).n) || r.at(-1).t.length === 1),
      });
      fim = m.index + t.length;
    }
    return r;
  }

  // Sem acentos, "março" ficaria igual a "Marco".
  const proprio = (p) => N.PROPRIOS.has(p.n) && !/^março$/i.test(p.t);
  const apelido = (p) => N.APELIDOS.has(p.n);

  /** @returns {Achado[]} */
  function nomes(original) {
    const texto = original.replace(TERRAS, (t) => '\u0000'.repeat(t.length));
    const ps = palavras(texto);
    const grito = ps.filter((p) => p.t.length > 2 && p.t === p.t.toUpperCase()).length > ps.length / 2;
    // "Com maiúscula" só diz alguma coisa num texto que também tem minúsculas.
    const destaca = (p) => p.cap && !grito && (p.t.length === 1 || p.t !== p.t.toUpperCase() || apelido(p) || proprio(p));
    const serve = (p) => (destaca(p) && !PARAR.has(p.n)) || proprio(p) || apelido(p);
    const r = [];
    for (let k = 0; k < ps.length; k++) {
      const p = ps[k];
      const antes = k ? ps[k - 1] : null;
      const titulo = !!antes && p.colado && TITULOS.has(antes.n) && (antes.n !== 'd' || antes.cap);
      const perto = !!antes && !/[.;\n]/.test(texto.slice(antes.f, p.i));
      const pista = perto && PISTAS.has(antes.n);
      if (antes && p.colado && SANTOS.has(antes.n) && antes.cap) continue;
      if (TITULOS.has(p.n) || LIGA.has(p.n) || PARAR.has(p.n) || (SANTOS.has(p.n) && p.cap)) continue;

      // Até onde vai o nome, a partir daqui.
      let fim = k;
      const partes = [p];
      for (let j = k + 1; j < ps.length && ps[j].colado; j++) {
        let q = j;
        while (q < ps.length && LIGA.has(ps[q].n) && ps[q].colado && q - j < 2) q++;
        if (q >= ps.length || !ps[q].colado || (q > j && ps[j].n === 'e' && !apelido(ps[q]))) break;
        if (!serve(ps[q]) || PARAR.has(ps[q].n) || TITULOS.has(ps[q].n)) break;
        if (!destaca(ps[q]) && destaca(p) && !grito) break;
        partes.push(ps[q]);
        fim = q;
        j = q;
      }
      const certo = proprio(p) && !N.AMBIGUOS.has(p.n);
      const junto = partes.length > 1;
      const conhecidos = partes.slice(1).some((x) => apelido(x) || proprio(x));
      let aceita;
      if (titulo) aceita = destaca(p) || proprio(p) || apelido(p);
      else if (certo) aceita = destaca(p) || grito || junto || p.t.length > 3;
      else if (proprio(p)) aceita = (junto && conhecidos) || (pista && (destaca(p) || grito) && !(FRACAS.has(antes.n) && antes.n !== 'com'));
      else if (apelido(p)) aceita = destaca(p) && ((junto && conhecidos && !p.frase) || (pista && !FRACAS.has(antes.n)));
      else aceita = destaca(p) && p.t.length > 2 && !p.frase && junto && conhecidos && partes.slice(1).every((x) => apelido(x) || proprio(x));
      if (!aceita) continue;
      r.push({ tipo: 'NOME', inicio: p.i, fim: ps[fim].f });
      k = fim;
    }
    return r;
  }

  const VIA = /(?<![\p{L}\d])(?:rua|r\.|avenida|av\.?|travessa|trav\.|tv\.?|pra[cç]a|p[cç]a?\.|praceta|pct\.?|largo|lg\.?|estrada|estr\.|alameda|al\.|beco|cal[cç]ada|quinta|urbaniza[cç][aã]o|urb\.?|bairro|b\.º|lugar|caminho|rotunda|via|azinhaga|impasse|rampa|ladeira|escadinhas|loteamento)[ \t]+/giu;
  const PORTA = /^\s*,?\s*(?:(?:n\.?\s?[ºo°]?\.?|n[uú]m(?:ero|\.)?|lote|lt\.?|porta|bloco|bl\.?|edif[ií]cio|km)\s*)?\d{1,4}(?:[.,]\d)?(?:\s?-?[A-Z](?![\p{L}]))?(?![\d/]|\s?(?:h|horas|€|euros|dias|anos)(?!\p{L}))/iu;
  const ANDAR = /^\s*[,-]?\s*(?:km\s*\d{1,3}(?:[.,]\d)?|(?:lote|lt\.?|bloco|bl\.?|porta|andar|fra[cç][aã]o|apt\.?o?|apartamento|casa|sala|loja)\s*\.?\s*(?:\d{1,3}\s?[A-Z]?|[A-Z])(?![\p{L}\d])|\d{1,2}\s?\.?\s?[ºª°o]?\.?\s*(?:andar\s*)?(?:esquerdo|esq|direito|dto|dt[ºo°]|drt|frente|frt|fte|tr[aá]s|[A-H](?!\p{L}))\.?|\d{1,2}\s?\.?[ºª°](?:\s*andar)?|r\/c(?:\s*(?:esq|dto|direito|esquerdo)\.?)?|r[eé]s[- ]do[- ]ch[aã]o|cave|(?:esq|dto|dt[ºo°]|frente|frt)\.?(?!\p{L}))/iu;
  const MORA = /(?<!\p{L})(?:mora|moro|morada|morador\p{L}*|resid\p{L}*|vive|vivo|habita|domic[ií]li\p{L}*|end(?:ere[cç]o|\.))\s*(?:fiscal|atual|nova|antiga)?\s*:?\s*(?:(?:na|no|em|é|agora|sozinh[oa]|a|para)\s+){0,2}$/iu;

  /** @returns {Achado[]} */
  function moradas(texto) {
    const r = [];
    const semMaiusculas = texto === texto.toLowerCase() || texto === texto.toUpperCase();
    for (const m of texto.matchAll(VIA)) {
      if (r.length && m.index < r.at(-1).fim) continue;
      const mora = MORA.test(texto.slice(0, m.index));
      let f = m.index + m[0].length;
      let nome = 0;
      let porta = null;
      for (let k = 0; k < 9; k++) {
        const resto = texto.slice(f);
        // "25 de Abril" é nome de rua, não número de porta.
        const data = nome === 0 && /^\d{1,2}\s+de\s+\p{L}+/iu.exec(resto);
        if (data) { f += data[0].length; nome++; continue; }
        porta = nome ? PORTA.exec(resto) : null;
        if (porta) break;
        const w = /^\s*(\p{L}[\p{L}'’-]*\.?|\d{1,2}(?=\s+de\s))/u.exec(resto);
        if (!w) break;
        const n = semAcentos(w[1]).replace('.', '');
        const liga = LIGA.has(n) || n === 'a' || n === 'o';
        if (!liga && !/^[\p{Lu}\d]/u.test(w[1]) && !semMaiusculas && !(mora && nome === 0)) break;
        if (!liga && /^(?:ate|dia|entre|por|para|com|em|no|na|as|desde|cortada|fechada|esta|e|foi|ou|que|sem|depois|perto)$/.test(n)) break;
        f += w[0].length;
        if (!liga) nome++;
      }
      if (!nome || (!porta && !mora)) continue;
      if (porta) f += porta[0].length;
      else f = m.index + texto.slice(m.index, f).replace(/(?:\s+(?:de|da|do|dos|das|e|a|o))+$/iu, '').length;
      for (let k = 0; k < 3; k++) {
        const a = ANDAR.exec(texto.slice(f));
        if (!a) break;
        f += a[0].length;
      }
      r.push({ tipo: 'MORADA', inicio: m.index, fim: f });
    }
    return r;
  }

  const CASA = String.raw`hospital|cl[ií]nica|centro\s+(?:de\s+sa[uú]de|hospitalar|social|paroquial|comercial|escolar|cl[ií]nico|de\s+dia|de\s+emprego|infantil)|u\.?s\.?f\.?|ucsp|escola|agrupamento(?:\s+de\s+escolas)?|col[eé]gio|externato|universidade|instituto|faculdade|c[aâ]mara\s+municipal|junta\s+de\s+freguesia|associa[cç][aã]o|funda[cç][aã]o|santa\s+casa\s+da\s+miseric[oó]rdia|miseric[oó]rdia|clube|sporting\s+clube|banco|farm[aá]cia|seguradora|lar|creche|jardim\s+de\s+inf[aâ]ncia|infant[aá]rio|sindicato|cooperativa|laborat[oó]rios?|tribunal|conservat[oó]ria|oficina|restaurante|padaria|transportadora|transportes|empresa|grupo|construtora|constru[cç][oõ]es|imobili[aá]ria|gr[aá]fica|sociedade|servi[cç]o\s+de\s+finan[cç]as|ordem\s+dos|rancho|bombeiros`;
  const ORG = new RegExp(String.raw`(?<![\p{L}\d])(?:${CASA})(?![\p{L}])`, 'giu');
  const GENERICO = new Set(('geral dia central publico publica privado privado basica secundaria primaria superior profissional municipal regional distrital universitario universitaria '
    + 'veterinaria dentaria medica voluntarios sanguineo alimentar online movel aberta aberto fechado etario sanguinea').split(' '));
  const FORMA = /((?:\p{Lu}[\p{L}\d'’&-]*|&|\d{1,4})(?:\s+(?:de|da|do|dos|das|e|&)(?=\s))*(?:\s+(?:\p{Lu}[\p{L}\d'’&-]*|&)(?:\s+(?:de|da|do|dos|das|e|&)(?=\s))*){0,6}),?\s+(?:Unipessoal,?\s+)?(?:L\.?da\.?|LDA\.?|Limitada|S\.A\.?|SA|S\.?G\.?P\.?S\.?|E\.P\.E\.?|EPE|C\.R\.L\.?|CRL|Unipessoal)(?![\p{L}])/gu;

  /** @returns {Achado[]} */
  function organizacoes(texto) {
    const r = [];
    for (const m of texto.matchAll(FORMA)) r.push({ tipo: 'ORGANIZACAO', inicio: m.index, fim: m.index + m[0].length });
    const semMaiusculas = texto === texto.toLowerCase();
    if (semMaiusculas) return r;
    const grito = texto === texto.toUpperCase();
    for (const m of texto.matchAll(ORG)) {
      let f = m.index + m[0].length;
      let bom = f;
      let proprias = 0;
      for (let k = 0; k < 9; k++) {
        const w = /^[ \t]+(?:([SD]\.)|(\p{L}[\p{L}\d'’-]*|\d{1,3}(?![\d/:h])))/u.exec(texto.slice(f));
        if (!w) break;
        const t = w[1] || w[2];
        const n = semAcentos(t);
        f += w[0].length;
        if (LIGA.has(n)) continue;
        if (!/^[\p{Lu}\d]/u.test(t) || (/^\d/.test(t) && !proprias) || PARAR.has(n) && !proprias || (grito && proprias > 1)) break;
        if (!GENERICO.has(n)) proprias++;
        bom = f;
      }
      if (proprias && !r.some((a) => a.inicio < bom && m.index < a.fim)) r.push({ tipo: 'ORGANIZACAO', inicio: m.index, fim: bom });
    }
    return r;
  }

  // ---------- tudo junto ----------

  // Cada achado é apagado do texto antes da procura seguinte, sem mudar as posições.
  /** @returns {Achado[]} */
  function encontrar(valor, formatos = false) {
    const texto = String(valor ?? '');
    if (texto.length <= PEDACO) return encontrarEm(texto, formatos);
    // Aos pedaços, para uma célula enorme não prender a página. Corta-se no fim de uma linha, de uma frase ou de uma palavra.
    const r = [];
    for (let i = 0; i < texto.length;) {
      let p = texto.slice(i, i + PEDACO);
      if (i + PEDACO < texto.length) {
        const corte = [p.lastIndexOf('\n'), p.lastIndexOf('. '), p.lastIndexOf(' ')].find((x) => x > PEDACO / 2);
        if (corte) p = p.slice(0, corte + 1);
      }
      for (const a of encontrarEm(p, formatos)) r.push({ tipo: a.tipo, inicio: a.inicio + i, fim: a.fim + i });
      i += p.length;
    }
    return r;
  }

  const PEDACO = 2000;
  /** @returns {Achado[]} */
  function encontrarEm(texto, formatos) {
    /** @type {Achado[]} */
    const r = [];
    const guardar = (/** @type {Achado} */ a) => {
      r.push(a);
      texto = texto.slice(0, a.inicio) + '\u0000'.repeat(a.fim - a.inicio) + texto.slice(a.fim);
    };
    if (texto.length < 2) return r;
    for (const [tipo, padrao, valida] of FORMATOS) {
      for (const m of texto.matchAll(padrao)) {
        const v = m.groups?.v ?? m[0];
        if (valida && !valida(v)) continue;
        const inicio = m.index + m[0].lastIndexOf(v);
        if (tipo === 'POSTAL' && REFERENCIA.test(texto.slice(0, inicio))) continue;
        guardar({ tipo, inicio, fim: inicio + v.length });
      }
    }
    if (!formatos && /\p{L}/u.test(texto)) for (const f of [moradas, organizacoes, nomes]) f(texto).forEach(guardar);
    return r.sort((a, b) => a.inicio - b.inicio);
  }

  // Colunas com poucas categorias entram nos ataques como estão: ali só se procuram formatos,
  // para não trocar um concelho por "[NOME]".
  const soFormatos = (c) => c.papel === 'qi';
  const procuravel = (c) => c.papel === 'outro' || c.papel === 'sensivel' || (c.papel === 'qi' && c.tipo === 'categoria');

  // A página volta a procurar a cada mudança. Guarda-se o que já se encontrou em cada coluna do ficheiro,
  // e desaparece com ele da memória.
  const feitos = new WeakMap();
  function achadosDe(linhas, coluna, formatos) {
    if (!feitos.has(linhas)) feitos.set(linhas, new Map());
    const chave = `${formatos ? 1 : 0}${coluna}`;
    const doFicheiro = feitos.get(linhas);
    if (!doFicheiro.has(chave)) {
      const porValor = new Map();
      for (const l of linhas) if (!porValor.has(l[coluna])) porValor.set(l[coluna], encontrar(l[coluna], formatos));
      doFicheiro.set(chave, porValor);
    }
    return doFicheiro.get(chave);
  }

  function procurar(linhas, colunas) {
    return colunas.filter(procuravel).map((c) => {
      const contagens = {};
      const porValor = achadosDe(linhas, c.coluna, soFormatos(c));
      for (const l of linhas) for (const a of porValor.get(l[c.coluna])) contagens[a.tipo] = (contagens[a.tipo] || 0) + 1;
      return { coluna: c.coluna, formatos: soFormatos(c), contagens: Object.fromEntries(Object.entries(contagens).sort()) };
    }).filter((x) => Object.keys(x.contagens).length).map(({ formatos, ...x }) => (formatos ? { ...x, formatos } : x));
  }

  const trocar = (valor, achados) => achados.reduceRight((t, a) => `${t.slice(0, a.inicio)}[${a.tipo}]${t.slice(a.fim)}`, String(valor ?? ''));

  // onde: nomes de colunas ou o que procurar() devolveu. quer: que tipos se tapam.
  function tapar(linhas, onde, quer = (_tipo) => true) {
    const planos = onde.map((a) => (typeof a === 'string' ? { coluna: a } : a)).map(({ coluna, formatos = false }) => {
      const novos = new Map();
      for (const [v, achados] of achadosDe(linhas, coluna, formatos)) novos.set(v, trocar(v, achados.filter((a) => quer(a.tipo))));
      return { coluna, novos };
    });
    return linhas.map((l) => {
      const nova = { ...l };
      for (const { coluna, novos } of planos) nova[coluna] = novos.get(l[coluna]);
      return nova;
    });
  }

  global.LetheTextoLivre = { encontrar, procurar, tapar };
})(typeof window !== 'undefined' ? window : globalThis);
