/* LETHE — pseudonimização determinística por HMAC-SHA256, via Web Crypto.
   Espelha, em JavaScript, a lógica já testada em src/lethe/pseudonymize.py.
   A chave nunca sai desta página: fica só em memória, durante a sessão. */
(function (global) {
  'use strict';

  const TAMANHO_TOKEN = 16;

  function paraBytes(chaveTexto) {
    return new TextEncoder().encode(chaveTexto);
  }

  async function hmacHex(chaveBytes, mensagem) {
    const chave = await crypto.subtle.importKey('raw', chaveBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const assinatura = await crypto.subtle.sign('HMAC', chave, new TextEncoder().encode(mensagem));
    return [...new Uint8Array(assinatura)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function pseudonimizarValor(chaveBytes, valor, tipo) {
    const hex = await hmacHex(chaveBytes, String(valor).trim());
    return `${tipo.toUpperCase()}_${hex.slice(0, TAMANHO_TOKEN)}`;
  }

  async function pseudonimizarColuna(chaveBytes, valores, tipo) {
    const resultado = [];
    let contagem = 0;
    for (const v of valores) {
      if (v === null || v === undefined || String(v).trim() === '') {
        resultado.push(v == null ? '' : v);
        continue;
      }
      resultado.push(await pseudonimizarValor(chaveBytes, v, tipo));
      contagem++;
    }
    return { valores: resultado, contagem };
  }

  function gerarChaveAleatoria(tamanhoBytes) {
    tamanhoBytes = tamanhoBytes || 32;
    const bytes = new Uint8Array(tamanhoBytes);
    crypto.getRandomValues(bytes);
    return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  global.LetheCrypto = { paraBytes, hmacHex, pseudonimizarValor, pseudonimizarColuna, gerarChaveAleatoria };
})(typeof window !== 'undefined' ? window : globalThis);
