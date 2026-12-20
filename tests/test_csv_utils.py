from pathlib import Path

from lethe.csv_utils import escrever_csv, ler_csv


def test_le_csv_com_ponto_e_virgula_e_utf8(tmp_path: Path):
    ficheiro = tmp_path / "exemplo.csv"
    ficheiro.write_text("nome;cidade\nAna;Porto\nBruno;Lisboa\n", encoding="utf-8")

    leitura = ler_csv(ficheiro)

    assert leitura.delimitador == ";"
    assert leitura.encoding == "utf-8-sig"  # utf-8 sem BOM também decodifica com utf-8-sig
    assert list(leitura.dataframe.columns) == ["nome", "cidade"]
    assert len(leitura.dataframe) == 2


def test_le_csv_com_virgula(tmp_path: Path):
    ficheiro = tmp_path / "exemplo.csv"
    ficheiro.write_text("nome,cidade\nAna,Porto\n", encoding="utf-8")

    leitura = ler_csv(ficheiro)

    assert leitura.delimitador == ","


def test_le_csv_com_bom_utf8(tmp_path: Path):
    ficheiro = tmp_path / "exemplo.csv"
    ficheiro.write_bytes("nome;cidade\nAna;Porto\n".encode("utf-8-sig"))

    leitura = ler_csv(ficheiro)

    assert leitura.encoding == "utf-8-sig"
    assert leitura.dataframe.columns[0] == "nome"  # sem o BOM a contaminar o nome da coluna


def test_le_csv_com_codificacao_cp1252(tmp_path: Path):
    ficheiro = tmp_path / "exemplo.csv"
    # "José" e "ã" não são válidos em utf-8 puro quando codificados em cp1252
    # de forma incompatível — isto simula uma exportação típica do Excel PT.
    conteudo = "nome;cidade\nJosé;São João da Madeira\n"
    ficheiro.write_bytes(conteudo.encode("cp1252"))

    leitura = ler_csv(ficheiro)

    assert "José" in leitura.dataframe["nome"].iloc[0]


def test_preserva_zeros_a_esquerda(tmp_path: Path):
    ficheiro = tmp_path / "exemplo.csv"
    ficheiro.write_text("codigo_postal\n0001-000\n4700-000\n", encoding="utf-8")

    leitura = ler_csv(ficheiro)

    assert leitura.dataframe["codigo_postal"].iloc[0] == "0001-000"


def test_ficheiro_inexistente_dispara_erro(tmp_path: Path):
    import pytest

    with pytest.raises(FileNotFoundError):
        ler_csv(tmp_path / "nao_existe.csv")


def test_escrever_csv_roundtrip(tmp_path: Path):
    leitura = ler_csv_de_texto(tmp_path, "a;b\n1;2\n")
    destino = tmp_path / "saida.csv"
    escrever_csv(leitura.dataframe, destino, delimitador=";")

    relida = ler_csv(destino)
    assert relida.dataframe.equals(leitura.dataframe)


def ler_csv_de_texto(tmp_path: Path, texto: str):
    ficheiro = tmp_path / "entrada.csv"
    ficheiro.write_text(texto, encoding="utf-8")
    return ler_csv(ficheiro)
