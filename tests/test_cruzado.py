"""Os ataques em JavaScript têm de dar o mesmo k e l que o pyCANON."""

import json
import random
import shutil
import subprocess
from pathlib import Path

import pandas as pd
import pytest
from pycanon.anonymity import k_anonymity, l_diversity

RAIZ = Path(__file__).resolve().parent.parent


@pytest.mark.skipif(shutil.which("node") is None, reason="precisa do Node.js")
def test_k_e_l_iguais_ao_pycanon():
    rng = random.Random(2026)
    pedidos = []
    for _ in range(50):
        colunas = [f"q{i}" for i in range(rng.randint(2, 4))]
        cardinalidade = {c: rng.randint(2, 6) for c in colunas}
        linhas = [
            {**{c: f"v{rng.randrange(cardinalidade[c])}" for c in colunas}, "s": f"s{rng.randrange(4)}"}
            for _ in range(rng.randint(20, 200))
        ]
        pedidos.append({"linhas": linhas, "colunas": colunas, "sensivel": "s"})

    saida = subprocess.run(
        ["node", str(RAIZ / "tests/js/correr.js")],
        input=json.dumps(pedidos), capture_output=True, text=True, check=True,
    )
    obtido = json.loads(saida.stdout)
    esperado = []
    for p in pedidos:
        df = pd.DataFrame(p["linhas"])
        esperado.append({
            "k": k_anonymity(df, p["colunas"]),
            "lMin": l_diversity(df, p["colunas"], ["s"]),
        })
    assert obtido == esperado
    assert len({e["k"] for e in esperado}) > 3, "os conjuntos não variam, o teste não provaria nada"


def _proximos(valores, precisas):
    """Centro do intervalo mais curto com `precisas` pessoas, por força bruta."""
    todos = sorted({v for vs in valores.values() for v in vs})
    bons = [
        (b - a, (a + b) / 2) for a in todos for b in todos
        if a <= b and b - a <= 0.1 * abs((a + b) / 2)
        and sum(any(a <= v <= b for v in vs) for vs in valores.values()) >= precisas
    ]
    return min(bons)[1] if bons else None


@pytest.mark.skipif(shutil.which("node") is None, reason="precisa do Node.js")
def test_contagem_por_pessoa_e_valores_proximos_por_forca_bruta():
    rng = random.Random(2027)
    pedidos = []
    for _ in range(60):
        base = [rng.choice([1000, 2000, 5000]) for _ in range(6)]
        linhas = [
            {"q": (g := rng.randrange(6)), "p": f"p{g}_{rng.randrange(rng.choice([1, 3, 12]))}", "s": str(base[g] + rng.randrange(rng.choice([1, 60, 600])))}
            for _ in range(rng.randint(10, 80))
        ]
        pedidos.append({"linhas": [{**l, "q": str(l["q"])} for l in linhas], "colunas": ["q"], "sensivel": "s", "pessoa": "p"})
    saida = subprocess.run(
        ["node", str(RAIZ / "tests/js/correr.js")],
        input=json.dumps(pedidos), capture_output=True, text=True, check=True,
    )
    esperado = []
    for p in pedidos:
        df = pd.DataFrame(p["linhas"])
        df["s"] = df["s"].astype(int)
        total = df.groupby("p")["s"].apply(set).to_dict()
        grupos = df.groupby("q")
        reveladas = 0
        for _, g in grupos:
            valores = g.groupby("p")["s"].apply(set).to_dict()
            n = len(valores)
            if n < 2:
                continue
            # Com empate no valor mais comum abaixo de 100%, nenhum chega a 90%.
            comum = max(sorted(g["s"].unique()), key=lambda v: sum(v in vs for vs in valores.values()))
            if sum(comum in vs for vs in valores.values()) * 10 >= 9 * n:
                sabido = sum(comum in vs for vs in total.values())
            else:
                centro = _proximos(valores, -(-9 * n // 10))
                if centro is None:
                    continue
                sabido = sum(any(abs(v - centro) <= 0.1 * centro for v in vs) for vs in total.values())
            if sabido * 10 < 9 * len(total):
                reveladas += len(g)
        pessoas = grupos["p"].nunique()
        esperado.append({
            "k": int(pessoas.min()), "unicas": int(grupos.size()[pessoas == 1].sum()),
            "lMin": int(grupos["s"].nunique().min()), "reveladas": reveladas,
        })
    assert json.loads(saida.stdout) == esperado
    assert len({e["reveladas"] for e in esperado}) > 10 and len({e["k"] for e in esperado}) > 2
