"""Testes da página principal do LETHE (ficheiros próprios) num browser real."""

import csv
import io
import re

import pytest

from tests.test_pagina import DOCS, browser, endereco  # noqa: F401

PESSOAS = [("Ana Silva", "100000002", "1984-03-07", "4700-123", "F", "asma"),
           ("Rui Costa", "100000371", "1984-09-01", "4700-200", "M", "gripe"),
           ("Eva Dias", "100000746", "1984-11-20", "4700-310", "F", "gripe"),
           ("Zé Reis", "100001114", "1984-01-15", "4700-400", "M", "asma")]
CSV = "nome;nif;nascimento;postal;sexo;diagnostico\n" + "".join(";".join(p) + "\n" for p in PESSOAS)
LISTA = "pessoa;data;cp;genero\n" + "".join(f"{p[0]};{p[2]};{p[3]};{p[4]}\n" for p in PESSOAS[:2])
VEREDITOS = ["#isolar .veredito", "#ligar .veredito", "#inferir .veredito"]


def ficheiro(nome, texto):
    return {"name": nome, "mimeType": "text/csv", "buffer": texto.encode()}


@pytest.fixture
def pagina(browser, endereco):  # noqa: F811
    pag = browser.new_page(viewport={"width": 1280, "height": 900}, reduced_motion="reduce")
    pag.set_default_timeout(3000)
    erros = []
    pag.on("console", lambda m: erros.append(m.text) if m.type in ("error", "warning") else None)
    pag.on("pageerror", lambda e: erros.append(str(e)))
    pag.goto(endereco.replace("ataque.html", "index.html"), wait_until="networkidle")
    pag.wait_for_selector("#resultados", state="visible")
    yield pag
    assert erros == []
    pag.close()


def carregar(pag, texto=CSV):
    antes = pag.inner_text("#estado-ficheiro")
    pag.set_input_files("#ficheiro", ficheiro("clientes.csv", texto))
    pag.wait_for_function("a => document.getElementById('estado-ficheiro').innerText !== a", arg=antes)


def ler_descarga(descarga):
    texto = open(descarga.path(), encoding="utf-8-sig").read()
    return list(csv.DictReader(io.StringIO(texto), delimiter=";"))


def test_abre_com_o_exemplo_a_funcionar(pagina):
    assert pagina.is_visible("#largar") and pagina.is_visible("#colunas")
    assert "fictício" in pagina.inner_text("#estado-ficheiro")
    assert not pagina.is_visible("#exemplo")
    assert [pagina.inner_text(s) for s in VEREDITOS] == ["Ataque conseguido"] * 3
    assert [pagina.inner_text(f"{s} .valor") for s in ("#isolar", "#ligar", "#inferir")] == ["494", "199", "6"]


def test_colunas_sugeridas_e_percurso_completo(pagina):
    carregar(pagina)
    papeis = pagina.eval_on_selector_all("#colunas .papel", "ls => ls.map(l => l.value)")
    assert papeis == ["direto", "direto", "qi", "qi", "qi", "sensivel"]
    pagina.click("#atacar")
    assert pagina.inner_text("#isolar .valor") == "4"
    assert pagina.inner_text("#ligar .veredito") == "Não testado"

    pagina.select_option("#nivel-2", "ano")
    pagina.select_option("#nivel-3", "4")
    pagina.select_option("#nivel-4", "removida")
    assert pagina.inner_text("#isolar .valor") == "0"
    with pagina.expect_download() as d:
        pagina.click("#guardar-csv")
    assert d.value.suggested_filename == "clientes_corrigido.csv"
    linhas = ler_descarga(d.value)
    assert linhas[0] == {"nascimento": "1984", "postal": "4700", "diagnostico": "asma"}
    assert len(linhas) == 4


def test_lista_com_nomes_so_da_contagens(pagina):
    carregar(pagina)
    assert pagina.is_disabled("#lista")
    pagina.check("#legitimo")
    pagina.set_input_files("#lista", ficheiro("lista.csv", LISTA))
    for i, c in ((2, "data"), (3, "cp"), (4, "genero")):
        pagina.select_option(f"#mapa-{i}", c)
    pagina.click("#atacar")
    assert pagina.inner_text("#ligar .valor") == "2"
    with pagina.expect_download() as d:
        pagina.click("#guardar-relatorio")
    relatorio = open(d.value.path(), encoding="utf-8").read()
    for texto in (pagina.content(), relatorio):
        for p in PESSOAS:
            assert p[0] not in texto and p[1] not in texto and p[2] not in texto
    assert "02/2026" in relatorio and re.search(r"[0-9a-f]{64}", relatorio)
    assert "Não certifica" in relatorio


