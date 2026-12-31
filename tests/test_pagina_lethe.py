"""Testes da página principal do LETHE num browser real."""

import re

from tests.test_pagina import DOCS, browser, endereco  # noqa: F401


def abrir(browser, endereco, csv):  # noqa: F811
    pag = browser.new_page()
    pag.set_default_timeout(3000)
    pag.goto(endereco.replace("ataque.html", "index.html"))
    pag.set_input_files("#file-input", {"name": "f.csv", "mimeType": "text/csv", "buffer": csv.encode()})
    return pag


def test_colunas_com_simbolos_parecidos_nao_se_confundem(browser, endereco):  # noqa: F811
    pag = abrir(browser, endereco, "n.º;n_º;grupo\n1;x;a\n2;x;a\n")
    pag.locator("#qi-lista input").nth(1).check()
    pag.click("#btn-calcular-risco")
    assert "k-anonimato = 2" in pag.inner_text("#risco-resultado")
    pag.close()


def test_cabecalhos_repetidos_dao_mensagem_clara(browser, endereco):  # noqa: F811
    pag = abrir(browser, endereco, "nif;nif\n1;2\n")
    assert "mesmo nome" in pag.inner_text("#upload-status")
    pag.close()


def test_pagina_so_tem_os_scripts_do_projeto():
    html = (DOCS / "index.html").read_text(encoding="utf-8")
    assert re.findall(r"<script(?![^>]*\bsrc=)", html) == []
