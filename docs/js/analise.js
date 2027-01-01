/* LETHE — análise de um ficheiro qualquer: que papel tem cada coluna, o que os três
   ataques conseguem e como fica o ficheiro corrigido. Funções puras, sem DOM.

   Papéis: direto (identifica sozinho), qi (ajuda a identificar), sensivel,
   outro (fica no ficheiro) e retirar (sai do ficheiro). */
(function (global) {
  'use strict';

  const G = global.LetheGeneralizar;
  const A = global.LetheAtaques;
  const VAZIO = '(vazio)';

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

  const preenchidos = (coluna, linhas) => linhas.map((l) => String(l[coluna] ?? '').trim()).filter((v) => v !== '');

  // O nome da coluna diz que identifica uma pessoa, e os valores não o desmentem.
  function pareceDireto(palavras, coluna, linhas) {
    const valores = preenchidos(coluna, linhas).slice(0, 500);
    if (valores.length && valores.every((v) => SIM_OU_NAO.has(G.normalizarTexto(v)))) return false;
    if (temPista(palavras, 'direto')) return true;
    if (temPista(palavras, 'nome') && !palavras.some((w) => COISAS.has(w)) && !temPista(palavras, 'qi')) return true;
    if (!palavras.some((w) => PESSOAS.has(w)) || !palavras.every((w) => PESSOAS.has(w) || NUMERACAO.has(w) || LIGACOES.has(w))) return false;
    if (palavras.some((w) => NUMERACAO.has(w))) return true;
    // Só "cliente" tanto pode ser quem é como que tipo de cliente é: decidem os valores.
    const diferentes = new Set(valores).size;
    const nomes = valores.filter((v) => /^\p{Lu}[\p{L}.'-]*(?: [\p{L}.'-]+)+$/u.test(v)).length;
    return diferentes > 10 || diferentes >= valores.length / 2 || nomes >= valores.length / 2;
  }

  function tipoDe(coluna, linhas) {
    const valores = linhas.map((l) => l[coluna]).filter((v) => String(v ?? '').trim() !== '').slice(0, 500);
    const quase = (teste) => valores.length > 0 && valores.filter(teste).length / valores.length >= 0.8;
    if (quase((v) => G.lerData(v))) return 'data';
    if (quase((v) => /^\s*\d{4}-\d{3}\s*$/.test(v))) return 'postal';
    if (/postal|postcode|zip/.test(G.normalizarTexto(coluna)) && quase((v) => G.generalizarValor(v, 'postal', '4'))) return 'postal';
    if (quase((v) => G.generalizarValor(v, 'numero', 'original') !== null)) return 'numero';
    return 'categoria';
  }

  function classificar(cabecalhos, linhas) {
    const detecoes = global.LetheValidators.sugerirColunas(cabecalhos, linhas);
    return cabecalhos.map((coluna) => {
      const tipo = tipoDe(coluna, linhas);
      const detecao = detecoes[coluna];
      const palavras = palavrasDe(coluna);
      let papel = 'outro';
      if (detecao || (tipo !== 'data' && tipo !== 'postal' && pareceDireto(palavras, coluna, linhas))) papel = 'direto';
      // Uma data de diagnóstico ou de vencimento não diz qual é o diagnóstico nem o salário.
      else if (temPista(palavras, 'sensivel') && tipo !== 'data') papel = 'sensivel';
      else if (temPista(palavras, 'qi') || tipo === 'data' || tipo === 'postal') papel = 'qi';
      return { coluna, detecao, papel, tipo, nivel: 'original', tratamento: 'retirar' };
    });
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
      const valores = preenchidos(coluna, linhas).map(G.normalizarTexto);
      return new Set(valores).size < valores.length;
    };
    const fortes = candidatas.filter((c) => c.ordem < ORDEM.indexOf('outro'));
    const melhor = (fortes.length ? fortes : candidatas).find(repete);
    return melhor ? melhor.coluna : null;
  }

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
    const config = Object.fromEntries(qis.map((c) => [c.coluna, { tipo: c.tipo, nivel: c.nivel }]));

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
    // Registos sem identificador contam como uma só pessoa: assim nunca fingem ser várias.
    const pessoas = pessoa === null ? null : linhas.map((l) => G.normalizarTexto(l[pessoa]) || VAZIO);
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

    let inferir = { ...A.inferir([], [], null), coluna: null };
    if (!semQi) {
      for (const { coluna, tipo } of sensiveis) {
        const numero = tipo === 'numero' ? G.lerNumero : null;
        const r = { ...comDuvida(A.inferir(a, nomesQi, coluna, A.LIMIAR, completo, { numero, quem })), coluna };
        if (inferir.coluna === null || r.reveladas > inferir.reveladas) inferir = r;
      }
    }
    return {
      mantidos: a.map((l) => posicao.get(l)),
      isolar, isolarTodas, ligar, inferir, porTestar, sequencia,
      pessoas: pessoas ? new Set(a.map((l) => quem(l))).size : null,
      estadoIsolar: isolarTodas.estado === A.CONSEGUIDO ? A.CONSEGUIDO : isolar.estado,
      distintos: Object.fromEntries(nomesQi.map((c) => [c, new Set(a.map((l) => l[c])).size])),
    };
  }

  function exportar(linhas, colunas, mantidos, pseudonimos) {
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
      return G.generalizarValor(bruto, c.tipo, c.nivel) ?? '';
    };
    return {
      headers: ficam.map((c) => c.coluna),
      rows: mantidos.map((i) => Object.fromEntries(ficam.map((c) => [c.coluna, valor(c, i)]))),
    };
  }

  global.LetheAnalise = { classificar, sugerirPessoa, analisar, exportar };
})(typeof window !== 'undefined' ? window : globalThis);