def test_pseudonimizar_exige_chave_e_e_estavel(pagina):
    carregar(pagina)
    pagina.select_option("#tratamento-1", "pseudonimizar")
    pagina.click("#atacar")
    pagina.click("#guardar-csv")
    assert "chave" in pagina.inner_text("#guardar-aviso").lower()
    pagina.fill("#chave", "segredo-de-teste")
    saidas = []
    for _ in range(2):
        with pagina.expect_download() as d:
            pagina.click("#guardar-csv")
        saidas.append(ler_descarga(d.value))
    assert saidas[0] == saidas[1]
    assert re.fullmatch(r"NIF_[0-9a-f]{16}", saidas[0][0]["nif"])
    assert "nome" not in saidas[0][0]


def test_colunas_com_simbolos_parecidos_nao_se_confundem(pagina):
    carregar(pagina, "n.º;n_º\n1;x\n2;x\n")
    pagina.select_option("#papel-0", "retirar")
    pagina.select_option("#papel-1", "qi")
    pagina.click("#atacar")
    assert pagina.inner_text("#isolar .veredito") == "Resistiu a este ataque"


def test_cabecalhos_repetidos_dao_mensagem_clara(pagina):
    carregar(pagina, "nif;nif\n1;2\n")
    assert "mesmo nome" in pagina.inner_text("#estado-ficheiro")
    assert not pagina.is_visible("#preparar")


def test_ficheiro_novo_nao_deixa_resultados_do_anterior(pagina):
    carregar(pagina)
    pagina.click("#atacar")
    carregar(pagina, "sexo\nF\nF\n")
    assert not pagina.is_visible("#resultados")
    carregar(pagina, "")
    assert not pagina.is_visible("#preparar")


def test_sem_colunas_que_identifiquem_diz_o_que_fazer(pagina):
    carregar(pagina, "obs\na\nb\n")
    pagina.click("#atacar")
    assert "Ajuda a identificar" in pagina.inner_text("#preparar-aviso")
    assert not pagina.is_visible("#resultados")


def test_html_no_ficheiro_nao_executa(pagina):
    carregar(pagina, "<img src=x onerror=alert(1)>;sexo\n<b>a</b>;F\n<b>c</b>;F\n")
    pagina.click("#atacar")
    with pagina.expect_download() as d:
        pagina.click("#guardar-relatorio")
    assert "<img src=x" not in open(d.value.path(), encoding="utf-8").read()
    assert pagina.locator("main img").count() == 0


def test_formulas_saem_neutralizadas(pagina):
    carregar(pagina, "sexo;obs\nF;=1+1\nF;-5\n")
    pagina.click("#atacar")
    with pagina.expect_download() as d:
        pagina.click("#guardar-csv")
    assert [l["obs"] for l in ler_descarga(d.value)] == ["'=1+1", "-5"]


def test_idioma_mantem_escolhas_e_traduz_tudo(pagina):
    carregar(pagina)
    pagina.select_option("#papel-5", "outro")
    pagina.click("#atacar")
    pagina.select_option("#nivel-2", "ano")
    pagina.click("#idioma")
    assert pagina.input_value("#papel-5") == "outro" and pagina.input_value("#nivel-2") == "ano"
    texto = pagina.inner_text("body")
    assert "undefined" not in texto and "Ataque" not in texto
    assert pagina.evaluate("""() => { const c = l => JSON.stringify(Object.keys(LetheTextosPagina[l]).sort());
      return c('pt') === c('en') && Object.values(LetheTextosPagina).every(o => Object.values(o).every(v => v !== undefined)); }""")


@pytest.mark.parametrize("largura", [360, 768, 1280])
def test_cabe_no_ecra(pagina, largura):
    pagina.set_viewport_size({"width": largura, "height": 800})
    for _ in range(2):
        assert pagina.evaluate("document.documentElement.scrollWidth") <= largura
        pagina.click("#idioma")


def test_so_com_teclado(pagina):
    def ate(id_):
        for _ in range(60):
            pagina.keyboard.press("Tab")
            if pagina.evaluate("document.activeElement.id") == id_:
                return
        pytest.fail(id_)

    ate("ficheiro")
    ate("atacar")
    pagina.keyboard.press("Enter")
    ate("guardar-csv")


