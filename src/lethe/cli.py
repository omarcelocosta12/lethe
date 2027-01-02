"""CLI do LETHE, construída com Typer.

Comandos:
  lethe scan <ficheiro.csv>
  lethe pseudonymize <ficheiro.csv> --col nif:NIF --col email:EMAIL -o saida.csv
  lethe risk <ficheiro.csv> --qi codigo_postal --qi idade_faixa --sensivel diagnostico
  lethe report <ficheiro.csv> [--qi ... --sensivel ...] -o relatorio.html
"""

from __future__ import annotations

from pathlib import Path
from typing import Optional

import typer

from . import csv_utils, detection, report, risk
from . import pseudonymize as pseudonymize_mod

app = typer.Typer(
    help="LETHE: deteção de dados pessoais em CSV, pseudonimização por HMAC "
    "e medição de risco de reidentificação.",
    no_args_is_help=True,
)

TIPOS_ACEITES = {"NIF", "IBAN", "EMAIL", "TELEFONE"}


def _ler(ficheiro: Path) -> csv_utils.LeituraCSV:
    try:
        return csv_utils.ler_csv(ficheiro)
    except csv_utils.CSVInvalidoError as erro:
        typer.secho(str(erro), fg=typer.colors.RED)
        raise typer.Exit(code=1)


def _recusar_original(ficheiro: Path, saida: Path) -> None:
    """O ficheiro original nunca se altera, nem através de outro nome para ele."""
    if saida.exists() and saida.samefile(ficheiro):
        typer.secho("A saída é o próprio ficheiro original. Escolhe outro nome em --saida.", fg=typer.colors.RED)
        raise typer.Exit(code=1)


@app.command(name="scan")
def scan_cmd(
    ficheiro: Path = typer.Argument(..., exists=True, help="CSV a analisar."),
    amostra: int = typer.Option(
        detection.TAMANHO_AMOSTRA_OMISSAO, help="Máximo de valores por coluna a verificar."
    ),
) -> None:
    """Sugere colunas candidatas a NIF, IBAN, e-mail ou telefone. Não altera o ficheiro."""
    leitura = _ler(ficheiro)
    sugestoes = detection.sugerir_colunas(leitura.dataframe, amostra=amostra)

    typer.echo(f"Ficheiro: {ficheiro}  ({leitura.encoding}, separador '{leitura.delimitador}')")
    typer.echo(f"{len(leitura.dataframe)} linhas, {len(leitura.dataframe.columns)} colunas.\n")
    for s in sugestoes:
        typer.echo(str(s))

    typer.echo(
        "\nIsto é uma sugestão, não uma garantia. Confirma cada coluna antes "
        "de pseudonimizar — e lembra-te que nomes e moradas em texto livre "
        "não são detetados nesta fase."
    )


