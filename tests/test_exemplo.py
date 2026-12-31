import importlib.util
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("gerar_exemplo", RAIZ / "scripts/gerar_exemplo.py")
gerador = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gerador)


def test_mesma_semente_da_os_mesmos_dados():
    assert gerador.gerar() == gerador.gerar()
    assert gerador.gerar(1) != gerador.gerar(2)


def test_tamanhos_e_ausencia_de_nomes_no_hospital():
    hospital, clube, verdade = gerador.gerar()
    assert (len(hospital), len(clube), len(verdade)) == (500, 800, 200)
    assert all(set(l) == {"nascimento", "codigo_postal", "sexo", "diagnostico"} for l in hospital)


def test_apelidos_sao_claramente_ficticios():
    _, clube, _ = gerador.gerar()
    assert {l["nome"].split()[-1] for l in clube} <= {"Exemplo", "Fictício", "Teste", "Amostra", "Inventado"}


def test_verdade_aponta_para_a_mesma_pessoa():
    hospital, clube, verdade = gerador.gerar()
    assert len({h for h, _ in verdade}) == len({c for _, c in verdade}) == 200
    for h, c in verdade:
        for campo in ("nascimento", "codigo_postal", "sexo"):
            assert hospital[h][campo] == clube[c][campo]


def test_ficheiros_guardados_estao_atualizados():
    hospital, clube, verdade = gerador.gerar()
    js = (RAIZ / "docs/exemplo/dados.js").read_text(encoding="utf-8")
    assert js == gerador.para_js(hospital, clube, verdade)
    assert json.loads((RAIZ / "docs/exemplo/verdade.json").read_text()) == [list(p) for p in verdade]
