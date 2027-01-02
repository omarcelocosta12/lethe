"""Testes da demo num browser real. Saltam se o Playwright não estiver disponível."""

import functools
import http.server
import json
import os
import re
import threading
from pathlib import Path

import pytest

sync_api = pytest.importorskip("playwright.sync_api")
DOCS = Path(__file__).resolve().parent.parent / "docs"
VEREDITOS = ["#isolar .veredito", "#ligar .veredito", "#inferir .veredito"]


# O Safari só passa pelas ligações e botões com Option+Tab, se não se mudar a preferência.
MOTOR = os.environ.get("LETHE_BROWSER", "chromium")
TAB = "Alt+Tab" if MOTOR == "webkit" else "Tab"
# Aviso do próprio Firefox quando a automação corre tarefas longas. Não vem da página.
DO_BROWSER = "The execution of microtasks on this page was reordered"


class Silencioso(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@pytest.fixture(scope="module")
def endereco():
    servidor = http.server.ThreadingHTTPServer(
        ("127.0.0.1", 0), functools.partial(Silencioso, directory=str(DOCS)))
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{servidor.server_port}/ataque.html"
    servidor.shutdown()


@pytest.fixture(scope="module")
def browser():
    with sync_api.sync_playwright() as p:
        # LETHE_BROWSER=firefox ou webkit corre os mesmos testes noutro motor.
        pedido = "LETHE_BROWSER" in os.environ
        try:
            b = getattr(p, MOTOR).launch()
        except sync_api.Error as erro:
            if pedido:
                raise
            pytest.skip(f"sem browser: {erro}")
        yield b
        b.close()


@pytest.fixture
def pagina(browser, endereco):
    pag = browser.new_page(viewport={"width": 1280, "height": 900}, reduced_motion="reduce")
    pag.set_default_timeout(3000)
    pag.erros = []
    pag.on("console", lambda m: pag.erros.append(m.text) if m.type in ("error", "warning") and DO_BROWSER not in m.text else None)
    pag.on("pageerror", lambda e: pag.erros.append(str(e)))
    pag.goto(endereco, wait_until="networkidle")
    yield pag
    assert pag.erros == []
    pag.close()


def nomes_visiveis(pag):
    texto = pag.inner_text("body")
    return {n for n in pag.evaluate("LetheExemplo.clube.map(p => p.nome)") if n in texto}


def textos(pag, seletores):
    return [pag.inner_text(s) for s in seletores]


def test_nomes_so_aparecem_depois_do_ataque(pagina):
    assert nomes_visiveis(pagina) == set()
    # Nem escondidos no HTML: quem abrir o inspetor não os deve encontrar na página.
    assert not any(n in pagina.content() for n in pagina.evaluate("LetheExemplo.clube.map(p => p.nome)"))
    pagina.click("#atacar")
    assert len(nomes_visiveis(pagina)) >= 6
    assert textos(pagina, VEREDITOS) == ["Ataque conseguido"] * 3


def test_numeros_no_ecra_sao_os_calculados(pagina):
    pagina.click("#atacar")
    esperado = pagina.evaluate("""() => {
      const q = ['nascimento','codigo_postal','sexo'];
      const c = {nascimento:{tipo:'data',nivel:'original'},codigo_postal:{tipo:'postal',nivel:'original'},sexo:{tipo:'categoria',nivel:'original'}};
      const a = LetheGeneralizar.generalizarLinhas(LetheExemplo.hospital, c), b = LetheGeneralizar.generalizarLinhas(LetheExemplo.clube, c);
      return [LetheAtaques.isolar(a, q).unicas, LetheAtaques.ligar(a, b, q.map(x => ({a:x,b:x}))).ligacoes.length, LetheAtaques.inferir(a, q, 'diagnostico').reveladas];
    }""")
    assert [int(pagina.inner_text(f"{s} .valor")) for s in ("#isolar", "#ligar", "#inferir")] == esperado
    assert pagina.locator("#pontos .unico").count() == esperado[0]
    assert pagina.locator("#pontos i").count() == 500


def test_correcao_recomendada_fecha_os_tres_ataques(pagina):
    pagina.click("#atacar")
    pagina.click("#recomendada")
    assert textos(pagina, VEREDITOS) == ["Resistiu a este ataque"] * 3
    assert nomes_visiveis(pagina) == set()
    pagina.click("#repor")
    assert textos(pagina, VEREDITOS) == ["Ataque conseguido"] * 3


def test_mudancas_seguidas_dao_o_estado_final(pagina):
    pagina.click("#atacar")
    for sel, v in [("#c-nascimento", "ano"), ("#c-postal", "4"), ("#c-nascimento", "decada"),
                   ("#c-postal", "2"), ("#c-nascimento", "ano")]:
        pagina.select_option(sel, v)
    seguidas = pagina.inner_text("main")
    pagina.click("#repor")
    pagina.select_option("#c-nascimento", "ano")
    pagina.select_option("#c-postal", "2")
    assert pagina.inner_text("main") == seguidas


def test_trocar_de_idioma_mantem_a_correcao(pagina):
    pagina.click("#atacar")
    pagina.select_option("#c-nascimento", "ano")
    antes = textos(pagina, ["#isolar .valor", "#ligar .valor", "#inferir .valor"])
    pagina.click("#idioma")
    assert pagina.get_attribute("html", "lang") == "en"
    assert pagina.input_value("#c-nascimento") == "ano"
    assert textos(pagina, ["#isolar .valor", "#ligar .valor", "#inferir .valor"]) == antes
    assert pagina.inner_text("#isolar .veredito") == "Attack succeeded"
    assert "undefined" not in pagina.inner_text("body")
    iguais = pagina.evaluate("JSON.stringify(Object.keys(LetheTextos.pt).sort()) === JSON.stringify(Object.keys(LetheTextos.en).sort())")
    assert iguais


def test_sem_linhas_diz_nao_testado(pagina):
    pagina.click("#atacar")
    pagina.fill("#c-minimo", "20")
    assert textos(pagina, VEREDITOS) == ["Não testado"] * 3
    assert "NaN" not in pagina.inner_text("body")


def test_nada_sai_do_browser(pagina):
    pedidos = []
    pagina.on("request", lambda r: pedidos.append(r.url))
    pagina.click("#atacar")
    pagina.click("#recomendada")
    pagina.click("#idioma")
    pagina.wait_for_timeout(300)
    assert pedidos == []
    csp = pagina.get_attribute("meta[http-equiv='Content-Security-Policy']", "content")
    assert "default-src 'none'" in csp and "connect-src 'none'" in csp and "unsafe" not in csp


def test_nunca_promete_anonimato(pagina):
    todos = pagina.evaluate("JSON.stringify(LetheTextos, (k, v) => typeof v === 'function' ? String(v) : v)").lower()
    for proibido in ("estão seguros", "em conformidade", "are safe", "gdpr compliant", "now anonymous", "agora está anónimo"):
        assert proibido not in todos
    pagina.click("#atacar")
    assert "02/2026" in pagina.inner_text("body")


@pytest.mark.parametrize("largura", [360, 768, 1280])
def test_sem_deslocamento_horizontal(pagina, largura):
    pagina.set_viewport_size({"width": largura, "height": 800})
    pagina.click("#atacar")
    for idioma in range(2):
        assert pagina.evaluate("document.documentElement.scrollWidth") <= largura
        pagina.click("#idioma")


def test_percurso_so_com_teclado(pagina):
    def ate(id_):
        for _ in range(30):
            pagina.keyboard.press(TAB)
            if pagina.evaluate("document.activeElement.id") == id_:
                return
        pytest.fail(f"#{id_} não é alcançável com Tab")

    ate("atacar")
    pagina.keyboard.press("Enter")
    ate("recomendada")
    pagina.keyboard.press("Enter")
    assert textos(pagina, VEREDITOS) == ["Resistiu a este ataque"] * 3
    assert pagina.evaluate("document.activeElement.id") == "recomendada"


def test_unicos_so_com_o_diagnostico_sao_explicados(pagina):
    pagina.click("#atacar")
    pagina.select_option("#c-nascimento", "decada")
    pagina.select_option("#c-postal", "4")
    pagina.fill("#c-minimo", "2")
    assert pagina.inner_text("#isolar .valor") == "0"
    assert pagina.inner_text("#isolar .veredito") == "Ataque conseguido"
    assert "Com as colunas que ficaram ninguém é único" in pagina.inner_text("#isolar .explica")


def corrigir(pag, nascimento="original", postal="original", sexo="original", minimo=1):
    pag.select_option("#c-nascimento", nascimento)
    pag.select_option("#c-postal", postal)
    pag.select_option("#c-sexo", sexo)
    pag.fill("#c-minimo", str(minimo))


def coluna(pag, tabela, n):
    return pag.eval_on_selector_all(f"{tabela} tbody tr", f"ls => ls.map(l => l.cells[{n}].textContent)")


def test_ficheiro_reduzido_a_um_diagnostico_nao_e_sucesso(pagina):
    pagina.click("#atacar")
    corrigir(pagina, minimo=2)
    assert pagina.inner_text("#inferir .veredito") == "Ataque conseguido"
    assert pagina.inner_text("#inferir .valor") == "6"
    assert coluna(pagina, "#utilidade", 2)[0] == "6"


def test_valores_a_meio_da_correcao(pagina):
    # Se só um dos ficheiros fosse generalizado, as ligações cairiam para zero.
    pagina.click("#atacar")
    corrigir(pagina, "ano", "4")
    pagina.click("#idioma")
    pagina.click("#idioma")
    assert coluna(pagina, "#comparacao", 1) == ["494", "494", "199", "6"]
    assert coluna(pagina, "#comparacao", 2) == ["171", "412", "62", "29"]
    assert coluna(pagina, "#utilidade", 2)[0] == "500"
    assert "62 dos 500 registos foram ligados a um nome, mas só 25 ao nome certo" in pagina.inner_text("#resumo")
    assert "40%" in pagina.inner_text("#ligar .extra")


def test_minimo_sobrevive_a_troca_de_idioma(pagina):
    pagina.click("#atacar")
    corrigir(pagina, "ano", "2", minimo=4)
    pagina.click("#idioma")
    assert pagina.input_value("#c-minimo") == "4"


def test_ligacao_errada_e_assinalada(pagina):
    pagina.click("#atacar")
    corrigir(pagina, "decada", "original", "removida")
    assert pagina.inner_text("#ligar .valor") == "1"
    assert "pessoa errada" in pagina.inner_text("#par")
    assert "1 dos 500 registos foi ligado a um nome, mas ao nome errado" in pagina.inner_text("#resumo")
    assert "sexo" not in pagina.inner_text("#ligar .explica").lower()


def test_ficheiro_vazio_nunca_soa_a_sucesso(pagina):
    pagina.click("#atacar")
    corrigir(pagina, minimo=20)
    for s in ("#resumo", "#par", "#grupo"):
        assert "Não ficou nenhum registo" in pagina.inner_text(s)


def test_grupos_de_uma_pessoa_nao_sao_chamados_variados(pagina):
    pagina.click("#atacar")
    corrigir(pagina, "decada", "4")
    assert pagina.inner_text("#isolar .valor") == "1"
    assert "variados" not in pagina.inner_text("#inferir")


def test_colunas_removidas_saem_da_explicacao(pagina):
    pagina.click("#atacar")
    corrigir(pagina, "ano", "original", "removida")
    texto = pagina.inner_text("#isolar .explica").lower()
    assert "sexo" not in texto and "código postal" in texto


def test_leitor_de_ecra_ouve_os_resultados_e_o_nome_das_tabelas(pagina):
    pagina.click("#atacar")
    pagina.click("#recomendada")
    assert pagina.text_content("#anuncio").count("Resistiu a este ataque") == 3
    assert pagina.get_by_role("table", name="Registos do hospital").count() == 1
    assert pagina.get_by_role("table", name="Como fica o ficheiro").count() == 1


def test_amostra_escolhida_e_assumida(pagina):
    assert "escolhidos" in pagina.inner_text(".folha .nota")