def test_o_browser_bloqueia_qualquer_envio(pagina):
    pedidos = []
    pagina.on("request", lambda r: pedidos.append(r.url))
    carregar(pagina)
    pagina.click("#atacar")
    with pagina.expect_download():
        pagina.click("#guardar-relatorio")
    assert [p for p in pedidos if not p.startswith("blob:")] == []
    csp = pagina.get_attribute("meta[http-equiv='Content-Security-Policy']", "content")
    assert "connect-src 'none'" in csp and "unsafe" not in csp


def test_paginas_so_tem_os_scripts_do_projeto():
    for p in ("index.html", "ataque.html"):
        assert re.findall(r"<script(?![^>]*\bsrc=)", (DOCS / p).read_text(encoding="utf-8")) == []


def test_o_idioma_passa_de_uma_pagina_para_a_outra(pagina):
    pagina.click("#idioma")
    pagina.click(".rodape a")
    pagina.wait_for_selector("h1:has-text('We removed')")
    pagina.click(".rodape a")
    pagina.wait_for_selector("h1:has-text('Test your file')")


def test_voltar_ao_exemplo(pagina):
    carregar(pagina)
    pagina.click("#exemplo")
    pagina.wait_for_function("() => document.querySelector('#isolar .valor')?.innerText === '494'")


def test_o_que_nao_foi_testado_nao_aparece_como_zero(pagina):
    carregar(pagina)
    pagina.click("#atacar")
    linha = pagina.eval_on_selector("#comparacao tbody tr:nth-child(3)", "l => [...l.cells].map(c => c.textContent)")
    assert linha[1:] == ["–", "–", "Não testado"]


def test_ficheiro_carregado_a_pressa_ganha_ao_exemplo(browser, endereco):  # noqa: F811
    pag = browser.new_page()
    # Atrasa o exemplo inicial para o ficheiro da pessoa chegar primeiro.
    pag.add_init_script("""const d = crypto.subtle.digest.bind(crypto.subtle); let n = 0;
      crypto.subtle.digest = async (...a) => { if (n++ === 0) await new Promise(r => setTimeout(r, 600)); return d(...a); };""")
    pag.goto(endereco.replace("ataque.html", "index.html"))
    pag.set_input_files("#ficheiro", ficheiro("clientes.csv", CSV))
    pag.wait_for_timeout(1000)
    assert "clientes.csv" in pag.inner_text("#estado-ficheiro")
    pag.close()


def test_o_csv_descarregado_esta_como_a_pagina_diz(pagina):
    """Conta com o pandas, a partir do ficheiro final, o que a página anunciou."""
    import random

    import pandas as pd

    rng = random.Random(7)
    linhas = [f"{rng.randint(1950, 1999)}-{rng.randint(1, 12):02d}-{rng.randint(1, 28):02d};47{rng.randint(0, 9)}0-{rng.randint(100, 120)};"
              f"{rng.choice('FM')};{rng.choice(['asma', 'gripe', 'anemia'])}" for _ in range(300)]
    carregar(pagina, "nascimento;postal;sexo;diagnostico\n" + "\n".join(linhas) + "\n")
    pagina.click("#atacar")
    for nasc, postal, minimo in (("ano", "4", 1), ("decada", "4", 1), ("decada", "4", 3), ("decada", "2", 5)):
        pagina.select_option("#nivel-0", nasc)
        pagina.select_option("#nivel-1", postal)
        pagina.fill("#c-minimo", str(minimo))
        with pagina.expect_download() as d:
            pagina.click("#guardar-csv")
        df = pd.DataFrame(ler_descarga(d.value))
        qi = ["nascimento", "postal", "sexo"]
        unicos = int((df.groupby(qi).size() == 1).sum())
        unicos_todas = int((df.groupby(list(df.columns)).size() == 1).sum())
        tabela = pagina.eval_on_selector_all("#comparacao tbody tr", "ls => ls.map(l => l.cells[2].textContent)")
        assert tabela[:2] == [str(unicos), str(unicos_todas)]
        assert df.groupby(qi).size().min() >= minimo


def excel(**extra):
    import datetime

    import openpyxl

    livro = openpyxl.Workbook()
    folha = livro.active
    folha.title = "Clientes"
    folha.append(["nome", "nif", "nascimento", "codigo_postal", "sexo", "valor", None])
    for i, p in enumerate(PESSOAS):
        folha.append([p[0], int(p[1]), datetime.date.fromisoformat(p[2]), p[3], p[4], 0.1 + i, None])
    folha["C3"].number_format = "dd/mm/yyyy"
    folha["C4"].number_format = '[$-816]d "de" mmmm "de" yyyy'
    livro.create_sheet("Notas").append(["outra coisa"])
    saida = io.BytesIO()
    livro.save(saida)
    return saida.getvalue()


