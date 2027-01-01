"""Geração do relatório em PT-PT. HTML simples, sem dependências extra
(sem Jinja2) — o volume de conteúdo não justifica um motor de templates.

O relatório nunca mostra valores reais das colunas, só contagens, nomes de
colunas e as métricas de risco.
"""

from __future__ import annotations

from datetime import datetime, timezone
from html import escape

from . import __version__
from .detection import SugestaoColuna
from .risk import ResultadoRisco

_AVISO_ENQUADRAMENTO = (
    "Este relatório descreve o que a ferramenta observou e o que fez. "
    "Pseudonimizar não é anonimizar: com os identificadores trocados por "
    "pseudónimos, os dados continuam, em princípio, a ser dados pessoais "
    "para efeitos do RGPD, e partilhá-los continua a precisar de base "
    "legal. O k-anonimato e o l-diversity medem risco de reidentificação, "
    "não provam anonimização. Nada aqui substitui aconselhamento jurídico."
)


def _tabela_sugestoes(sugestoes: list[SugestaoColuna]) -> str:
    linhas = []
    for s in sugestoes:
        tipo = s.tipo_sugerido or "—"
        pista = "sim" if s.pista_pelo_nome else "não"
        linhas.append(
            "<tr>"
            f"<td>{escape(s.coluna)}</td>"
            f"<td>{escape(tipo)}</td>"
            f"<td>{s.confianca:.0%}</td>"
            f"<td>{s.amostra_valida}/{s.amostra_total}</td>"
            f"<td>{pista}</td>"
            "</tr>"
        )
    return "\n".join(linhas)


def gerar_relatorio_html(
    nome_ficheiro: str,
    sugestoes: list[SugestaoColuna] | None = None,
    risco: ResultadoRisco | None = None,
) -> str:
    agora = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    secao_sugestoes = ""
    if sugestoes is not None:
        secao_sugestoes = f"""
        <h2>Colunas candidatas a dados pessoais</h2>
        <table>
          <thead>
            <tr><th>Coluna</th><th>Tipo sugerido</th><th>Confiança</th>
                <th>Amostra válida</th><th>Nome sugere</th></tr>
          </thead>
          <tbody>
            {_tabela_sugestoes(sugestoes)}
          </tbody>
        </table>
        <p class="nota">Confirma cada sugestão antes de pseudonimizar. Nomes
        e moradas em texto livre não são detetados nesta fase.</p>
        """

    secao_risco = ""
    if risco is not None:
        resumo_html = escape(risco.resumo()).replace("\n", "<br>")
        secao_risco = f"""
        <h2>Risco de reidentificação</h2>
        <p><strong>Linhas analisadas:</strong> {risco.numero_linhas}</p>
        <p><strong>Quase-identificadores:</strong> {escape(', '.join(risco.quasi_identificadores))}</p>
        <p>{resumo_html}</p>
        """

    return f"""<!DOCTYPE html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<title>LETHE — relatório de {escape(nome_ficheiro)}</title>
<style>
  body {{ font-family: sans-serif; max-width: 860px; margin: 2rem auto; color: #1a1a1a; }}
  h1 {{ font-size: 1.4rem; }}
  h2 {{ font-size: 1.1rem; margin-top: 2rem; border-bottom: 1px solid #ddd; padding-bottom: .3rem; }}
  table {{ border-collapse: collapse; width: 100%; font-size: .9rem; }}
  th, td {{ border: 1px solid #ddd; padding: .4rem .6rem; text-align: left; }}
  th {{ background: #f5f5f5; }}
  .aviso {{ background: #fff6e5; border: 1px solid #e8c468; padding: .8rem 1rem; border-radius: 6px; font-size: .9rem; }}
  .nota {{ font-size: .85rem; color: #555; }}
  .rodape {{ font-size: .8rem; color: #777; margin-top: 2rem; }}
</style>
</head>
<body>
  <h1>LETHE — relatório de {escape(nome_ficheiro)}</h1>
  <div class="aviso">{_AVISO_ENQUADRAMENTO}</div>
  {secao_sugestoes}
  {secao_risco}
  <p class="rodape">Gerado em {agora} · LETHE v{__version__}</p>
</body>
</html>
"""
