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
