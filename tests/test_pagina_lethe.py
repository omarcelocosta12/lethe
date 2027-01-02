"""Testes da página principal do LETHE (ficheiros próprios) num browser real."""

import csv
import io
import re

import pytest

import lethe

from tests.test_pagina import DO_BROWSER, DOCS, MOTOR, TAB, browser, endereco  # noqa: F401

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
    pag.on("console", lambda m: erros.append(m.text) if m.type in ("error", "warning") and DO_BROWSER not in m.text else None)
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
        # Mede-se depois de a página se reorganizar: o WebKit 26 devolvia a medida antiga.
        pagina.evaluate("() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))")
        assert pagina.evaluate("document.documentElement.scrollWidth") <= largura
        pagina.click("#idioma")


def test_so_com_teclado(pagina):
    def ate(id_):
        for _ in range(60):
            pagina.keyboard.press(TAB)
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
    assert "customer_id" in rel and "10 pessoas" in rel and "90%" in rel and lethe.__version__ in rel and "C3" not in rel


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


def livro(folhas, ocultas=()):
    import openpyxl

    w = openpyxl.Workbook()
    w.remove(w.active)
    for nome, linhas in folhas.items():
        f = w.create_sheet(nome)
        for linha in linhas:
            f.append(linha)
        if nome in ocultas:
            f.sheet_state = "hidden"
    saida = io.BytesIO()
    w.save(saida)
    return saida.getvalue()


def test_escolher_a_folha_do_excel(pagina):
    dados = livro({"Capa": [["nota"], ["oculta"]], "Um": [["sexo"], ["F"], ["F"]], "Vazia": [], "Dois": [["idade", "sexo"], [30, "F"], [31, "M"], [32, "F"]]}, ["Capa"])
    carregar_bytes(pagina, "livro.xlsx", dados)
    assert '"Um"' in pagina.inner_text("#estado-ficheiro") and "2 registos e 1 coluna" in pagina.inner_text("#estado-ficheiro")
    opcoes = pagina.eval_on_selector_all("#folha option", "os => os.map(o => o.text)")
    assert opcoes == ["Capa (oculta)", "Um", "Vazia", "Dois"]
    pagina.select_option("#folha", "3")
    pagina.wait_for_function("() => document.getElementById('estado-ficheiro').innerText.includes('3 registos e 2 colunas')")
    # Uma folha vazia dá erro, mas deixa escolher outra.
    pagina.select_option("#folha", "2")
    pagina.wait_for_function("() => document.getElementById('estado-ficheiro').innerText.includes('não tem registos')")
    assert pagina.is_visible("#folha") and not pagina.is_visible("#preparar")
    pagina.select_option("#folha", "1")
    pagina.wait_for_function("() => document.getElementById('estado-ficheiro').innerText.includes('\"Um\"')")
    assert pagina.is_visible("#preparar")


def test_mostra_os_dados_do_ficheiro_e_os_avisos(pagina):
    carregar(pagina, "sexo;vazia\nF;\nF;\nM\n")
    detalhes = pagina.inner_text("#detalhes")
    for x in ("bytes", "UTF-8", "ponto e vírgula"):
        assert x in detalhes
    avisos = pagina.inner_text("#avisos-ficheiro")
    assert "vazia" in avisos and "1 registo" in avisos
    carregar(pagina, "sexo\nF\nM\n")
    assert not pagina.is_visible("#avisos-ficheiro")


def test_ficheiro_grande_demais_e_recusado_antes_de_ser_lido(pagina):
    pagina.evaluate("""() => {
      const grande = new File(['a'], 'grande.csv'); Object.defineProperty(grande, 'size', { value: 2e9 });
      grande.arrayBuffer = () => { throw new Error('não devia ler'); };
      const dt = { files: [grande] }; const e = new Event('drop', { cancelable: true }); e.dataTransfer = dt;
      document.getElementById('largar').dispatchEvent(e); }""")
    pagina.wait_for_function("() => document.getElementById('estado-ficheiro').innerText.includes('50 MB')")
    assert not pagina.is_visible("#preparar")


