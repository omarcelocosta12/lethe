"""Gera os dados fictícios da demo do LETHE Red Team.

Nenhuma linha corresponde a uma pessoa real: tudo sai de um gerador
pseudoaleatório com semente fixa. Uso: python scripts/gerar_exemplo.py
"""

from __future__ import annotations

import json
import random
from datetime import date, timedelta
from pathlib import Path

DESTINO = Path(__file__).resolve().parent.parent / "docs" / "exemplo"

NOMES = {
    "F": ["Marta", "Inês", "Sofia", "Beatriz", "Carla", "Helena", "Joana", "Rita", "Teresa", "Vera"],
    "M": ["Tiago", "Rui", "Nuno", "Pedro", "Hugo", "André", "Bruno", "Diogo", "Miguel", "Vasco"],
}
MEIOS = ["Alves", "Barros", "Campos", "Dias", "Faria", "Lopes", "Matos", "Neves", "Pires", "Rocha"]
APELIDOS = ["Exemplo", "Fictício", "Teste", "Amostra", "Inventado"]
DIAGNOSTICOS = ["asma", "diabetes", "hipertensão", "enxaqueca", "anemia"]
POSTAIS = [f"{base}-{fim:03d}" for base in range(4900, 4904) for fim in (10, 45, 120, 233, 310, 402)]

N_HOSPITAL, N_CLUBE, N_COMUNS = 500, 800, 200


def _pessoa(rng: random.Random) -> dict[str, str]:
    inicio, fim = date(1940, 1, 1), date(1999, 12, 31)
    nascimento = inicio + timedelta(days=rng.randrange((fim - inicio).days + 1))
    return {
        "nascimento": nascimento.isoformat(),
        "codigo_postal": rng.choice(POSTAIS),
        "sexo": rng.choice("FM"),
    }


def gerar(semente: int = 2026) -> tuple[list[dict], list[dict], list[tuple[int, int]]]:
    """Devolve (hospital, clube, pares certos [índice no hospital, índice no clube])."""
    rng = random.Random(semente)
    pessoas = [_pessoa(rng) for _ in range(N_HOSPITAL - 6)]
    hospital = [{**p, "diagnostico": rng.choice(DIAGNOSTICOS)} for p in pessoas]
    # Datas de nascimento desconhecidas, registadas a 1 de janeiro: um grupo de seis
    # em que ninguém é único, mas todos têm o mesmo diagnóstico.
    grupo = {"nascimento": "1950-01-01", "codigo_postal": POSTAIS[0], "sexo": "F"}
    hospital += [{**grupo, "diagnostico": "diabetes"} for _ in range(6)]

    clube = [dict(p) for p in pessoas[:N_COMUNS]]
    clube += [_pessoa(rng) for _ in range(N_CLUBE - N_COMUNS)]
    clube = [
        {"nome": f"{rng.choice(NOMES[p['sexo']])} {rng.choice(MEIOS)} {rng.choice(APELIDOS)}", **p}
        for p in clube
    ]

    ordem_h = rng.sample(range(N_HOSPITAL), N_HOSPITAL)
    ordem_c = rng.sample(range(N_CLUBE), N_CLUBE)
    onde_h = {antigo: novo for novo, antigo in enumerate(ordem_h)}
    onde_c = {antigo: novo for novo, antigo in enumerate(ordem_c)}
    verdade = sorted((onde_h[i], onde_c[i]) for i in range(N_COMUNS))
    return [hospital[i] for i in ordem_h], [clube[i] for i in ordem_c], verdade


def para_js(hospital: list[dict], clube: list[dict], verdade: list[tuple[int, int]]) -> str:
    def bloco(linhas: list) -> str:
        return "[\n" + ",\n".join(json.dumps(l, ensure_ascii=False) for l in linhas) + "\n]"

    return (
        "/* Gerado por scripts/gerar_exemplo.py. Dados fictícios: não editar à mão. */\n"
        "(typeof window !== 'undefined' ? window : globalThis).LetheExemplo = {\n"
        f"hospital: {bloco(hospital)},\nclube: {bloco(clube)},\nverdade: {bloco(verdade)},\n}};\n"
    )


def main() -> None:
    hospital, clube, verdade = gerar()
    DESTINO.mkdir(parents=True, exist_ok=True)
    (DESTINO / "dados.js").write_text(para_js(hospital, clube, verdade), encoding="utf-8")
    (DESTINO / "verdade.json").write_text(json.dumps(verdade) + "\n", encoding="utf-8")
    print(f"Escrito em {DESTINO}")


if __name__ == "__main__":
    main()
