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


def test_o_browser_bloqueia_qualquer_envio(browser, endereco):  # noqa: F811
    pag = browser.new_page()
    pag.set_default_timeout(3000)
    avisos = []
    pag.on("console", lambda m: avisos.append(m.text) if m.type == "error" else None)
    pag.goto(endereco.replace("ataque.html", "index.html"))
    pag.set_input_files("#file-input", str(DOCS.parent / "tests/fixtures/exemplo.csv"))
    pag.locator("#qi-lista input").nth(3).check()
    pag.click("#btn-calcular-risco")
    pag.click("#btn-gerar-chave")
    with pag.expect_download() as csv:
        pag.click("#btn-pseudonimizar")
    assert csv.value.suggested_filename == "exemplo_pseudonimizado.csv"
    with pag.expect_download():
        pag.click("#btn-gerar-relatorio")
    assert avisos == []
    # Mesmo que alguém acrescente código que tente enviar dados, o browser recusa.
    assert pag.evaluate("fetch('/index.html').then(() => 'enviado', () => 'bloqueado')") == "bloqueado"
    pag.close()