def test_cada_sugestao_tem_motivo_e_confianca(pagina):
    carregar(pagina, "nif;idade;codigo_interno\n" + "".join(f"{p[1]};{40 + i};x{i}\n" for i, p in enumerate(PESSOAS * 3)))
    linhas = pagina.eval_on_selector_all("#colunas tbody tr", "ls => ls.map(l => l.innerText)")
    assert "dígito de controlo" in linhas[0] and "Confiança alta" in linhas[0]
    assert "Confiança alta" in linhas[1]
    assert "Confiança baixa" in linhas[2] and "diferentes" in linhas[2]
    assert "100000002" not in pagina.inner_text("#preparar") and "x1" not in pagina.inner_text("#preparar")


def test_rever_as_colunas_incertas(pagina):
    carregar(pagina, "id;sexo;codigo_interno\n" + "".join(f"{i};{'FM'[i % 2]};x{i}\n" for i in range(20)))
    assert "2 colunas por rever" in pagina.inner_text("#por-rever")
    pagina.check("#so-incertas")
    assert pagina.locator("#colunas tbody tr:visible").count() == 2
    pagina.click("#atacar")
    assert "codigo_interno" in pagina.inner_text("#nao-revistas")
    pagina.click("#confirmar-0")
    assert pagina.evaluate("document.activeElement.id") == "papel-0"
    assert "1 coluna por rever" in pagina.inner_text("#por-rever")
    pagina.select_option("#papel-2", "retirar")
    assert "Não há colunas por rever" in pagina.inner_text("#por-rever")
    assert not pagina.is_visible("#nao-revistas")
    pagina.uncheck("#so-incertas")
    assert "Escolhida por ti" in pagina.inner_text("#colunas tbody tr:nth-child(3)")
    assert pagina.locator("#colunas tbody tr:visible").count() == 3


def test_aceitar_todas_as_sugestoes(pagina):
    carregar(pagina, "id;sexo\n" + "".join(f"{i};F\n" for i in range(20)))
    pagina.click("#aceitar-todas")
    assert "Não há colunas por rever" in pagina.inner_text("#por-rever")
    assert pagina.input_value("#papel-0") == "direto"


def test_classificacao_propria_conta_como_o_papel_escolhido(pagina):
    carregar(pagina, "concelho;turma\n" + "".join(f"c{i % 2};t{i % 2}\n" for i in range(20)))
    pagina.click("#atacar")
    assert pagina.inner_text("#inferir .veredito") == "Não testado"
    pagina.click("#proprias summary")
    pagina.fill("#propria-nome", "<b>Dados de menores</b>")
    pagina.select_option("#propria-papel", "sensivel")
    pagina.click("#propria-juntar")
    pagina.select_option("#papel-1", label="<b>Dados de menores</b> (conta como Sensível)")
    assert pagina.inner_text("#inferir .veredito") == "Ataque conseguido"
    pagina.click("#idioma")
    assert "counts as Sensitive" in pagina.eval_on_selector("#papel-1", "s => s.selectedOptions[0].text")
    pagina.click("#idioma")
    with pagina.expect_download() as d:
        pagina.click("#guardar-relatorio")
    rel = open(d.value.path(), encoding="utf-8").read()
    assert "&lt;b&gt;Dados de menores" in rel and "<b>Dados" not in rel
    # Outro ficheiro começa sem as classificações do anterior.
    carregar(pagina, "sexo\nF\nF\n")
    assert pagina.locator("#papel-0 option").count() == 5


def test_relatorio_diz_de_onde_vem_cada_classificacao(pagina):
    carregar(pagina, "id;turma;sexo\n" + "".join(f"{i};t{i % 3};{'FM'[i % 2]}\n" for i in range(20)))
    pagina.select_option("#papel-1", "sensivel")
    pagina.click("#atacar")
    with pagina.expect_download() as d:
        pagina.click("#guardar-relatorio")
    rel = open(d.value.path(), encoding="utf-8").read()
    for x in ("Por rever, confiança baixa", "Escolhida por quem testou", "UTF-8"):
        assert x in rel


def test_as_etapas_dizem_onde_se_esta(pagina):
    carregar(pagina)
    etapas = pagina.eval_on_selector_all("#etapas li", "ls => ls.map(l => [l.innerText.replace(/\\s+/g, ' ').trim(), l.getAttribute('aria-current')])")
    assert len(etapas) == 4 and [e[1] for e in etapas] == [None, None, "step", None]
    pagina.click("#atacar")
    assert pagina.get_attribute("#etapas li:nth-child(4)", "aria-current") == "step"


