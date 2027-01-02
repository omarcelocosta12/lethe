"""Ataques à própria página e à linha de comandos, com ficheiros e dados inventados."""

import io
import zipfile

import pytest
from typer.testing import CliRunner

from lethe.cli import app
from tests.test_pagina import DOCS, browser, endereco  # noqa: F401
from tests.test_pagina_lethe import carregar, pagina  # noqa: F401


def livro(folha):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("xl/workbook.xml", '<workbook xmlns:r="r"><sheets><sheet name="A" r:id="r1"/></sheets></workbook>')
        z.writestr("xl/_rels/workbook.xml.rels", '<Relationships><Relationship Id="r1" Target="s.xml"/></Relationships>')
        z.writestr("xl/s.xml", f"<worksheet><sheetData>{folha}</sheetData></worksheet>")
    return b.getvalue()


def carregar_livro(pag, folha):
    antes = pag.inner_text("#estado-ficheiro")
    pag.set_input_files("#ficheiro", {"name": "a.xlsx", "mimeType": "application/octet-stream", "buffer": livro(folha)})
    pag.wait_for_function("a => document.getElementById('estado-ficheiro').innerText !== a", arg=antes, timeout=15000)
    return pag.inner_text("#estado-ficheiro")


def test_excel_com_milhoes_de_celulas_vazias_nao_prende_a_pagina(pagina):  # noqa: F811
    assert "demasiado grande" in carregar_livro(pagina, "<row>" + "<c/>" * 30_000_000 + "</row>")


def test_excel_com_linhas_largas_e_recusado_antes_de_encher_a_memoria(pagina):  # noqa: F811
    # Só a última coluna tem valor: cada linha de 30 bytes ocuparia 999 células.
    linha = '<row><c r="ALK1"><v>1</v></c></row>'
    assert "4 milhões de células" in carregar_livro(pagina, linha * 20_000)


def test_excel_com_referencias_estranhas_nao_perde_valores(pagina):  # noqa: F811
    linhas = '<row><c r="a1"><v>11</v></c><c r="7"><v>22</v></c></row><row><c r="a2"><v>1</v></c><c r="?"><v>2</v></c></row>'
    assert "1 registo e 2 colunas" in carregar_livro(pagina, linhas)
    assert pagina.locator("#colunas tbody th").all_inner_texts() == ["11", "22"]


def test_titulos_com_nomes_internos_do_javascript(pagina):  # noqa: F811
    carregar(pagina, "sexo;constructor;__proto__;toString\n" + "".join(f"{'FM'[i % 2]};a{i};b;c\n" for i in range(6)))
    assert pagina.locator("#colunas tbody th").all_inner_texts() == ["sexo", "constructor", "__proto__", "toString"]
    pagina.select_option("#papel-1", "qi")
    pagina.check("#legitimo")
    pagina.set_input_files("#lista", {"name": "l.csv", "mimeType": "text/csv", "buffer": b"nome;sexo\nx;F\ny;M\n"})
    pagina.wait_for_selector("#mapa", state="visible")
    # A lista não tem a coluna "constructor": não pode aparecer ligada a nada.
    assert pagina.input_value("#mapa-1") == ""
    pagina.click("#atacar")
    assert pagina.inner_text("#ligar .veredito") == "Resistiu a este ataque"


@pytest.mark.parametrize("nome", ["index.html", "ataque.html"])
def test_dentro_de_outro_site_nao_funciona(browser, endereco, nome):  # noqa: F811
    pag = browser.new_page()
    destino = endereco.replace("ataque.html", nome)
    pag.route("**/moldura.html", lambda r: r.fulfill(content_type="text/html", body=f'<iframe src="{destino}" width="900" height="700"></iframe>'))
    pag.goto(endereco.replace("ataque.html", "moldura.html"))
    dentro = pag.frame_locator("iframe")
    dentro.locator(".moldura").wait_for(state="visible")
    assert not dentro.locator("main").is_visible()
    assert not dentro.locator("#ficheiro").is_visible()
    assert dentro.locator(".moldura a").get_attribute("target") == "_blank"
    pag.close()


@pytest.mark.parametrize("nome", ["index.html", "ataque.html"])
def test_o_browser_recusa_html_criado_a_partir_de_texto(browser, endereco, nome):  # noqa: F811
    pag = browser.new_page()
    pag.goto(endereco.replace("ataque.html", nome), wait_until="networkidle")
    # Corre mais tarde, já fora da automação, que suspende as regras da página.
    tentar = "() => new Promise((ok) => setTimeout(() => { try { new Function('return 1')(); ok('passou'); } catch (e) { ok(e.name); } }, 50))"
    assert pag.evaluate("() => { try { document.createElement('p').innerHTML = '<b>x</b>'; return 'passou'; } catch (e) { return e.name; } }") == "TypeError"
    assert pag.evaluate("() => { try { trustedTypes.createPolicy('outra', {}); return 'passou'; } catch (e) { return e.name; } }") == "TypeError"
    assert pag.evaluate(tentar) != "passou"
    pag.close()


def test_paginas_nao_dizem_de_onde_se_vem():
    for p in ("index.html", "ataque.html"):
        assert '<meta name="referrer" content="no-referrer">' in (DOCS / p).read_text(encoding="utf-8")


@pytest.mark.parametrize("comando", [["pseudonymize", "{f}", "--col", "nif:NIF", "-o", "{f}"], ["report", "{f}", "-o", "{f}"]])
def test_a_linha_de_comandos_nunca_grava_por_cima_do_original(tmp_path, monkeypatch, comando):
    monkeypatch.setenv("LETHE_KEY", "chave-de-teste")
    f = tmp_path / "dados.csv"
    f.write_text("nif;x\n100000002;1\n", encoding="utf-8")
    outro_nome = tmp_path / "ligacao.csv"
    outro_nome.symlink_to(f)
    for saida in (f, outro_nome):
        args = [a.format(f=f) for a in comando[:-1]] + [str(saida)]
        r = CliRunner().invoke(app, args)
        assert r.exit_code == 1 and "original" in r.output
        assert f.read_text(encoding="utf-8") == "nif;x\n100000002;1\n"
