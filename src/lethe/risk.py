"""Medição do risco de reidentificação: k-anonimato e l-diversity.

Usa o pyCANON (https://github.com/IFCA-Advanced-Computing/pyCANON) para as
métricas em si — não há motivo para reimplementar algo já publicado e
revisto. O valor do LETHE aqui é só ligar isto ao resto do fluxo e explicar
o resultado em PT-PT.

Aviso importante, para o relatório nunca esquecer: k-anonimato sozinho não
chega. É vulnerável a ataques de homogeneidade (todos os registos de um
grupo partilham o mesmo valor sensível) e a ataques de conhecimento prévio.
Por isso o risco inclui sempre l-diversity quando há um atributo sensível
declarado.
"""

from __future__ import annotations

from dataclasses import dataclass

import pandas as pd
from pycanon.anonymity import k_anonymity, l_diversity


@dataclass
class ResultadoRisco:
    quasi_identificadores: list[str]
    atributo_sensivel: str | None
    k: int
    l: int | None
    numero_linhas: int
    linhas_por_testar: int = 0

    def resumo(self) -> str:
        linhas = [
            f"k-anonimato = {self.k} "
            f"(o grupo mais pequeno de registos indistinguíveis entre si tem {self.k} linha(s))"
        ]
        if self.linhas_por_testar:
            linhas.append(
                f"Inconclusivo: {self.linhas_por_testar} de {self.numero_linhas} linha(s) "
                "ficaram por testar, por terem quase-identificadores vazios. Podem expor alguém."
            )
        if self.k <= 1:
            linhas.append(
                "Aviso: k=1 significa que há pelo menos um registo único nos "
                "quase-identificadores escolhidos — identificável de forma direta."
            )
        if self.l is not None:
            linhas.append(
                f"l-diversity = {self.l} "
                f"(dentro do grupo mais homogéneo, há {self.l} valor(es) distinto(s) "
                f"de '{self.atributo_sensivel}')"
            )
            if self.l <= 1:
                linhas.append(
                    "Aviso: l=1 significa que existe pelo menos um grupo onde todos "
                    "os registos partilham o mesmo valor sensível (risco de ataque "
                    "de homogeneidade), mesmo que o k-anonimato pareça aceitável."
                )
        else:
            linhas.append(
                "l-diversity não calculado: declara um atributo sensível "
                "(--sensivel) para avaliar o risco de ataque de homogeneidade."
            )
        return "\n".join(linhas)


def medir_risco(
    dataframe: pd.DataFrame,
    quasi_identificadores: list[str],
    atributo_sensivel: str | None = None,
) -> ResultadoRisco:
    em_falta = [c for c in quasi_identificadores if c not in dataframe.columns]
    if em_falta:
        raise KeyError(f"Quase-identificadores inexistentes no ficheiro: {em_falta}")
    if atributo_sensivel is not None and atributo_sensivel not in dataframe.columns:
        raise KeyError(f"Atributo sensível inexistente no ficheiro: {atributo_sensivel}")

    # O pyCANON ignora sem avisar as linhas com um quase-identificador vazio.
    por_testar = int(dataframe[quasi_identificadores].isna().any(axis=1).sum())
    if por_testar == len(dataframe):
        raise ValueError("Não testado: nenhuma linha tem todos os quase-identificadores preenchidos.")

    k = k_anonymity(dataframe, quasi_identificadores)
    l = None
    if atributo_sensivel is not None:
        l = l_diversity(dataframe, quasi_identificadores, [atributo_sensivel])

    return ResultadoRisco(
        quasi_identificadores=quasi_identificadores,
        atributo_sensivel=atributo_sensivel,
        k=k,
        l=l,
        numero_linhas=len(dataframe),
        linhas_por_testar=por_testar,
    )