def test_excel_com_coluna_impossivel_e_recusado(pagina):
    import zipfile

    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("xl/workbook.xml", '<workbook xmlns:r="r"><sheets><sheet name="A" r:id="r1"/></sheets></workbook>')
        z.writestr("xl/_rels/workbook.xml.rels", '<Relationships><Relationship Id="r1" Target="s.xml"/></Relationships>')
        linha = '<row><c r="A{0}"><v>1</v></c><c r="XFD{0}"><v>1</v></c></row>'
        z.writestr("xl/s.xml", "<worksheet><sheetData>" + "".join(linha.format(i) for i in range(1, 3000)) + "</sheetData></worksheet>")
    carregar_bytes(pagina, "bomba.xlsx", b.getvalue())
    assert "demasiado grande" in pagina.inner_text("#estado-ficheiro")


def test_excel_com_entidades_xml_e_recusado(pagina):
    import zipfile

    b = io.BytesIO()
    entidades = "".join(f'<!ENTITY e{i} "{f"&e{i - 1};" * 10}">' for i in range(1, 9))
    with zipfile.ZipFile(b, "w") as z:
        z.writestr("xl/workbook.xml", f'<!DOCTYPE x [<!ENTITY e0 "a">{entidades}]><workbook xmlns:r="r"><sheets><sheet name="&e1;" r:id="r1"/></sheets></workbook>')
        z.writestr("xl/_rels/workbook.xml.rels", '<Relationships><Relationship Id="r1" Target="s.xml"/></Relationships>')
        z.writestr("xl/s.xml", '<worksheet><sheetData><row><c><v>1</v></c></row><row><c><v>2</v></c></row></sheetData></worksheet>')
    carregar_bytes(pagina, "entidades.xlsx", b.getvalue())
    assert "aaaa" not in pagina.inner_text("#estado-ficheiro")
    assert not pagina.is_visible("#preparar")


def test_numero_de_cliente_aparece_como_identificador_potencial(pagina):
    carregar(pagina, "customer_id;sexo\n" + "".join(f"C{i};{'FM'[i % 2]}\n" for i in range(20)))
    assert "Identificador potencial" in pagina.inner_text("#colunas tbody tr:nth-child(1)")


def test_ficheiro_grande_avisa_que_esta_a_ler(pagina):
    pagina.evaluate("""() => { window.vistos = [];
      new MutationObserver(() => window.vistos.push(document.getElementById('estado-ficheiro').innerText))
        .observe(document.getElementById('estado-ficheiro'), { childList: true, characterData: true, subtree: true }); }""")
    pagina.set_input_files("#ficheiro", ficheiro("grande.csv", "idade;sexo\n" + "30;F\n" * 250000))
    pagina.wait_for_function("() => document.getElementById('estado-ficheiro').innerText.includes('250000 registos')", timeout=20000)
    assert "A ler grande.csv" in pagina.evaluate("window.vistos[0]")


@pytest.mark.parametrize("idioma", ["pt", "en"])
def test_acessibilidade_sem_falhas_graves(pagina, idioma):
    """Precisa de `npm ci`. O axe encontra só parte dos problemas: não substitui um leitor de ecrã."""
    axe = DOCS.parent / "node_modules" / "axe-core" / "axe.min.js"
    assert axe.exists(), "corre npm ci"
    if idioma == "en":
        pagina.click("#idioma")
    carregar_bytes(pagina, "livro.xlsx", livro({"Um": [["id", "sexo", "vazia"], *[[f"x{i}", "FM"[i % 2], None] for i in range(20)]], "Dois": [["a"], [1]]}))
    pagina.click("#proprias summary")
    pagina.click("#atacar")
    pagina.evaluate(axe.read_text(encoding="utf-8"))
    falhas = pagina.evaluate("axe.run().then(r => r.violations.filter(v => v.impact !== 'minor').map(v => [v.id, v.impact, v.nodes.length]))")
    assert falhas == []


def test_resumo_do_exemplo(pagina):
    resumo = pagina.inner_text("#painel")
    for x in ("Foram conseguidos 3 dos 3 ataques", "500", "494", "199"):
        assert x in resumo
    assert "ficheiro original" in resumo.lower()
    pagina.select_option("#nivel-0", "ano") if pagina.locator("#nivel-0").count() else pagina.locator("#niveis select").first.select_option("ano")
    assert "com as correções" in pagina.inner_text("#painel").lower()


