from pathlib import Path

import pandas as pd
import pytest

from lethe.pseudonymize import (
    ChaveInseguraError,
    ChaveNaoEncontradaError,
    carregar_chave,
    pseudonimizar_dataframe,
    pseudonimizar_valor,
)


def test_pseudonimizacao_e_deterministica():
    chave = b"chave-de-teste"
    a = pseudonimizar_valor("123456789", chave, "NIF")
    b = pseudonimizar_valor("123456789", chave, "NIF")
    assert a == b


def test_pseudonimizacao_varia_com_a_chave():
    a = pseudonimizar_valor("123456789", b"chave-1", "NIF")
    b = pseudonimizar_valor("123456789", b"chave-2", "NIF")
    assert a != b


def test_pseudonimo_e_opaco_tem_prefixo_do_tipo():
    token = pseudonimizar_valor("ana@exemplo.pt", b"chave", "EMAIL")
    assert token.startswith("EMAIL_")
    assert "@" not in token


def test_pseudonimizar_dataframe_preserva_vazios_e_conta_certo():
    df = pd.DataFrame({"nif": ["123456789", "", "987654321", None]})
    resultado, contagens = pseudonimizar_dataframe(df, {"nif": "NIF"}, b"chave")

    assert contagens["nif"] == 2
    assert resultado["nif"].iloc[1] == ""
    assert pd.isna(resultado["nif"].iloc[3])
    assert resultado["nif"].iloc[0].startswith("NIF_")
    assert resultado["nif"].iloc[0] != resultado["nif"].iloc[2]


def test_pseudonimizar_dataframe_coluna_inexistente_dispara_erro():
    df = pd.DataFrame({"a": ["1"]})
    with pytest.raises(KeyError):
        pseudonimizar_dataframe(df, {"nao_existe": "NIF"}, b"chave")


def test_carregar_chave_de_variavel_de_ambiente(monkeypatch):
    monkeypatch.setenv("LETHE_KEY", "segredo-123")
    assert carregar_chave() == b"segredo-123"


def test_carregar_chave_sem_nada_definido_dispara_erro(monkeypatch):
    monkeypatch.delenv("LETHE_KEY", raising=False)
    with pytest.raises(ChaveNaoEncontradaError):
        carregar_chave()


def test_carregar_chave_de_ficheiro(tmp_path: Path):
    ficheiro = tmp_path / "chave.key"
    ficheiro.write_text("segredo-do-ficheiro")
    ficheiro.chmod(0o600)

    assert carregar_chave(ficheiro) == b"segredo-do-ficheiro"


def test_carregar_chave_rejeita_ficheiro_com_permissoes_abertas(tmp_path: Path):
    ficheiro = tmp_path / "chave.key"
    ficheiro.write_text("segredo")
    ficheiro.chmod(0o644)  # legível por outros — deve ser recusado

    with pytest.raises(ChaveInseguraError):
        carregar_chave(ficheiro)


def test_carregar_chave_ficheiro_vazio_dispara_erro(tmp_path: Path):
    ficheiro = tmp_path / "chave.key"
    ficheiro.write_text("")
    ficheiro.chmod(0o600)

    with pytest.raises(ChaveNaoEncontradaError):
        carregar_chave(ficheiro)
