/* LETHE — perfis por área: o que costuma importar em ficheiros de saúde, recursos humanos,
   educação ou finanças. Só servem para dar dicas a quem confirma as colunas. Não classificam
   nada, não entram nos ataques e não mudam nenhum número. Funções puras, sem DOM. */
(function (global) {
  'use strict';

  // Começos de palavras de títulos que nessa área costumam ter este papel.
  const PERFIS = {
    saude: {
      qi: ['admiss', 'internamento', 'consulta', 'parto', 'obito', 'unidade', 'freguesia', 'altura', 'peso', 'admission', 'discharge', 'ward', 'height', 'weight', 'death'],
      sensivel: ['alergi', 'allerg', 'exame', 'exam', 'terap', 'therap', 'farmac', 'pharma', 'prescri', 'cirurg', 'surg', 'sintoma', 'symptom', 'vacin', 'vaccin', 'gravid', 'pregnan', 'incapac', 'disab', 'resultado', 'result'],
    },
    rh: {
      qi: ['cargo', 'funcao', 'categoria', 'departamento', 'equipa', 'admiss', 'antiguidade', 'habilit', 'turno', 'role', 'position', 'department', 'team', 'hire', 'seniority', 'grade'],
      sensivel: ['baixa', 'falta', 'ausencia', 'avaliacao', 'disciplin', 'premio', 'bonus', 'remunera', 'penhora', 'incapac', 'absence', 'leave', 'evaluation', 'performance', 'wage', 'pay', 'disab'],
    },
    educacao: {
      qi: ['turma', 'ano', 'curso', 'escola', 'naturalidade', 'agrupamento', 'class', 'year', 'course', 'school'],
      sensivel: ['nota', 'classificacao', 'media', 'retenc', 'falta', 'necessidade', 'apoio', 'escalao', 'bolsa', 'ocorrencia', 'disciplinar', 'grade', 'score', 'absence', 'support', 'scholarship', 'needs'],
    },
    financas: {
      qi: ['abertura', 'agencia', 'balcao', 'segmento', 'agregado', 'dependentes', 'empregador', 'branch', 'segment', 'household', 'employer', 'dependents', 'opening'],
      sensivel: ['saldo', 'rendimento', 'divida', 'credito', 'incumpri', 'montante', 'valor', 'patrimonio', 'penhora', 'movimento', 'rating', 'balance', 'income', 'debt', 'credit', 'default', 'amount', 'loan'],
    },
  };

  // Uma pista curta vale como palavra inteira: "ano" não pode apanhar "anotações".
  const bate = (w, pista) => (pista.length > 4 ? w.startsWith(pista) : w === pista || w === `${pista}s`);

  /* Colunas que ficaram como "outra informação" e que nesta área costumam ser outra coisa.
     Quem já escolheu o papel de uma coluna não volta a ser avisado. */
  function lembretes(perfil, colunas) {
    const p = PERFIS[perfil];
    if (!p) return [];
    return colunas.flatMap((c, i) => {
      if (c.papel !== 'outro' || c.revista) return [];
      const palavras = global.LetheClassificar.palavrasDe(c.coluna);
      const papel = ['sensivel', 'qi'].find((x) => p[x].some((pista) => palavras.some((w) => bate(w, pista))));
      return papel ? [{ indice: i, coluna: c.coluna, papel }] : [];
    });
  }

  global.LethePerfis = { NOMES: Object.keys(PERFIS), lembretes };
})(typeof window !== 'undefined' ? window : globalThis);
