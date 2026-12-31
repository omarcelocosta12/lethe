/* LETHE — entrega ao utilizador um ficheiro criado no próprio browser. */
(function (global) {
  'use strict';

  async function texto(nome, conteudo, tipo) {
    const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    const a = document.createElement('a');
    a.href = url;
    a.download = nome;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }

  global.LetheDescarregar = { texto };
})(window);
