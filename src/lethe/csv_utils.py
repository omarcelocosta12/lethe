"""Leitura de CSV tolerante às convenções portuguesas comuns: separador ';'
(exportações do Excel em PT-PT) em vez de ',', e codificações que não são
UTF-8 (cp1252/latin-1), incluindo UTF-8 com BOM.

Não trata a vírgula decimal: todas as colunas são lidas como texto (dtype=str)
para não perder zeros à esquerda em NIFs, códigos postais ou IBANs, e para não
deixar o pandas inferir tipos numéricos de forma arriscada.
"""

from __future__ import annotations

import csv
from dataclasses import dataclass
from pathlib import Path

import pandas as pd

ENCODINGS_A_TENTAR = ("utf-8-sig", "cp1252", "latin-1")


@dataclass
class LeituraCSV:
    dataframe: pd.DataFrame
    encoding: str
    delimitador: str


def _detetar_encoding(path: Path) -> tuple[str, str]:
    """Devolve (encoding, amostra_de_texto) para o primeiro encoding que
    consegue decodificar os primeiros bytes do ficheiro sem erro."""
    dados = path.read_bytes()[:8192]
    for encoding in ENCODINGS_A_TENTAR:
        try:
            amostra = dados.decode(encoding)
            return encoding, amostra
        except UnicodeDecodeError:
            continue
    raise ValueError(
        f"Não foi possível determinar a codificação de {path}. "
        f"Tentei: {', '.join(ENCODINGS_A_TENTAR)}."
    )


def _detetar_delimitador(amostra: str) -> str:
    try:
        dialect = csv.Sniffer().sniff(amostra, delimiters=";,\t")
        return dialect.delimiter
    except csv.Error:
        # Heurística de recurso: em ficheiros PT-PT o ';' é mais comum que ','
        return ";" if amostra.count(";") >= amostra.count(",") else ","


def ler_csv(path: str | Path) -> LeituraCSV:
    path = Path(path)
    if not path.exists():
        raise FileNotFoundError(f"Ficheiro não encontrado: {path}")

    encoding, amostra = _detetar_encoding(path)
    delimitador = _detetar_delimitador(amostra)

    dataframe = pd.read_csv(
        path,
        sep=delimitador,
        encoding=encoding,
        dtype=str,
        keep_default_na=False,
        na_values=[""],
    )
    return LeituraCSV(dataframe=dataframe, encoding=encoding, delimitador=delimitador)


def escrever_csv(dataframe: pd.DataFrame, path: str | Path, delimitador: str = ";") -> None:
    path = Path(path)
    dataframe.to_csv(path, sep=delimitador, encoding="utf-8-sig", index=False)
