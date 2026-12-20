"""Pseudonimização determinista por HMAC-SHA256.

A chave nunca vive no ficheiro de dados nem é passada como argumento de
linha de comandos (apareceria na lista de processos do sistema): vem de um
ficheiro com permissões restritas ou de uma variável de ambiente.

Os pseudónimos são opacos por omissão (ex.: "NIF_3f9a1c2b8e4d5a10"),
propositadamente, para não gerar, por coincidência, um NIF ou IBAN
sintético que corresponda a uma pessoa real com dígito de controlo válido.

Importante: pseudonimizar reduz o risco de reidentificação, mas os dados
pseudonimizados continuam a ser dados pessoais nos termos do RGPD — ver o
aviso no README.
"""

from __future__ import annotations

import hashlib
import hmac
import os
import stat
from pathlib import Path

import pandas as pd

VARIAVEL_AMBIENTE_CHAVE = "LETHE_KEY"
TAMANHO_TOKEN = 16  # caracteres hexadecimais


class ChaveInseguraError(RuntimeError):
    pass


class ChaveNaoEncontradaError(RuntimeError):
    pass


def carregar_chave(ficheiro_chave: str | Path | None = None) -> bytes:
    """Carrega a chave de um ficheiro (recomendado) ou da variável de
    ambiente LETHE_KEY. Recusa um ficheiro de chave legível por outros
    utilizadores do sistema (quando o sistema operativo suporta permissões
    POSIX)."""
    if ficheiro_chave is not None:
        caminho = Path(ficheiro_chave)
        if not caminho.exists():
            raise ChaveNaoEncontradaError(f"Ficheiro de chave não encontrado: {caminho}")

        modo = caminho.stat().st_mode
        permissoes_de_grupo_ou_outros = modo & (stat.S_IRWXG | stat.S_IRWXO)
        if os.name == "posix" and permissoes_de_grupo_ou_outros:
            raise ChaveInseguraError(
                f"{caminho} tem permissões demasiado abertas. "
                f"Corrige com: chmod 600 {caminho}"
            )

        conteudo = caminho.read_bytes().strip()
        if not conteudo:
            raise ChaveNaoEncontradaError(f"Ficheiro de chave vazio: {caminho}")
        return conteudo

    valor_env = os.environ.get(VARIAVEL_AMBIENTE_CHAVE)
    if valor_env:
        return valor_env.encode("utf-8")

    raise ChaveNaoEncontradaError(
        "Nenhuma chave encontrada. Define a variável de ambiente "
        f"{VARIAVEL_AMBIENTE_CHAVE} ou usa --chave-ficheiro."
    )


def pseudonimizar_valor(valor: str, chave: bytes, tipo: str) -> str:
    valor_normalizado = (valor or "").strip()
    digest = hmac.new(chave, valor_normalizado.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{tipo.upper()}_{digest[:TAMANHO_TOKEN]}"


def pseudonimizar_coluna(serie: pd.Series, chave: bytes, tipo: str) -> pd.Series:
    def _aplicar(valor):
        if pd.isna(valor) or str(valor).strip() == "":
            return valor
        return pseudonimizar_valor(str(valor), chave, tipo)

    return serie.map(_aplicar)


def pseudonimizar_dataframe(
    dataframe: pd.DataFrame, colunas_para_tipo: dict[str, str], chave: bytes
) -> tuple[pd.DataFrame, dict[str, int]]:
    """Devolve (novo_dataframe, contagens) — as contagens nunca incluem os
    valores originais, só o número de valores pseudonimizados por coluna."""
    resultado = dataframe.copy()
    contagens: dict[str, int] = {}
    for coluna, tipo in colunas_para_tipo.items():
        if coluna not in resultado.columns:
            raise KeyError(f"Coluna '{coluna}' não existe no ficheiro.")
        antes_vazios = resultado[coluna].isna() | (resultado[coluna].astype(str).str.strip() == "")
        resultado[coluna] = pseudonimizar_coluna(resultado[coluna], chave, tipo)
        contagens[coluna] = int((~antes_vazios).sum())
    return resultado, contagens
