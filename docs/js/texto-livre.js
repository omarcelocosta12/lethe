/* LETHE — dados pessoais escondidos no meio de texto, como um telefone nas observações.
   Encontra o que tem formato reconhecível. Nomes e moradas não se apanham assim. */
(function (global) {
  'use strict';

  const V = global.LetheValidators;
  // A ordem conta: um IBAN contém sequências que pareceriam um NIF ou um telefone.
  /** @type {[string, RegExp, (v: string) => boolean][]} */
  const PROCURAS = [
    ['EMAIL', /[\p{L}\d._%+-]+@[\p{L}\d-]+(?:\.[\p{L}\d-]+)+/gu, () => true],
    ['IBAN', /(?<![A-Z0-9])[A-Z]{2}\d{2}(?: ?[A-Z0-9]){11,30}(?![A-Z0-9])/g, (v) => V.validarIban(v)],
    ['TELEFONE', /(?<!\d)(?:(?:\+|00)351[ -]?)?9[1236]\d(?:[ -]?\d{3}){2}(?!\d)/g, () => true],
    ['NIF', /(?<!\d)[1235689]\d{2}(?: ?\d{3}){2}(?!\d)/g, (v) => V.validarNif(v)],
    ['TELEFONE', /(?<!\d)(?:(?:\+|00)351[ -]?)?2\d{2}(?:[ -]\d{3}){2}(?!\d)/g, () => true],
  ];

  function trocar(texto, aoEncontrar) {
    let r = String(texto ?? '');
    for (const [tipo, padrao, valida] of PROCURAS) {
      r = r.replace(padrao, (v) => {
        if (!valida(v)) return v;
        aoEncontrar(tipo);
        return `[${tipo}]`;
      });
    }
    return r;
  }

  function procurar(linhas, colunas) {
    return colunas
      .filter((c) => c.papel === 'outro' || c.papel === 'sensivel' || (c.papel === 'qi' && c.tipo === 'categoria'))
      .map(({ coluna }) => {
        const contagens = {};
        for (const l of linhas) trocar(l[coluna], (tipo) => { contagens[tipo] = (contagens[tipo] || 0) + 1; });
        return { coluna, contagens: Object.fromEntries(Object.entries(contagens).sort()) };
      })
      .filter((x) => Object.keys(x.contagens).length);
  }

  function tapar(linhas, nomes) {
    return linhas.map((l) => {
      const nova = { ...l };
      for (const c of nomes) nova[c] = trocar(l[c], () => {});
      return nova;
    });
  }

  global.LetheTextoLivre = { procurar, tapar };
})(typeof window !== 'undefined' ? window : globalThis);
