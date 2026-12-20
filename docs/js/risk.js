/* LETHE — k-anonimato e l-diversity.
   Espelha, em JavaScript, a lógica já testada em src/lethe/risk.py (que por sua
   vez usa o pyCANON na versão CLI). Mesmo cálculo: agrupar por quase-identificadores,
   k = tamanho do grupo mais pequeno, l = menor número de valores sensíveis distintos
   dentro de um grupo. */
(function (global) {
  'use strict';

  function medirRisco(rows, quasiIdentificadores, atributoSensivel) {
    const grupos = new Map();
    for (const row of rows) {
      const chave = quasiIdentificadores.map((c) => String(row[c] == null ? '' : row[c])).join('\u0001');
      if (!grupos.has(chave)) grupos.set(chave, []);
      grupos.get(chave).push(row);
    }
    let k = Infinity;
    for (const grupo of grupos.values()) k = Math.min(k, grupo.length);
    if (!isFinite(k)) k = 0;

    let l = null;
    if (atributoSensivel) {
      l = Infinity;
      for (const grupo of grupos.values()) {
        const distintos = new Set(grupo.map((r) => String(r[atributoSensivel] == null ? '' : r[atributoSensivel])));
        l = Math.min(l, distintos.size);
      }
      if (!isFinite(l)) l = 0;
    }
    return {
      k,
      l,
      numeroLinhas: rows.length,
      numeroGrupos: grupos.size,
      quasiIdentificadores,
      atributoSensivel: atributoSensivel || null,
    };
  }

  function resumoRisco(resultado) {
    const linhas = [];
    linhas.push(
      `k-anonimato = ${resultado.k} (o grupo mais pequeno de registos indistinguíveis entre si tem ${resultado.k} linha(s))`
    );
    if (resultado.k <= 1) {
      linhas.push(
        'Aviso: k=1 significa que há pelo menos um registo identificável de forma direta a partir destes quase-identificadores.'
      );
    }
    if (resultado.atributoSensivel) {
      linhas.push(
        `l-diversity = ${resultado.l} (dentro do grupo mais homogéneo, há ${resultado.l} valor(es) distinto(s) de '${resultado.atributoSensivel}')`
      );
      if (resultado.l <= 1) {
        linhas.push(
          'Aviso: l=1 significa que existe pelo menos um grupo onde todos os registos partilham o mesmo valor sensível (risco de ataque de homogeneidade), mesmo que o k-anonimato pareça aceitável.'
        );
      }
    } else {
      linhas.push('l-diversity não foi calculado (nenhum atributo sensível indicado).');
    }
    return linhas.join('\n');
  }

  global.LetheRisk = { medirRisco, resumoRisco };
})(typeof window !== 'undefined' ? window : globalThis);