def test_resumo_nunca_da_uma_nota_nem_usa_verde(pagina):
    texto = pagina.inner_text("#painel").lower()
    assert not re.search(r"pontuação|(?<!nem dá uma )nota global|\d+ ?/ ?(10|100)\b|risco (baixo|médio|alto)", texto)
    carregar(pagina, "sexo;turma\n" + "F;a\n" * 20)
    pagina.click("#atacar")
    assert pagina.inner_text("#isolar .veredito") == "Resistiu a este ataque"
    for s in ("#isolar .veredito", "#comparacao .res", "#painel [data-estado=resistiu]"):
        r, g, b = map(int, re.findall(r"\d+", pagina.eval_on_selector(s, "e => getComputedStyle(e).color"))[:3])
        assert not (g > r and g > b), s
    assert "Ainda não dá para concluir" in pagina.inner_text("#painel")


def test_cada_ataque_diz_o_metodo_os_limites_e_o_que_fazer(pagina):
    for a in ("isolar", "ligar", "inferir"):
        assert pagina.locator(f"#{a} .acoes li").count() >= 1
        pagina.click(f"#{a} details summary")
        assert len(pagina.inner_text(f"#{a} details")) > 150
    # Mexer numa correção não fecha o que se estava a ler.
    pagina.check("#c-unicos")
    assert pagina.locator("#isolar details[open]").count() == 1


def test_recomendacoes_mudam_com_o_que_falta(pagina):
    carregar(pagina, "sexo;turma\nF;a\nF;a\n")
    pagina.click("#atacar")
    assert "junta uma lista" in pagina.inner_text("#ligar .acoes").lower()
    assert "marca uma coluna" in pagina.inner_text("#inferir .acoes").lower()


def test_qualidade_separada_do_risco_e_sem_valores(pagina):
    linhas = "".join(f"{20 + i % 40};F;Zona{i % 3}\n" for i in range(40))
    carregar(pagina, "idade;sexo;zona\n" + linhas + "segredo;F;zona1\n999;;Zona2\n")
    q = pagina.inner_text("#qualidade")
    assert "4 avisos" in q or "5 avisos" in q
    pagina.click("#qualidade summary")
    tabela = pagina.inner_text("#qualidade-tabela")
    assert "idade" in tabela and "por testar" in tabela
    assert "segredo" not in tabela and "999" not in tabela
    pagina.click("#atacar")
    assert "afastad" not in pagina.inner_text("#resultados")
    with pagina.expect_download() as d:
        pagina.click("#guardar-relatorio")
    rel = open(d.value.path(), encoding="utf-8").read()
    for x in ("Qualidade dos dados", "Resumo", "O que fazer"):
        assert x in rel
    assert "segredo" not in rel and "999" not in rel


def test_ficheiro_sem_problemas_de_qualidade(pagina):
    carregar(pagina, "sexo;turma\nF;a\nM;a\n")
    assert "Nenhum aviso" in pagina.inner_text("#qualidade")
    assert not pagina.is_visible("#qualidade summary")


def test_aviso_de_valor_invalido_diz_o_problema_da_coluna(pagina):
    linhas = "".join(f"{p[1]};{p[2]}\n" for p in PESSOAS * 5)
    carregar(pagina, "nif;nascimento\n" + linhas + "123456780;31/02/1980\n")
    for idioma, nif, data in (("pt", "controlo do NIF", "31 de fevereiro"), ("en", "tax number", "31 February")):
        ls = pagina.eval_on_selector_all("#qualidade-tabela tbody tr", "l => l.map(x => x.textContent)")
        assert any("nif" in x and nif in x for x in ls) and any("nascimento" in x and data in x for x in ls), idioma
        pagina.click("#idioma")


def test_relatorio_diz_se_resume_o_original_ou_o_corrigido(pagina):
    for muda, frase in ((False, "Ficheiro original, sem correções"), (True, "Ficheiro com as correções indicadas")):
        if muda:
            pagina.check("#c-unicos")
        with pagina.expect_download() as d:
            pagina.click("#guardar-relatorio")
        assert frase in open(d.value.path(), encoding="utf-8").read()


