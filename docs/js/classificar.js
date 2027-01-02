/* LETHE — o que parece ser cada coluna, com que confiança e porquê. Funções puras, sem DOM.

   A confiança é uma regra e não uma probabilidade:
     alta   o título e os valores concordam, ou os valores bastam (dígito de controlo);
     media  só há um sinal, e nada o contradiz;
     baixa  os sinais são fracos ou contradizem-se: alguém tem de rever.
   Os motivos levam códigos e proporções, nunca valores do ficheiro. */
(function (global) {
  'use strict';

  const G = global.LetheGeneralizar;

  const PISTAS = {
    direto: ['apelido', 'surname', 'username', 'morada', 'address', 'endereco', 'rua', 'street', 'niss', 'passaporte', 'passport', 'matricula', 'cc',
      'nif', 'contribuinte', 'iban', 'email', 'mail', 'telefone', 'telemovel', 'tlm', 'tlf', 'phone'],
    sensivel: ['diagn', 'doenca', 'disease', 'saude', 'health', 'medic', 'salario', 'salary', 'vencimento', 'relig', 'sindic', 'union', 'politic', 'etnia', 'ethnic', 'orientacao'],
    qi: ['nasc', 'birth', 'idade', 'age', 'sexo', 'sex', 'genero', 'gender', 'postal', 'zip', 'postcode', 'concelho', 'distrito', 'freguesia', 'localidade', 'cidade', 'city', 'profissao', 'job', 'nacionalidade', 'nationality', 'civil'],
    nome: ['nome', 'name', 'id'],
  };
  // Pistas curtas só contam como palavra inteira: "id" não pode apanhar "idade".
  const INTEIRAS = new Set(['id', 'cc', 'age', 'sex', 'job', 'zip', 'name', 'rua', 'nif', 'mail']);
  // O nome ou o número de uma destas coisas não é o de uma pessoa.
  const COISAS = new Set(['produto', 'product', 'artigo', 'item', 'empresa', 'company', 'escola', 'school', 'curso', 'course', 'disciplina', 'loja', 'store',
    'marca', 'brand', 'projeto', 'project', 'campanha', 'campaign', 'servico', 'service', 'departamento', 'department', 'hospital', 'banco', 'bank',
    'medicamento', 'ficheiro', 'file', 'evento', 'event', 'categoria', 'category']);
  const PESSOAS = new Set(['cliente', 'utente', 'doente', 'paciente', 'titular', 'medico', 'medica', 'funcionario', 'funcionaria', 'colaborador', 'colaboradora',
    'empregado', 'empregada', 'trabalhador', 'trabalhadora', 'aluno', 'aluna', 'professor', 'professora', 'socio', 'socia', 'utilizador', 'pessoa',
    'customer', 'client', 'patient', 'employee', 'user', 'student', 'teacher', 'member', 'person', 'doctor']);
  const NUMERACAO = new Set(['id', 'numero', 'num', 'nr', 'no', 'n', 'codigo', 'cod', 'ref', 'referencia', 'number', 'code', 'key']);
  const LIGACOES = new Set(['', 'de', 'do', 'da', 'of', 'the', 'o', 'a']);
  const SIM_OU_NAO = new Set(['sim', 'nao', 's', 'n', 'yes', 'no', 'y', 'true', 'false', 'verdadeiro', 'falso', '0', '1']);

  // "CustomerID" e "IDUtente" separam-se tal como "customer_id".
  const palavrasDe = (coluna) => G.normalizarTexto(String(coluna)
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')).split(/[^a-z]+/);

  function temPista(palavras, papel) {
    return PISTAS[papel].some((p) => palavras.some((w) => (INTEIRAS.has(p) ? w === p : w.startsWith(p))));
  }

  const AMOSTRA = 2000;
  // Até AMOSTRA valores preenchidos. Chega para decidir e não pesa em ficheiros grandes.
  function preenchidos(coluna, linhas, maximo = AMOSTRA) {
    const r = [];
    for (const l of linhas) {
      const v = String(l[coluna] ?? '').trim();
      if (v !== '') r.push(v);
      if (r.length >= maximo) break;
    }
    return r;
  }

  const parteDe = (valores, teste) => (valores.length ? valores.filter(teste).length / valores.length : 0);
  const pareceNome = (v) => /^\p{Lu}[\p{L}.'-]*(?: [\p{L}.'-]+)+$/u.test(v);

  // O título da coluna diz que identifica uma pessoa, e os valores não o desmentem.
  // Devolve o tipo de sinal: 'dado' (morada, telefone), 'nome', 'codigo', 'id' ou null.
  function sinalDireto(palavras, p) {
    if (p.simOuNao) return null;
    if (temPista(palavras, 'direto')) return 'dado';
    const dePessoa = palavras.some((w) => PESSOAS.has(w)) && palavras.every((w) => PESSOAS.has(w) || NUMERACAO.has(w) || LIGACOES.has(w));
    if (dePessoa && palavras.some((w) => NUMERACAO.has(w))) return 'codigo';
    if (temPista(palavras, 'nome') && !palavras.some((w) => COISAS.has(w)) && !temPista(palavras, 'qi')) return palavras.includes('id') ? 'id' : 'nome';
    if (!dePessoa) return null;
    // Só "cliente" tanto pode ser quem é como que tipo de cliente é: decidem os valores.
    if (p.nomes >= 0.5) return 'nome';
    return p.diferentes > 10 || p.diferentes >= p.n / 2 ? 'codigo' : null;
  }

  function tipoDe(coluna, linhas) {
    const valores = preenchidos(coluna, linhas, 500);
    const quase = (teste) => valores.length > 0 && valores.filter(teste).length / valores.length >= 0.8;
    if (quase((v) => G.lerData(v))) return 'data';
    if (quase((v) => /^\s*\d{4}-\d{3}\s*$/.test(v))) return 'postal';
    if (/postal|postcode|zip/.test(G.normalizarTexto(coluna)) && quase((v) => G.generalizarValor(v, 'postal', '4'))) return 'postal';
    if (quase((v) => G.generalizarValor(v, 'numero', 'original') !== null)) return 'numero';
    return 'categoria';
  }

  // Termos que, como valor, revelam dados das categorias especiais do artigo 9.º do RGPD.
  // Só o início do valor tem de coincidir: "diabetes tipo 2" conta.
  const TERMOS = ['asma', 'asthma', 'diabet', 'hipertens', 'hypertens', 'enxaqueca', 'migraine', 'anemia', 'anaemia', 'cancro', 'cancer', 'tumor', 'carcinoma', 'leucemia',
    'leukaemia', 'leukemia', 'depress', 'ansiedade', 'anxiety', 'esquizofren', 'schizophren', 'bipolar', 'epileps', 'demencia', 'dementia', 'alzheimer', 'parkinson', 'hiv', 'vih',
    'hepatit', 'tubercul', 'gripe', 'influenza', 'pneumonia', 'bronquit', 'bronchit', 'artrit', 'arthrit', 'artrose', 'avc', 'enfarte', 'obesidade', 'obesity', 'gravidez', 'pregnan',
    'alergi', 'allerg', 'catolic', 'catholic', 'protestant', 'evangelic', 'muculman', 'muslim', 'islam', 'judeu', 'judaic', 'jewish', 'hindu', 'budis', 'buddhis', 'ateu', 'atheis',
    'agnostic', 'ortodox', 'heterossex', 'homossex', 'bissex', 'heterosex', 'homosex', 'bisex', 'gay', 'lesbica', 'lesbian', 'cigan', 'roma people', 'caucasian', 'sindicalizad'];
  const eTermo = (v) => { const t = G.normalizarTexto(v); return TERMOS.some((x) => t.startsWith(x)); };
  const DINHEIRO = /^(salario|salary|vencimento)/;

  // Tudo o que os valores dizem, sem olhar para o título.
  function perfil(coluna, linhas) {
    const valores = preenchidos(coluna, linhas);
    const normais = valores.map(G.normalizarTexto);
    const diferentes = new Set(normais).size;
    return {
      n: valores.length,
      diferentes,
      variedade: valores.length ? diferentes / valores.length : 0,
      simOuNao: valores.length > 0 && normais.every((v) => SIM_OU_NAO.has(v)),
      nomes: parteDe(valores, pareceNome),
      termos: parteDe(valores, eTermo),
      idades: parteDe(valores, (v) => /^\d{1,3}$/.test(v) && Number(v) <= 120),
      comprimento: valores.length ? valores.reduce((s, v) => s + v.length, 0) / valores.length : 0,
    };
  }

  // O título sugere um dado sensível. Os valores podem sê-lo? Um salário é um número; uma
  // doença ou uma religião repete-se entre pessoas ou é um texto. Um código que nunca se
  // repete, como o número da apólice de saúde, não é.
  function valoresSensiveis(palavras, tipo, p) {
    if (p.n === 0) return false;
    if (tipo === 'numero' && palavras.some((w) => DINHEIRO.test(w))) return true;
    return p.n < 10 || p.variedade <= 0.5 || p.comprimento >= 20;
  }

  /** @returns {{confianca: string, motivos: {codigo: string, tipo?: string, parte?: number}[], potencial?: boolean}} */
  function confiancaDireto(detecao, sinal, palavras, p) {
    if (detecao) {
      const { tipo, confianca: parte } = detecao;
      const controlo = tipo === 'NIF' || tipo === 'IBAN';
      /** @type {{codigo: string, tipo?: string, parte?: number}[]} */
      const motivos = [{ codigo: controlo ? 'controlo' : 'formato', tipo, parte }];
      if (detecao.pista) motivos.unshift({ codigo: 'titulo_direto' });
      if (parte < 0.5) return { confianca: 'baixa', motivos };
      return { confianca: parte >= 0.9 && (tipo !== 'TELEFONE' || detecao.pista) ? 'alta' : 'media', motivos };
    }
    if (sinal === 'codigo') return { confianca: 'media', motivos: [{ codigo: 'codigo_pessoa' }], potencial: true };
    if (sinal === 'id') return { confianca: 'baixa', motivos: [{ codigo: 'so_id' }], potencial: true };
    if (sinal === 'nome') {
      const motivos = [{ codigo: 'titulo_direto' }];
      if (p.nomes >= 0.8) return { confianca: 'alta', motivos: [...motivos, { codigo: 'parecem_nomes', parte: p.nomes }] };
      return { confianca: 'media', motivos };
    }
    // O título promete um NIF ou um email e quase nenhum valor o é.
    /** @type {[string, RegExp][]} */
    const esperados = [['NIF', /^(nif$|contribuinte)/], ['IBAN', /^iban/], ['EMAIL', /^(email|mail$)/], ['TELEFONE', /^(telefone|telemovel|tlm|tlf|phone)/]];
    const prometido = esperados.find(([, padrao]) => palavras.some((w) => padrao.test(w)));
    if (prometido && p.n) return { confianca: 'baixa', motivos: [{ codigo: 'titulo_direto' }, { codigo: 'controlo_falha', tipo: prometido[0] }] };
    return { confianca: 'media', motivos: [{ codigo: 'titulo_direto' }] };
  }

  function confiancaQi(palavras, tipo, p) {
    const comTitulo = temPista(palavras, 'qi');
    const valores = tipo === 'data' || tipo === 'postal' ? { codigo: `valores_${tipo}` } : null;
    if (!comTitulo) return { confianca: 'media', motivos: [valores] };
    const motivos = [{ codigo: 'titulo_qi' }];
    const tem = (padrao) => palavras.some((w) => padrao.test(w));
    const [espera, cumpre, motivo] = tem(/^(nasc|birth)/) ? [true, tipo === 'data' || tipo === 'numero', valores]
      : tem(/^(postal|postcode|zip$)/) ? [true, tipo === 'postal', valores]
        : tem(/^(idade|age$)/) ? [true, p.idades >= 0.9, { codigo: 'valores_idade' }]
          : tem(/^(sexo|sex$|genero|gender)/) ? [true, p.diferentes <= 6, { codigo: 'poucos_valores' }]
            : [false, false, null];
    if (!espera) return { confianca: 'media', motivos: valores ? [...motivos, valores] : motivos };
    if (!cumpre) return { confianca: 'baixa', motivos: [...motivos, { codigo: 'valores_inesperados' }] };
    return { confianca: 'alta', motivos: motivo ? [...motivos, motivo] : motivos };
  }

  function decidir(coluna, linhas, detecao) {
    const tipo = tipoDe(coluna, linhas);
    const palavras = palavrasDe(coluna);
    const p = perfil(coluna, linhas);
    const resposta = (papel, { confianca, motivos, potencial = false }) => ({ papel, tipo, confianca, motivos, potencial });

    const sinal = tipo === 'data' || tipo === 'postal' ? null : sinalDireto(palavras, p);
    if (detecao || sinal) return resposta('direto', confiancaDireto(detecao, sinal, palavras, p));

    // Uma data de diagnóstico ou de vencimento não diz qual é o diagnóstico nem o salário.
    const tituloSensivel = temPista(palavras, 'sensivel') && tipo !== 'data';
    const comTermos = p.termos >= 0.5;
    const termos = { codigo: 'termos_sensiveis', parte: p.termos };
    if (tituloSensivel && comTermos) return resposta('sensivel', { confianca: 'alta', motivos: [{ codigo: 'titulo_sensivel' }, termos] });
    if (comTermos) return resposta('sensivel', { confianca: 'media', motivos: [termos] });
    if (tituloSensivel && valoresSensiveis(palavras, tipo, p)) {
      return resposta('sensivel', { confianca: 'media', motivos: [{ codigo: 'titulo_sensivel' }, { codigo: 'valores_plausiveis' }] });
    }
    if (tituloSensivel) return resposta('outro', { confianca: 'baixa', motivos: [{ codigo: 'sensivel_sem_valores' }] });

    if (temPista(palavras, 'qi') || tipo === 'data' || tipo === 'postal') return resposta('qi', confiancaQi(palavras, tipo, p));

    if (p.n === 0) return resposta('outro', { confianca: 'media', motivos: [{ codigo: 'vazia' }] });
    if (p.simOuNao) return resposta('outro', { confianca: 'media', motivos: [{ codigo: 'sim_ou_nao' }] });
    if (p.n >= 10 && p.variedade >= 0.9) return resposta('outro', { confianca: 'baixa', motivos: [{ codigo: 'quase_unica', parte: p.variedade }], potencial: true });
    return resposta('outro', { confianca: 'media', motivos: [{ codigo: 'sem_sinais' }] });
  }

  function classificar(cabecalhos, linhas) {
    const detecoes = global.LetheValidators.sugerirColunas(cabecalhos, linhas);
    return cabecalhos.map((coluna) => ({
      coluna, detecao: detecoes[coluna], ...decidir(coluna, linhas, detecoes[coluna]),
      nivel: 'original', tratamento: 'retirar',
    }));
  }

  // A coluna que diz de quem é cada registo, se houver sinais de que alguém tem vários.
  // Um nome repetido pode ser de duas pessoas, por isso só serve à falta de melhor.
  function sugerirPessoa(colunas, linhas) {
    const ORDEM = ['NIF', 'pessoa', 'EMAIL', 'IBAN', 'outro', 'nome'];
    const candidatas = colunas.filter((c) => c.papel === 'direto').flatMap((c) => {
      const palavras = palavrasDe(c.coluna);
      const tipo = c.detecao?.tipo;
      // Uma família partilha a morada e o telefone.
      if (tipo === 'TELEFONE' || palavras.some((w) => /^(morada|address|endereco|rua|street|tele|tl[mf]|phone)/.test(w))) return [];
      if (tipo) return [{ coluna: c.coluna, ordem: ORDEM.indexOf(tipo) }];
      if (palavras.some((w) => /^(nome|name|apelido|surname)/.test(w))) return [{ coluna: c.coluna, ordem: ORDEM.indexOf('nome') }];
      const dePessoa = palavras.some((w) => PESSOAS.has(w) || /^(niss|passaporte|passport|nif|contribuinte|cc)$/.test(w));
      return [{ coluna: c.coluna, ordem: ORDEM.indexOf(dePessoa ? 'pessoa' : 'outro') }];
    }).sort((a, b) => a.ordem - b.ordem);
    const repete = ({ coluna }) => {
      const valores = preenchidos(coluna, linhas, Infinity).map(G.normalizarTexto);
      return new Set(valores).size < valores.length;
    };
    const fortes = candidatas.filter((c) => c.ordem < ORDEM.indexOf('outro'));
    const melhor = (fortes.length ? fortes : candidatas).find(repete);
    return melhor ? melhor.coluna : null;
  }

  global.LetheClassificar = { classificar, sugerirPessoa, palavrasDe };
})(typeof window !== 'undefined' ? window : globalThis);
