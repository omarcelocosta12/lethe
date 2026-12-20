"""Geradores de valores sintéticos *mas estruturalmente válidos* (checksum
correto) para usar nos testes e no ficheiro de exemplo do README. Nunca
dados reais."""

from __future__ import annotations


def gerar_nif(oito_digitos: str) -> str:
    """Recebe 8 dígitos e devolve um NIF de 9 dígitos com o dígito de
    controlo correto (módulo 11), independentemente de corresponder a uma
    categoria real de NIF."""
    assert len(oito_digitos) == 8 and oito_digitos.isdigit()
    total = sum(int(d) * peso for d, peso in zip(oito_digitos, range(9, 1, -1)))
    resto = total % 11
    digito_controlo = 0 if resto < 2 else 11 - resto
    return oito_digitos + str(digito_controlo)


def gerar_iban_pt(nib_21_digitos: str) -> str:
    """Recebe 21 dígitos (o NIB) e devolve um IBAN português PT50 + NIB com
    os dois dígitos de controlo do IBAN corretos (módulo 97)."""
    assert len(nib_21_digitos) == 21 and nib_21_digitos.isdigit()
    pais = "PT"
    temporario = nib_21_digitos + pais + "00"
    convertido = "".join(str(int(ch, 36)) for ch in temporario)
    resto = int(convertido) % 97
    digitos_controlo = 98 - resto
    return f"{pais}{digitos_controlo:02d}{nib_21_digitos}"