@app.command(name="pseudonymize")
def pseudonymize_cmd(
    ficheiro: Path = typer.Argument(..., exists=True, help="CSV a pseudonimizar."),
    col: list[str] = typer.Option(
        ...,
        "--col",
        help="Coluna e tipo no formato nome:TIPO (ex.: --col nif:NIF). "
        "Repete para várias colunas. Tipos aceites: NIF, IBAN, EMAIL, TELEFONE.",
    ),
    saida: Path = typer.Option(..., "-o", "--saida", help="Caminho do CSV pseudonimizado."),
    chave_ficheiro: Optional[Path] = typer.Option(
        None,
        "--chave-ficheiro",
        help=f"Ficheiro com a chave (alternativa a definir a variável de "
        f"ambiente {pseudonymize_mod.VARIAVEL_AMBIENTE_CHAVE}).",
    ),
) -> None:
    """Troca os valores das colunas indicadas por pseudónimos determinísticos (HMAC-SHA256)."""
    _recusar_original(ficheiro, saida)
    try:
        chave = pseudonymize_mod.carregar_chave(chave_ficheiro)
    except (pseudonymize_mod.ChaveNaoEncontradaError, pseudonymize_mod.ChaveInseguraError) as erro:
        typer.secho(str(erro), fg=typer.colors.RED)
        raise typer.Exit(code=1)

    mapa_colunas: dict[str, str] = {}
    for entrada in col:
        if ":" not in entrada:
            typer.secho(f"Formato inválido em --col '{entrada}', esperado nome:TIPO.", fg=typer.colors.RED)
            raise typer.Exit(code=1)
        nome, tipo = entrada.split(":", 1)
        mapa_colunas[nome.strip()] = tipo.strip().upper()

    tipos_invalidos = [t for t in mapa_colunas.values() if t not in TIPOS_ACEITES]
    if tipos_invalidos:
        typer.secho(f"Tipos desconhecidos: {tipos_invalidos}. Aceites: {sorted(TIPOS_ACEITES)}", fg=typer.colors.RED)
        raise typer.Exit(code=1)

    leitura = _ler(ficheiro)
    try:
        resultado, contagens = pseudonymize_mod.pseudonimizar_dataframe(leitura.dataframe, mapa_colunas, chave)
    except KeyError as erro:
        typer.secho(str(erro), fg=typer.colors.RED)
        raise typer.Exit(code=1)

    csv_utils.escrever_csv(resultado, saida, delimitador=leitura.delimitador)

    typer.echo(f"Escrito: {saida}")
    for coluna, n in contagens.items():
        typer.echo(f"  {coluna}: {n} valor(es) pseudonimizado(s)")
    typer.echo(
        "\nLembra-te: a mesma chave em vários ficheiros permite ligá-los entre "
        "si pelo mesmo pseudónimo. Usa uma chave por conjunto de dados, salvo "
        "se precisares mesmo de cruzar os dois."
    )


@app.command(name="risk")
def risk_cmd(
    ficheiro: Path = typer.Argument(..., exists=True, help="CSV a avaliar."),
    qi: list[str] = typer.Option(..., "--qi", help="Coluna quase-identificadora. Repete para várias."),
    sensivel: Optional[str] = typer.Option(
        None, "--sensivel", help="Atributo sensível, para calcular l-diversity."
    ),
) -> None:
    """Calcula k-anonimato (e l-diversity, se indicares --sensivel)."""
    leitura = _ler(ficheiro)
    try:
        resultado = risk.medir_risco(leitura.dataframe, list(qi), sensivel)
    except (KeyError, ValueError) as erro:
        typer.secho(str(erro), fg=typer.colors.RED)
        raise typer.Exit(code=1)

    typer.echo(resultado.resumo())


@app.command(name="report")
def report_cmd(
    ficheiro: Path = typer.Argument(..., exists=True, help="CSV a analisar."),
    saida: Path = typer.Option(Path("relatorio.html"), "-o", "--saida"),
    qi: list[str] = typer.Option(
        [], "--qi", help="Quase-identificador para a secção de risco (opcional, repete para várias)."
    ),
    sensivel: Optional[str] = typer.Option(None, "--sensivel"),
) -> None:
    """Gera um relatório HTML em PT-PT com a deteção e, se pedido, o risco."""
    _recusar_original(ficheiro, saida)
    leitura = _ler(ficheiro)
    sugestoes = detection.sugerir_colunas(leitura.dataframe)

    resultado_risco = None
    if qi:
        try:
            resultado_risco = risk.medir_risco(leitura.dataframe, list(qi), sensivel)
        except (KeyError, ValueError) as erro:
            typer.secho(str(erro), fg=typer.colors.RED)
            raise typer.Exit(code=1)

    html = report.gerar_relatorio_html(str(ficheiro), sugestoes, resultado_risco)
    saida.write_text(html, encoding="utf-8")
    typer.echo(f"Relatório escrito em: {saida}")


if __name__ == "__main__":
    app()
