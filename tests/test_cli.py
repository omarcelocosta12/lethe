"""A linha de comandos, do princípio ao fim, com dados fictícios."""

from pathlib import Path

import pandas as pd
import pytest
from typer.testing import CliRunner

from lethe import csv_utils
from lethe.cli import app
from lethe.detection import validar_nif

EXEMPLO = str(Path(__file__).parent / "fixtures/exemplo.csv")
correr = CliRunner().invoke


def test_scan_sugere_as_colunas_do_exemplo():
    r = correr(app, ["scan", EXEMPLO])
    assert r.exit_code == 0
    assert "12 linhas, 6 colunas" in r.output
    assert "nif: NIF" in r.output and "diagnostico: sem sugestão" in r.output


def test_risk_mede_k_e_l():
    r = correr(app, ["risk", EXEMPLO, "--qi", "codigo_postal", "--qi", "idade_faixa", "--sensivel", "diagnostico"])
    assert r.exit_code == 0
    assert "k-anonimato = 4" in r.output and "l-diversity = 1" in r.output


def test_risk_com_coluna_inexistente_falha_com_mensagem():
    r = correr(app, ["risk", EXEMPLO, "--qi", "nao_existe"])
    assert r.exit_code == 1 and "nao_existe" in r.output


def test_pseudonymize_troca_os_valores(tmp_path):
    saida = tmp_path / "s.csv"
    r = correr(app, ["pseudonymize", EXEMPLO, "--col", "nif:NIF", "-o", str(saida)], env={"LETHE_KEY": "chave-de-teste"})
    assert r.exit_code == 0
    antes, depois = csv_utils.ler_csv(EXEMPLO).dataframe, csv_utils.ler_csv(saida).dataframe
    assert depois["nif"].str.fullmatch(r"NIF_[0-9a-f]{16}").all()
    assert depois["email"].tolist() == antes["email"].tolist()


@pytest.mark.parametrize("col,chave", [("nif:NIF", ""), ("nif", "k"), ("nif:OUTRO", "k"), ("nao_existe:NIF", "k")])
def test_pseudonymize_recusa_pedidos_errados(tmp_path, col, chave):
    saida = tmp_path / "s.csv"
    r = correr(app, ["pseudonymize", EXEMPLO, "--col", col, "-o", str(saida)], env={"LETHE_KEY": chave})
    assert r.exit_code == 1 and not saida.exists()


def test_report_nao_mostra_valores_e_escapa_html(tmp_path):
    f = tmp_path / "a.csv"
    f.write_text("<b>x</b>;nif;g\nAna Exemplo;100000002;1\nRui Teste;100000371;1\n", encoding="utf-8")
    saida = tmp_path / "r.html"
    r = correr(app, ["report", str(f), "--qi", "g", "--sensivel", "nif", "-o", str(saida)])
    html = saida.read_text(encoding="utf-8")
    assert r.exit_code == 0
    assert "k-anonimato = 2" in html and "&lt;b&gt;x" in html
    assert "<b>x</b>" not in html and "100000002" not in html and "Ana Exemplo" not in html


def test_acentos_depois_dos_primeiros_8_kb(tmp_path):
    f = tmp_path / "a.csv"
    for enchimento in range(4):
        f.write_text("nome;obs\n" + "x" * enchimento + "Zé;ação\n" * 2000, encoding="utf-8")
        r = csv_utils.ler_csv(f)
        assert r.encoding == "utf-8-sig" and r.dataframe.iloc[-1, 0] == "Zé"


def test_utf16_e_tabulacoes(tmp_path):
    f = tmp_path / "a.csv"
    f.write_text("nome\tidade\nZé\t3\n", encoding="utf-16")
    assert csv_utils.ler_csv(f).dataframe.to_dict("records") == [{"nome": "Zé", "idade": "3"}]


def test_formulas_saem_neutralizadas(tmp_path):
    f = tmp_path / "a.csv"
    csv_utils.escrever_csv(pd.DataFrame({"=a": ['=HYPERLINK("http://x")', "-5", "+351 912 345 678", None]}), f)
    d = csv_utils.ler_csv(f).dataframe
    assert d.columns.tolist() == ["'=a"]
    assert d.iloc[:3, 0].tolist() == ["'=HYPERLINK(\"http://x\")", "-5", "+351 912 345 678"]


def test_aspas_por_fechar_dao_mensagem_e_nao_um_erro_interno(tmp_path):
    f = tmp_path / "a.csv"
    f.write_text('a;b\n1;"segredo\n3;4\n', encoding="utf-8")
    r = correr(app, ["scan", str(f)])
    assert r.exit_code == 1 and "aspas" in r.output and "segredo" not in r.output


def test_nif_impossivel():
    assert not validar_nif("000000000")


def test_risk_avisa_das_linhas_que_nao_testou(tmp_path):
    f = tmp_path / "a.csv"
    f.write_text("g;s\nx;1\nx;2\n;3\n", encoding="utf-8")
    r = correr(app, ["risk", str(f), "--qi", "g"])
    assert r.exit_code == 0 and "Inconclusivo: 1 de 3" in r.output
    f.write_text("g;s\n;1\n;2\n", encoding="utf-8")
    r = correr(app, ["risk", str(f), "--qi", "g"])
    assert r.exit_code == 1 and "Não testado" in r.output


def test_a_versao_e_a_mesma_em_todo_o_lado():
    import re

    import lethe

    raiz = Path(__file__).resolve().parent.parent
    for f, padrao in (("pyproject.toml", r'^version = "(.+)"$'), ("docs/js/relatorio.js", r"VERSAO = '(.+)'")):
        assert re.search(padrao, (raiz / f).read_text(encoding="utf-8"), re.M)[1] == lethe.__version__