def carregar_bytes(pag, nome, dados):
    antes = pag.inner_text("#estado-ficheiro")
    pag.set_input_files("#ficheiro", {"name": nome, "mimeType": "application/octet-stream", "buffer": dados})
    pag.wait_for_function("a => document.getElementById('estado-ficheiro').innerText !== a", arg=antes)


def test_abre_excel_com_datas_e_numeros_certos(pagina):
    carregar_bytes(pagina, "clientes.xlsx", excel())
    assert "4 registos e 6 colunas" in pagina.inner_text("#estado-ficheiro")
    assert "Clientes" in pagina.inner_text("#estado-ficheiro")
    papeis = pagina.eval_on_selector_all("#colunas .papel", "ls => ls.map(l => l.value)")
    assert papeis[:5] == ["direto", "direto", "qi", "qi", "qi"]
    pagina.click("#atacar")
    with pagina.expect_download() as d:
        pagina.click("#guardar-csv")
    assert d.value.suggested_filename == "clientes_corrigido.csv"
    linhas = ler_descarga(d.value)
    assert [l["nascimento"] for l in linhas] == [p[2] for p in PESSOAS]
    assert linhas[0]["valor"] == "0.1"


@pytest.mark.parametrize("nome,dados", [("velho.xls", b"\xd0\xcf\x11\xe0abc"), ("falso.xlsx", b"nao sou um excel"), ("vazio.xlsx", b"")])
def test_excel_que_nao_se_le_da_mensagem_util(pagina, nome, dados):
    carregar_bytes(pagina, nome, dados)
    assert ".xlsx" in pagina.inner_text("#estado-ficheiro")
    assert not pagina.is_visible("#preparar")


def test_sugerir_correcao_no_exemplo(pagina):
    pagina.click("#sugerir")
    pagina.wait_for_function("() => document.querySelector('#isolar .veredito').innerText.startsWith('Resistiu')")
    assert [pagina.inner_text(s) for s in VEREDITOS] == ["Resistiu a este ataque"] * 3
    assert "menor perda" in pagina.inner_text("#sugestao")
    assert pagina.input_value("#nivel-0") != "original"
    pagina.select_option("#nivel-0", "original")
    assert pagina.inner_text("#sugestao") == ""


def test_sugestao_parcial_diz_que_coluna_impede(pagina):
    carregar(pagina, "sexo;codigo_interno\n" + "".join(f"{'FM'[i % 2]};x{i}\n" for i in range(30)))
    pagina.click("#atacar")
    pagina.click("#sugerir")
    pagina.wait_for_function("() => document.getElementById('sugestao').innerText.includes('codigo_interno')")
    assert pagina.inner_text("#isolar .veredito") == "Ataque conseguido"


def test_exposicao_ordena_as_colunas(pagina):
    linhas = pagina.eval_on_selector_all("#exposicao tbody tr", "ls => ls.map(l => [...l.cells].map(c => c.textContent))")
    assert linhas[0][:2] == ["nascimento", "494"]
    assert int(linhas[0][2]) <= int(linhas[1][2]) <= int(linhas[2][2])


def test_dados_no_meio_do_texto_sao_avisados_e_tapados(pagina):
    texto = "sexo;notas\nF;Ligar 912345678\nF;Email ana.silva@exemplo.pt\n"
    carregar(pagina, texto)
    aviso = pagina.inner_text("#texto-livre")
    assert "notas" in aviso and "1 email" in aviso and "912345678" not in aviso
    pagina.click("#atacar")
    with pagina.expect_download() as d:
        pagina.click("#guardar-csv")
    assert [l["notas"] for l in ler_descarga(d.value)] == ["Ligar [TELEFONE]", "Email [EMAIL]"]
    pagina.uncheck("#tapar")
    with pagina.expect_download() as d:
        pagina.click("#guardar-csv")
    assert "912345678" in ler_descarga(d.value)[0]["notas"]
    with pagina.expect_download() as d:
        pagina.click("#guardar-relatorio")
    rel = open(d.value.path(), encoding="utf-8").read()
    assert "912345678" not in rel and "Ficam no ficheiro" in rel


