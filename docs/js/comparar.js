/* LETHE — comparação entre o ficheiro original e o corrigido: o que se fez, o que mudou
   em cada ataque, o que ainda falha e quanto detalhe se perdeu. Funções puras, sem DOM.
   Só junta o que LetheAnalise mediu nos dois ficheiros, e leva nomes de colunas e
   contagens, nunca valores. Descer uma contagem não prova que o ficheiro é anónimo. */
(function (global) {
  'use strict';

  const { NAO_TESTADO } = global.LetheAtaques;

  function transformacoesDe(d) {
    const t = [];
    for (const c of d.colunas) {
      if (c.papel === 'direto' && c.tratamento === 'pseudonimizar') t.push({ codigo: 'pseudonimo', coluna: c.coluna });
      else if (c.papel === 'direto' || c.papel === 'retirar' || (c.papel === 'qi' && c.nivel === 'removida')) t.push({ codigo: 'retirada', coluna: c.coluna });
      else if (c.papel === 'qi' && c.nivel !== 'original') t.push({ codigo: 'nivel', coluna: c.coluna, tipo: c.tipo, nivel: c.nivel });
    }
    if (d.tapado?.length) t.push({ codigo: 'texto', colunas: d.tapado });
    if (d.organizacoes?.length) t.push({ codigo: 'organizacoes', colunas: d.organizacoes });
    if (d.tirarIlegiveis) t.push({ codigo: 'ilegiveis' });
    if (d.minimo > 1) t.push({ codigo: 'minimo', minimo: d.minimo });
    if (d.tirarUnicos) t.push({ codigo: 'unicos' });
    return t;
  }

  function mudancaDe(a, b) {
    if (a.estado === NAO_TESTADO || b.estado === NAO_TESTADO) return 'sem_comparacao';
    if (a.n === b.n) return 'igual';
    return b.n < a.n ? 'desceu' : 'subiu';
  }

  function medidasDe(antes, depois) {
    const par = (medida, ler, extra) => {
      const [a, b] = [ler(antes), ler(depois)];
      return { medida, ...extra, antes: a, depois: b, mudanca: mudancaDe(a, b) };
    };
    const casos = (x, n) => ({ estado: x.estado, n, total: x.testadas });
    const inferir = antes.inferencias.length
      // Cada coluna sensível compara-se consigo própria: a pior de antes pode não ser a pior de depois.
      ? antes.inferencias.map(({ coluna }) => par('inferir', (r) => {
        const i = r.inferencias.find((x) => x.coluna === coluna);
        return casos(i, i.reveladas);
      }, { coluna }))
      : [par('inferir', (r) => casos(r.inferir, r.inferir.reveladas))];
    return [
      par('isolar', (r) => casos(r.isolar, r.isolar.unicas)),
      par('isolar_todas', (r) => casos(r.isolarTodas, r.isolarTodas.unicas)),
      par('ligar', (r) => casos(r.ligar, r.ligar.ligacoes.length)),
      ...inferir,
    ];
  }

  // Em que tamanho de grupo está cada registo: sozinho, com 2 a 4 pessoas, ou com 5 ou mais.
  const gruposDe = ({ isolar }) => ({
    sos: isolar.unicas, pequenos: isolar.emGruposPequenos - isolar.unicas,
    maiores: isolar.testadas - isolar.emGruposPequenos, por_testar: isolar.excluidas,
  });

  /* antes, depois: o que LetheAnalise.analisar devolveu; resumoAntes, resumoDepois: de
     LethePainel.resumir; tapado, organizacoes: colunas com esses dados tapados no texto. */
  function comparar(d) {
    const saem = d.colunas.filter((c) => c.papel === 'retirar' || (c.papel === 'direto' && c.tratamento !== 'pseudonimizar') || (c.papel === 'qi' && c.nivel === 'removida'));
    return {
      transformacoes: transformacoesDe(d),
      medidas: medidasDe(d.antes, d.depois),
      vulnerabilidades: { antes: d.resumoAntes.vulnerabilidades.length, depois: d.resumoDepois.vulnerabilidades.length },
      restam: d.resumoDepois.vulnerabilidades,
      registos: { antes: d.registos, depois: d.depois.mantidos.length },
      colunas: { antes: d.colunas.length, depois: d.colunas.length - saem.length },
      grupos: { antes: gruposDe(d.antes), depois: gruposDe(d.depois) },
    };
  }

  global.LetheComparar = { comparar };
})(typeof window !== 'undefined' ? window : globalThis);
