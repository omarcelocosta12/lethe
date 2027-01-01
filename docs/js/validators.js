/* LETHE — validadores de dados pessoais (NIF, IBAN, email, telefone).
   Espelha, em JavaScript, a lógica já testada em src/lethe/detection.py. */
(function (global) {
  'use strict';

  function validarNif(valorBruto) {
    const digitos = String(valorBruto == null ? '' : valorBruto).replace(/\D/g, '');
    if (digitos.length !== 9 || digitos[0] === '0') return false;
    const pesos = [9, 8, 7, 6, 5, 4, 3, 2];
    let soma = 0;
    for (let i = 0; i < 8; i++) soma += Number(digitos[i]) * pesos[i];
    const resto = soma % 11;
    const digitoEsperado = resto < 2 ? 0 : 11 - resto;
    return digitoEsperado === Number(digitos[8]);
  }

  function validarIban(valorBruto) {
    const valor = String(valorBruto == null ? '' : valorBruto).replace(/\s+/g, '').toUpperCase();
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(valor)) return false;
    if (valor.length < 15) return false;
    const rearranjado = valor.slice(4) + valor.slice(0, 4);
    let convertido = '';
    for (const ch of rearranjado) {
      if (ch >= '0' && ch <= '9') convertido += ch;
      else convertido += (ch.charCodeAt(0) - 55).toString();
    }
    let resto = 0;
    for (let i = 0; i < convertido.length; i += 7) {
      const bloco = String(resto) + convertido.slice(i, i + 7);
      resto = Number(bloco) % 97;
    }
    return resto === 1;
  }

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  function validarEmail(valorBruto) {
    const valor = String(valorBruto == null ? '' : valorBruto).trim();
    return EMAIL_RE.test(valor);
  }

  const TELEFONE_RE = /^(?:\+351|00351)?(2\d{8}|9\d{8})$/;
  function validarTelefone(valorBruto) {
    const valor = String(valorBruto == null ? '' : valorBruto).replace(/[\s-]+/g, '');
    return TELEFONE_RE.test(valor);
  }

  const VALIDADORES = { NIF: validarNif, IBAN: validarIban, EMAIL: validarEmail, TELEFONE: validarTelefone };

  const PISTAS_NOME_COLUNA = {
    NIF: ['nif', 'contribuinte'],
    EMAIL: ['email', 'e-mail', 'correio_eletronico', 'correio'],
    IBAN: ['iban', 'conta_bancaria', 'conta'],
    TELEFONE: ['telefone', 'telemovel', 'tlm', 'tlf', 'phone', 'contacto'],
  };

  function normalizar(texto) {
    return String(texto).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function temPista(nomeColuna, tipo) {
    const nome = normalizar(nomeColuna);
    return PISTAS_NOME_COLUNA[tipo].some((p) => nome.includes(p));
  }

  function taxaDeAcerto(valores, validador, amostraMax) {
    let total = 0;
    let validos = 0;
    for (const v of valores) {
      if (v === null || v === undefined || String(v).trim() === '') continue;
      total++;
      if (validador(v)) validos++;
      if (total >= amostraMax) break;
    }
    return { validos, total };
  }

  function sugerirColuna(nomeColuna, valores, amostraMax) {
    amostraMax = amostraMax || 500;
    let melhor = null;
    for (const tipo of Object.keys(VALIDADORES)) {
      const { validos, total } = taxaDeAcerto(valores, VALIDADORES[tipo], amostraMax);
      const confianca = total > 0 ? validos / total : 0;
      const pista = temPista(nomeColuna, tipo);
      const limiar = pista ? 0.1 : 0.5;
      if (confianca > 0 && confianca >= limiar) {
        if (!melhor || confianca > melhor.confianca) {
          melhor = { coluna: nomeColuna, tipo, confianca, pista, amostraTotal: total, amostraValida: validos };
        }
      }
    }
    return melhor;
  }

  function sugerirColunas(headers, rows, amostraMax) {
    const resultados = {};
    for (const col of headers) {
      const valores = rows.map((r) => r[col]);
      resultados[col] = sugerirColuna(col, valores, amostraMax);
    }
    return resultados;
  }

  global.LetheValidators = {
    validarNif,
    validarIban,
    validarEmail,
    validarTelefone,
    sugerirColuna,
    sugerirColunas,
    TIPOS: Object.keys(VALIDADORES),
  };
})(typeof window !== 'undefined' ? window : globalThis);
