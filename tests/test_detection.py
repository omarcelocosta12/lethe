import pandas as pd

from lethe.detection import (
    sugerir_coluna,
    sugerir_colunas,
    validar_email,
    validar_iban,
    validar_nif,
    validar_telefone_pt,
)

from .geradores import gerar_iban_pt, gerar_nif

NIF_VALIDO = gerar_nif("91234567")
IBAN_VALIDO = gerar_iban_pt("00020123" + "00012345670" + "00")


def test_validar_nif_aceita_checksum_correto():
    assert validar_nif(NIF_VALIDO) is True


def test_validar_nif_rejeita_checksum_errado():
    digito_errado = str((int(NIF_VALIDO[-1]) + 1) % 10)
    assert validar_nif(NIF_VALIDO[:-1] + digito_errado) is False


def test_validar_nif_rejeita_tamanho_errado():
    assert validar_nif("12345") is False
    assert validar_nif("") is False
    assert validar_nif(None) is False


def test_validar_iban_aceita_checksum_correto():
    assert validar_iban(IBAN_VALIDO) is True


def test_validar_iban_aceita_com_espacos():
    com_espacos = " ".join(IBAN_VALIDO[i : i + 4] for i in range(0, len(IBAN_VALIDO), 4))
    assert validar_iban(com_espacos) is True


def test_validar_iban_rejeita_checksum_errado():
    assert validar_iban("PT00" + IBAN_VALIDO[4:]) is False


def test_validar_email():
    assert validar_email("ana.silva@exemplo.pt") is True
    assert validar_email("não é um email") is False
    assert validar_email("") is False


def test_validar_telefone_pt():
    assert validar_telefone_pt("912345678") is True
    assert validar_telefone_pt("+351 912 345 678") is True
    assert validar_telefone_pt("219876543") is True
    assert validar_telefone_pt("12345") is False


def test_sugerir_coluna_nif_por_conteudo():
    serie = pd.Series([NIF_VALIDO] * 8 + ["000000000"] * 2)  # 2 inválidos no meio
    sugestao = sugerir_coluna(serie, "coluna_qualquer")
    assert sugestao.tipo_sugerido == "NIF"
    assert sugestao.confianca >= 0.5


def test_sugerir_coluna_sem_padrao_nenhum():
    serie = pd.Series(["banana", "maçã", "pera"])
    sugestao = sugerir_coluna(serie, "fruta")
    assert sugestao.tipo_sugerido is None


def test_sugerir_coluna_usa_pista_do_nome_com_confianca_baixa():
    # só 2 em 10 valores batem certo com o padrão de email, mas o nome da
    # coluna reforça a suspeita (nunca inventa deteção sem nenhum acerto)
    serie = pd.Series(["ana@exemplo.pt", "texto qualquer"] * 5)
    sugestao = sugerir_coluna(serie, "email_contacto")
    assert sugestao.tipo_sugerido == "EMAIL"
    assert sugestao.pista_pelo_nome is True


def test_sugerir_coluna_nunca_inventa_sem_nenhum_acerto():
    serie = pd.Series(["xyz", "abc", "qwerty"])
    sugestao = sugerir_coluna(serie, "email")  # nome sugere, conteúdo não bate nada
    assert sugestao.tipo_sugerido is None


def test_sugerir_colunas_varias_colunas():
    df = pd.DataFrame(
        {
            "nif_cliente": [NIF_VALIDO] * 5,
            "contacto_email": ["a@b.pt"] * 5,
            "cor_favorita": ["azul", "verde", "azul", "vermelho", "azul"],
        }
    )
    sugestoes = sugerir_colunas(df)
    tipos = {s.coluna: s.tipo_sugerido for s in sugestoes}
    assert tipos["nif_cliente"] == "NIF"
    assert tipos["contacto_email"] == "EMAIL"
    assert tipos["cor_favorita"] is None