def test_nomes_no_texto_sao_tapados_e_organizacoes_so_a_pedido(pagina):
    nota = "Joana Prates foi ao Hospital de São Mateus e mora na Rua das Flores 12"
    carregar(pagina, "sexo;notas\n" + f"F;{nota}\n" + "M;Nada a registar\n")
    aviso = pagina.inner_text("#texto-livre")
    assert "1 nome" in aviso and "1 morada" in aviso and "1 organização" in aviso and "falha" in aviso
    assert "Prates" not in pagina.content()
    pagina.click("#atacar")

    def notas():
        with pagina.expect_download() as d:
            pagina.click("#guardar-csv")
        return ler_descarga(d.value)[0]["notas"]

    assert notas() == "[NOME] foi ao Hospital de São Mateus e mora na [MORADA]"
    assert pagina.is_checked("#tapar") and not pagina.is_checked("#tapar-org")
    pagina.check("#tapar-org")
    assert notas() == "[NOME] foi ao [ORGANIZACAO] e mora na [MORADA]"
    pagina.uncheck("#tapar")
    assert notas() == "Joana Prates foi ao [ORGANIZACAO] e mora na Rua das Flores 12"
    assert "Ficam dados pessoais" in pagina.inner_text("#painel") + pagina.inner_text("#resultados")
    with pagina.expect_download() as d:
        pagina.click("#guardar-relatorio")
    rel = open(d.value.path(), encoding="utf-8").read()
    assert "Prates" not in rel and "Ficam no ficheiro" in rel and "organizações também ficam tapadas" in rel


def test_so_organizacoes_nao_conta_como_expor_alguem(pagina):
    carregar(pagina, "sexo;notas\n" + "F;Veio do Hospital de São Mateus\n" * 6)
    assert pagina.is_visible("#tapar-org") and not pagina.is_visible("#tapar")
    pagina.click("#atacar")
    assert "Ficam dados pessoais" not in pagina.inner_text("#resultados")


def corrigir_exemplo(pagina):
    pagina.click("#sugerir")
    pagina.wait_for_function("() => document.querySelector('#isolar .veredito').innerText.startsWith('Resistiu')")


def test_antes_e_depois_diz_o_que_mudou_e_o_que_falta(pagina):
    assert not pagina.is_visible("#comparar")
    pagina.locator("#niveis select").first.select_option("decada")
    texto = pagina.inner_text("#comparar")
    for x in ("494 de 500", "O que ainda falha", "nascimento", "Menos detalhe: Só a década", "Não prova que o ficheiro é anónimo"):
        assert x in texto
    assert pagina.locator("#comparar .encontrado li").count() >= 1
    corrigir_exemplo(pagina)
    assert "não encontraram nenhuma" in pagina.inner_text("#comparar")
    pagina.click("#repor")
    assert not pagina.is_visible("#comparar")


def test_antes_e_depois_no_telemovel_diz_qual_e_qual(pagina):
    pagina.set_viewport_size({"width": 375, "height": 800})
    corrigir_exemplo(pagina)
    rotulos = pagina.eval_on_selector_all("#comparar table:first-of-type tbody tr:first-child td", "l => l.map(x => getComputedStyle(x, '::before').content)")
    assert rotulos[:2] == ['"Antes"', '"Depois"']
    assert pagina.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_valores_raros_juntam_se_no_csv(pagina):
    profissoes = ["professor"] * 12 + ["médica"] * 8 + ["faroleiro", "oleiro"]
    carregar(pagina, "profissao;turma\n" + "".join(f"{p};a\n" for p in profissoes))
    pagina.select_option("#papel-0", "qi")
    pagina.click("#atacar")
    assert pagina.inner_text("#isolar .valor") == "2"
    pagina.select_option("#nivel-0", "raros")
    assert pagina.inner_text("#isolar .veredito") == "Resistiu a este ataque"
    with pagina.expect_download() as d:
        pagina.click("#guardar-csv")
    assert [x["profissao"] for x in ler_descarga(d.value)[-3:]] == ["médica", "[OUTROS]", "[OUTROS]"]
    assert "faroleiro" not in pagina.content()


SECCOES = ["Identificação", "Ficheiro analisado", "Resumo", "Metodologia", "Resultado: isolar", "Resultado: ligar", "Resultado: inferir", "Formas de expor alguém",
           "Evidência e exemplos", "Melhorias recomendadas", "Antes e depois", "Qualidade dos dados", "Limitações técnicas", "Observações finais"]


