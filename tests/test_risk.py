import pandas as pd
import pytest

from lethe.risk import medir_risco


def test_k_anonimato_grupo_homogeneo():
    df = pd.DataFrame(
        {
            "codigo_postal": ["4700", "4700", "1000", "1000"],
            "idade_faixa": ["30-39", "30-39", "20-29", "20-29"],
        }
    )
    resultado = medir_risco(df, ["codigo_postal", "idade_faixa"])
    assert resultado.k == 2
    assert resultado.l is None


def test_k_anonimato_com_registo_unico():
    df = pd.DataFrame(
        {
            "codigo_postal": ["4700", "4700", "9999"],
            "idade_faixa": ["30-39", "30-39", "90-99"],
        }
    )
    resultado = medir_risco(df, ["codigo_postal", "idade_faixa"])
    assert resultado.k == 1
    assert "identificável" in resultado.resumo()


def test_l_diversity_deteta_ataque_de_homogeneidade():
    # mesmo grupo (k=2) mas os dois têm o mesmo diagnóstico -> l=1, risco real
    df = pd.DataFrame(
        {
            "codigo_postal": ["4700", "4700"],
            "diagnostico": ["asma", "asma"],
        }
    )
    resultado = medir_risco(df, ["codigo_postal"], atributo_sensivel="diagnostico")
    assert resultado.k == 2
    assert resultado.l == 1
    assert "homogeneidade" in resultado.resumo()


def test_l_diversity_com_diversidade_real():
    df = pd.DataFrame(
        {
            "codigo_postal": ["4700", "4700"],
            "diagnostico": ["asma", "diabetes"],
        }
    )
    resultado = medir_risco(df, ["codigo_postal"], atributo_sensivel="diagnostico")
    assert resultado.l == 2


def test_quase_identificador_inexistente_dispara_erro():
    df = pd.DataFrame({"a": [1, 2]})
    with pytest.raises(KeyError):
        medir_risco(df, ["nao_existe"])


def test_atributo_sensivel_inexistente_dispara_erro():
    df = pd.DataFrame({"codigo_postal": ["4700", "4700"]})
    with pytest.raises(KeyError):
        medir_risco(df, ["codigo_postal"], atributo_sensivel="nao_existe")
