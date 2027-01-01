"""Deteção de colunas candidatas a NIF, IBAN, e-mail e telefone.

Isto NUNCA é uma garantia: é uma sugestão para confirmação humana. Nomes e
moradas não são cobertos (precisam de reconhecimento de texto livre, fora
do âmbito desta fase). Uma coluna sem sugestão não significa "sem dados
pessoais" — só significa que nenhum destes quatro padrões bateu certo.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

import pandas as pd

TAMANHO_AMOSTRA_OMISSAO = 500

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_TELEFONE_PT_RE = re.compile(r"^(?:\+351|00351)?(2\d{8}|9\d{8})$")
_IBAN_FORMATO_RE = re.compile(r"^[A-Z]{2}\d{2}[A-Z0-9]+$")

_PISTAS_NOME_COLUNA = {
    "nif": ["nif", "contribuinte", "n_contribuinte", "numero_fiscal", "tax_id"],
    "email": ["email", "e-mail", "correio_eletronico", "mail"],
    "iban": ["iban", "conta_bancaria", "numero_conta"],
    "telefone": ["telefone", "telemovel", "tlm", "tlf", "phone", "contacto"],
}


def validar_nif(valor: str) -> bool:
    """Valida o dígito de controlo do NIF português (módulo 11).

    Aceita só os nove dígitos, sem espaços nem outros caracteres.
    """
    digitos = re.sub(r"\D", "", valor or "")
    if len(digitos) != 9 or digitos[0] == "0":
        return False
    total = sum(int(d) * peso for d, peso in zip(digitos[:8], range(9, 1, -1)))
    resto = total % 11
    digito_controlo = 0 if resto < 2 else 11 - resto
    return digito_controlo == int(digitos[8])


def validar_iban(valor: str) -> bool:
    """Valida um IBAN pelo algoritmo módulo 97 (ISO 7064), para qualquer país."""
    iban = re.sub(r"\s", "", valor or "").upper()
    if not _IBAN_FORMATO_RE.match(iban) or len(iban) < 15:
        return False
    rearranjado = iban[4:] + iban[:4]
    try:
        convertido = "".join(str(int(ch, 36)) for ch in rearranjado)
    except ValueError:
        return False
    return int(convertido) % 97 == 1


def validar_email(valor: str) -> bool:
    return bool(_EMAIL_RE.match((valor or "").strip()))


def validar_telefone_pt(valor: str) -> bool:
    sem_espacos = re.sub(r"[\s-]", "", valor or "")
    return bool(_TELEFONE_PT_RE.match(sem_espacos))


_VALIDADORES = {
    "NIF": validar_nif,
    "IBAN": validar_iban,
    "EMAIL": validar_email,
    "TELEFONE": validar_telefone_pt,
}


@dataclass
class SugestaoColuna:
    coluna: str
    tipo_sugerido: str | None
    confianca: float
    pista_pelo_nome: bool
    amostra_total: int
    amostra_valida: int

    def __str__(self) -> str:  # pragma: no cover - só para apresentação em CLI
        if self.tipo_sugerido is None:
            return f"{self.coluna}: sem sugestão"
        return (
            f"{self.coluna}: {self.tipo_sugerido} "
            f"(confiança {self.confianca:.0%}, "
            f"{self.amostra_valida}/{self.amostra_total} valores na amostra"
            + (", nome da coluna sugere isto)" if self.pista_pelo_nome else ")")
        )


def _tem_pista_pelo_nome(nome_coluna: str, tipo: str) -> bool:
    nome = nome_coluna.strip().lower()
    return any(pista in nome for pista in _PISTAS_NOME_COLUNA[tipo.lower()])


def _taxa_de_acerto(serie: pd.Series, validador, amostra: int) -> tuple[int, int]:
    valores = serie.dropna().astype(str)
    valores = valores[valores.str.strip() != ""]
    if len(valores) > amostra:
        valores = valores.sample(amostra, random_state=0)
    total = len(valores)
    if total == 0:
        return 0, 0
    validos = sum(1 for v in valores if validador(v))
    return validos, total


def sugerir_coluna(serie: pd.Series, nome_coluna: str, amostra: int = TAMANHO_AMOSTRA_OMISSAO) -> SugestaoColuna:
    melhor_tipo = None
    melhor_confianca = 0.0
    melhor_validos = 0
    melhor_total = 0

    for tipo, validador in _VALIDADORES.items():
        validos, total = _taxa_de_acerto(serie, validador, amostra)
        confianca = (validos / total) if total else 0.0
        pista = _tem_pista_pelo_nome(nome_coluna, tipo)

        # O nome da coluna só desempata ou reforça; nunca inventa deteção
        # sem nenhum valor válido na amostra.
        if confianca > melhor_confianca or (pista and confianca >= 0.1 and melhor_tipo is None):
            melhor_tipo, melhor_confianca = tipo, confianca
            melhor_validos, melhor_total = validos, total

    limiar = 0.5
    if melhor_tipo is not None and melhor_confianca < limiar:
        pista = _tem_pista_pelo_nome(nome_coluna, melhor_tipo)
        if not (pista and melhor_confianca >= 0.1):
            melhor_tipo = None

    return SugestaoColuna(
        coluna=nome_coluna,
        tipo_sugerido=melhor_tipo,
        confianca=melhor_confianca,
        pista_pelo_nome=_tem_pista_pelo_nome(nome_coluna, melhor_tipo) if melhor_tipo else False,
        amostra_total=melhor_total,
        amostra_valida=melhor_validos,
    )


def sugerir_colunas(dataframe: pd.DataFrame, amostra: int = TAMANHO_AMOSTRA_OMISSAO) -> list[SugestaoColuna]:
    return [sugerir_coluna(dataframe[coluna], coluna, amostra) for coluna in dataframe.columns]