def imprimir(pagina):
    """Troca a janela de imprimir por uma marca: num teste ninguém a fecha."""
    pagina.evaluate("window.print = () => { window.impresso = true; }")
    pagina.click("#guardar-pdf")
    assert pagina.evaluate("window.impresso")
    return pagina.evaluate("document.getElementById('impressao').shadowRoot.querySelector('.rel').textContent")


@pytest.mark.skipif(MOTOR != "chromium", reason="só o Chromium gera PDF sem janela")
def test_pdf_tem_capa_seccoes_e_declaracao(pagina):
    pedidos = []
    pagina.on("request", lambda r: pedidos.append(r.url))
    corrigir_exemplo(pagina)
    titulo = pagina.title()
    texto = imprimir(pagina)
    assert pagina.title() == "hospital-ficticio_relatorio"
    titulos = pagina.evaluate("[...document.getElementById('impressao').shadowRoot.querySelectorAll('section h2')].map(x => x.textContent)")
    assert titulos == [f"{i} {s}" for i, s in enumerate(SECCOES, 1)]
    assert "Não constitui uma certificação de anonimização, uma garantia de conformidade com o RGPD nem um parecer jurídico." in texto
    assert lethe.__version__ in texto and re.search(r"LETHE-\d{8}-\d{4}-[0-9a-f]{8}", texto)
    pdf = pagina.pdf(prefer_css_page_size=True)
    assert pdf.startswith(b"%PDF") and 5 <= len(re.findall(rb"/Type\s*/Page\b(?!s)", pdf)) <= 14
    pagina.evaluate("dispatchEvent(new Event('afterprint'))")
    pagina.wait_for_selector("#impressao", state="detached")
    assert pagina.title() == titulo and pagina.evaluate("document.adoptedStyleSheets.length") == 0
    assert pedidos == []


def test_na_impressao_so_sai_o_relatorio(pagina):
    imprimir(pagina)
    assert not pagina.is_visible("#impressao") and pagina.is_visible("main")
    pagina.emulate_media(media="print")
    assert pagina.is_visible("#impressao") and not pagina.is_visible("main")
    pagina.emulate_media(media="screen")
    pagina.keyboard.press("Shift")
    assert pagina.locator("#impressao").count() == 0


def test_pdf_em_ingles_leva_a_declaracao_pedida(pagina):
    pagina.click("#idioma")
    texto = imprimir(pagina)
    assert ("This report documents the privacy risk assessment and tests performed on the analysed dataset. It does not constitute a certification "
            "of anonymisation, a guarantee of GDPR compliance or a legal opinion.") in texto
    for x in ("Resumo", "Registos", "undefined", "null", "NaN"):
        assert x not in texto


def test_pdf_e_html_nao_levam_valores_nem_html_do_ficheiro(pagina):
    linhas = "".join(f"<b>{p[0]}</b>;{p[1]};{p[2]};{p[3]};{p[4]};{p[5]}\n" for p in PESSOAS)
    carregar(pagina, "<img src=x onerror=alert(1)>;nif;nascimento;postal;sexo;diagnostico\n" + linhas)
    pagina.click("#atacar")
    with pagina.expect_download() as d:
        pagina.click("#guardar-relatorio")
    html = open(d.value.path(), encoding="utf-8").read()
    texto = imprimir(pagina)
    assert "<img src=x onerror" in texto and "<img" not in html
    assert pagina.evaluate("document.getElementById('impressao').shadowRoot.querySelectorAll('img, b:not(.prova b)').length") == 0
    for saida in (html, texto):
        for p in PESSOAS:
            for v in (p[0], p[1], p[2], p[3]):
                assert v not in saida


def test_relatorio_sem_falhas_de_acessibilidade(pagina, browser):  # noqa: F811
    corrigir_exemplo(pagina)
    with pagina.expect_download() as d:
        pagina.click("#guardar-relatorio")
    rel = browser.new_page(viewport={"width": 375, "height": 800})
    rel.set_content(open(d.value.path(), encoding="utf-8").read())
    assert rel.evaluate("document.documentElement.scrollWidth <= innerWidth")
    rel.evaluate((DOCS.parent / "node_modules" / "axe-core" / "axe.min.js").read_text(encoding="utf-8"))
    falhas = rel.evaluate("axe.run().then(r => r.violations.filter(v => v.impact !== 'minor').map(v => [v.id, v.impact, v.nodes.length, v.nodes[0].html]))")
    rel.close()
    assert falhas == []