def test_procura_incompleta_nao_afirma_que_nao_ha_solucao(pagina):
    cab = ";".join(f"idade{c}" for c in range(12))
    carregar(pagina, cab + "\n" + "".join(
        ";".join(str((i * i * (c + 3) + i * 7) % (41 + c)) for c in range(12)) + "\n" for i in range(500)))
    pagina.click("#atacar")
    # Relógio que salta 5 s por leitura: o limite de tempo esgota-se sempre, seja qual for o computador.
    pagina.evaluate("() => { let agora = 0; performance.now = () => (agora += 5000); }")
    pagina.click("#sugerir")
    pagina.wait_for_function("() => document.getElementById('sugestao').innerText.includes('a tempo')", timeout=9000)


def test_varios_registos_da_mesma_pessoa_contam_como_uma(pagina):
    linhas = "".join(f"C{i // 5};{1950 + i // 5}-01-01;d{i % 3}\n" for i in range(50))
    carregar(pagina, "customer_id;nascimento;diagnostico\n" + linhas)
    assert pagina.eval_on_selector("#pessoa", "s => s.selectedOptions[0].text") == "customer_id"
    assert "50 registos de 10 pessoas" in pagina.inner_text("#pessoa-nota")
    pagina.click("#atacar")
    assert pagina.inner_text("#isolar .veredito") == "Ataque conseguido"
    assert pagina.inner_text("#isolar .valor") == "50"
    pagina.select_option("#pessoa", "")
    assert pagina.inner_text("#isolar .valor") != "50"
    pagina.select_option("#pessoa", "0")
    pagina.click("#sugerir")
    pagina.wait_for_function("() => document.querySelector('#isolar .veredito').innerText.startsWith('Resistiu')")
    with pagina.expect_download() as d:
        pagina.click("#guardar-relatorio")
    rel = open(d.value.path(), encoding="utf-8").read()
    assert "customer_id" in rel and "10 pessoas" in rel and "90%" in rel and "0.2.0" in rel and "C3" not in rel


def test_registos_ilegiveis_dao_inconclusivo_ate_sairem(pagina):
    carregar(pagina, "nascimento;sexo\n" + "1980-01-01;F\n" * 6 + "ilegível;F\n" * 1)
    pagina.select_option("#tipo-0", "data")
    pagina.click("#atacar")
    assert pagina.inner_text("#isolar .veredito") == "Inconclusivo"
    assert "1 registo ficou por testar" in pagina.inner_text("#isolar .explica")
    assert "Inconclusivo" in pagina.inner_text("#anuncio") and "Inconclusivo" in pagina.inner_text("#comparacao")
    pagina.check("#c-ilegiveis")
    assert pagina.inner_text("#isolar .veredito") == "Resistiu a este ataque"
    with pagina.expect_download() as d:
        pagina.click("#guardar-csv")
    assert len(ler_descarga(d.value)) == 6
    pagina.click("#repor")
    assert pagina.inner_text("#isolar .veredito") == "Inconclusivo"


def test_salarios_quase_iguais_sao_apanhados(pagina):
    carregar(pagina, "concelho;salario\n" + "".join(f"c{g};{1000 * (g + 1) + i}\n" for g in range(5) for i in range(10)))
    pagina.click("#atacar")
    assert pagina.inner_text("#inferir .valor") == "50"
    assert "10% de diferença" in pagina.inner_text("#inferir .explica")
    pagina.select_option("#tipo-1", "categoria")
    assert pagina.inner_text("#inferir .veredito") == "Resistiu a este ataque"


def test_pseudonimos_repetidos_deixam_o_resultado_inconclusivo(pagina):
    carregar(pagina, "customer_id;sexo\n" + "".join(f"C{i // 2};F\n" for i in range(12)))
    pagina.select_option("#tratamento-0", "pseudonimizar")
    pagina.click("#atacar")
    assert pagina.inner_text("#isolar .veredito") == "Inconclusivo"
    assert "pseudónimos repetidos" in pagina.inner_text("#isolar .explica")
    pagina.click("#sugerir")
    pagina.wait_for_function("() => document.getElementById('sugestao').innerText.includes('inconclusivo')")


def test_aspas_por_fechar_dizem_a_linha_e_nao_mostram_o_conteudo(pagina):
    carregar(pagina, 'nome;sexo\n"Ana Exemplo;F\nRui Teste;M\n')
    mensagem = pagina.inner_text("#estado-ficheiro")
    assert "linha 2" in mensagem and "Ana" not in mensagem
    assert not pagina.is_visible("#preparar")
