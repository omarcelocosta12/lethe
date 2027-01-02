"""Leitura de CSV tolerante às convenções portuguesas comuns: separador ';'
(exportações do Excel em PT-PT) em vez de ',', e codificações que não são
UTF-8 (cp1252/latin-1), incluindo UTF-8 com BOM.

Não trata a vírgula decimal: todas as colunas são lidas como texto (dtype=str)
para não perder zeros à esquerda em NIFs, códigos postais ou IBANs, e para não
deixar o pandas inferir tipos numéricos de forma arriscada.
"""

from __future__ import annotations

import codecs
import csv
import io
import re
from dataclasses import dataclass
from pathlib import Path

import pandas as pd

ENCODINGS_A_TENTAR = ("utf-8-sig", "cp1252", "latin-1")


@dataclass
class LeituraCSV:
    dataframe: pd.DataFrame
    encoding: str
    delimitador: str


class CSVInvalidoError(ValueError):
    """O ficheiro não se consegue ler com segurança. A mensagem nunca inclui conteúdo."""


def _detetar_encoding(dados: bytes) -> tuple[str, str]:
    """Devolve (encoding, texto) para o primeiro encoding que lê o ficheiro inteiro.

    Ler só o início enganava: um acento cortado ao meio, ou o primeiro acento
    mais à frente, fazia escolher a codificação errada.
    """
    if dados.startswith((codecs.BOM_UTF16_LE, codecs.BOM_UTF16_BE)):
        try:
            return "utf-16", dados.decode("utf-16")
        except UnicodeDecodeError:
            raise CSVInvalidoError("O ficheiro parece UTF-16 mas está danificado.") from None
    if b"\0" in dados:
        raise CSVInvalidoError("O ficheiro não é de texto. Guarda-o como CSV e tenta outra vez.")
    for encoding in ENCODINGS_A_TENTAR:
        try:
            return encoding, dados.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise AssertionError("latin-1 lê qualquer sequência de bytes")


def _detetar_delimitador(texto: str) -> str:
    """O separador mais frequente na linha de títulos, fora de aspas. Em empate, ';'."""
    contagem = {";": 0, ",": 0, "\t": 0}
    entre_aspas = False
    for ch in texto:
        if ch == '"':
            entre_aspas = not entre_aspas
        elif entre_aspas:
            continue
        elif ch in "\r\n":
            break
        elif ch in contagem:
            contagem[ch] += 1
    return max(contagem, key=contagem.__getitem__)


def _confirmar_aspas(texto: str, delimitador: str) -> None:
    """Umas aspas mal fechadas engolem os registos seguintes: recusa em vez de ler mal."""
    leitor = csv.reader(io.StringIO(texto, newline=""), delimiter=delimitador, strict=True)
    antes = 0
    try:
        for _ in leitor:
            antes = leitor.line_num
    except csv.Error:
        raise CSVInvalidoError(f"Não foi possível ler a linha {antes + 1}: confirma se as aspas fecham bem.") from None


def ler_csv(path: str | Path) -> LeituraCSV:
    path = Path(path)
    if not path.exists():
        raise FileNotFoundError(f"Ficheiro não encontrado: {path}")

    encoding, texto = _detetar_encoding(path.read_bytes())
    delimitador = _detetar_delimitador(texto)
    _confirmar_aspas(texto, delimitador)
    try:
        dataframe = pd.read_csv(
            io.StringIO(texto, newline=""),
            sep=delimitador,
            dtype=str,
            keep_default_na=False,
            na_values=[""],
        )
    except pd.errors.EmptyDataError:
        raise CSVInvalidoError("O ficheiro está vazio.") from None
    except pd.errors.ParserError:
        raise CSVInvalidoError("Há linhas com mais campos do que a linha de títulos.") from None
    return LeituraCSV(dataframe=dataframe, encoding=encoding, delimitador=delimitador)


def neutralizar_formula(valor: object) -> object:
    """Evita que o Excel execute como fórmula um valor começado por = + - @.

    Números e telefones ficam como estão. É a mesma regra de docs/js/csv.js.
    """
    if not isinstance(valor, str) or not re.match(r"[=+\-@＝＋－＠\t\r\n]", valor) or re.fullmatch(r"[+-]?[\d\s.,]+", valor):
        return valor
    return f"'{valor}"


def escrever_csv(dataframe: pd.DataFrame, path: str | Path, delimitador: str = ";") -> None:
    seguro = dataframe.map(neutralizar_formula).rename(columns=neutralizar_formula)
    seguro.to_csv(Path(path), sep=delimitador, encoding="utf-8-sig", index=False)