ESCOLA = "turma;sexo;nota\n" + "".join(f"{'ABC'[i % 3]};{'FM'[i % 2]};{10 + i % 7}\n" for i in range(30))


def numeros(pag):
    return pag.evaluate("() => ['painel', 'isolar', 'ligar', 'inferir', 'comparacao', 'utilidade', 'resumo-colunas'].map((i) => document.getElementById(i).innerText)")


def test_mudar_de_area_nao_muda_nenhum_numero_nem_classificacao(pagina):
    carregar(pagina, ESCOLA)
    pagina.click("#atacar")
    papeis = "() => [...document.querySelectorAll('.papel')].map((s) => s.value)"
    antes, classes = numeros(pagina), pagina.evaluate(papeis)
    with pagina.expect_download() as d:
        pagina.click("#guardar-csv")
    csv_antes = open(d.value.path(), encoding="utf-8-sig").read()
    for area in ("saude", "rh", "educacao", "financas", ""):
        pagina.select_option("#perfil", area)
        assert pagina.is_visible("#perfil-ajuda") == bool(area)
        assert numeros(pagina) == antes and pagina.evaluate(papeis) == classes
    pagina.select_option("#perfil", "educacao")
    with pagina.expect_download() as d:
        pagina.click("#guardar-csv")
    assert open(d.value.path(), encoding="utf-8-sig").read() == csv_antes


def test_dicas_da_area_saem_quando_a_coluna_e_revista(pagina):
    carregar(pagina, ESCOLA)
    pagina.select_option("#perfil", "educacao")
    lembretes = pagina.locator("#perfil-ajuda > ul a")
    assert lembretes.count() == 2 and "turma" in lembretes.nth(0).inner_text()
    lembretes.nth(0).click()
    assert pagina.evaluate("() => location.hash") == "#papel-0"
    pagina.select_option("#papel-0", "qi")
    assert lembretes.count() == 1
    pagina.select_option("#papel-2", "sensivel")
    assert lembretes.count() == 0


def test_relatorio_diz_a_area_e_que_nao_mudou_contas(pagina):
    def relatorio():
        with pagina.expect_download() as d:
            pagina.click("#guardar-relatorio")
        return open(d.value.path(), encoding="utf-8").read()

    assert "Recursos humanos" not in relatorio()
    pagina.select_option("#perfil", "rh")
    texto = relatorio()
    assert "Recursos humanos. Só deu dicas" in texto and "Não mudou nenhuma conta" in texto
    pagina.click("#idioma")
    assert pagina.input_value("#perfil") == "rh"
    assert "Human resources. It only gave tips" in relatorio()


def test_na_impressao_so_aparece_o_relatorio(pagina):
    """O que se pode confirmar do PDF em qualquer browser, sem abrir a janela de imprimir."""
    corrigir_exemplo(pagina)
    pagina.evaluate("window.print = () => {}")
    pagina.click("#guardar-pdf")
    assert not pagina.is_visible("#impressao .rel")
    pagina.emulate_media(media="print")
    assert pagina.is_visible("#impressao .rel")
    assert not any(pagina.is_visible(x) for x in ("#largar", "#preparar", "#resultados", "footer"))
    assert pagina.locator("#impressao .rel section").count() == 14
    assert pagina.evaluate("getComputedStyle(document.querySelector('#impressao').shadowRoot.querySelector('h2')).fontWeight") >= "700"
    pagina.emulate_media(media="screen")


def test_ficheiro_escolhido_antes_de_os_scripts_chegarem(browser, endereco):  # noqa: F811
    """O botão já se vê numa ligação lenta: o ficheiro escolhido não pode ser trocado pelo exemplo."""
    pag = browser.new_page()
    espera = []
    pag.route("**/js/lethe-ui.js", lambda rota: espera.append(rota))
    pag.goto(endereco.replace("ataque.html", "index.html"), wait_until="commit")
    pag.wait_for_selector("#ficheiro", state="attached")
    pag.set_input_files("#ficheiro", {"name": "cedo.csv", "mimeType": "text/csv", "buffer": b"idade;cidade\n30;Faro\n31;Braga\n"})
    while not espera:
        pag.wait_for_timeout(50)
    espera[0].continue_()
    pag.wait_for_function("() => document.querySelector('#estado-ficheiro').innerText.includes('cedo.csv')", timeout=5000)
    pag.close()
