# LETHE

Ferramenta de teste de reidentificação, em português e inglês. Serve para mostrar o problema e como primeira triagem de um ficheiro antes de ser partilhado. Responde-lhe em português de Portugal, sem jargão desnecessário.

## Partes

- `docs/ataque.html`: demo LETHE Red Team, só com dados fictícios. UI em `ataque-ui.js`, textos em `textos.js`.
- `docs/index.html`: ficheiros próprios (CSV e Excel). UI em `lethe-ui.js`, textos em `textos-lethe.js`; o que lá faltar vem de `textos.js`.
- `src/lethe/`: linha de comandos em Python (scan, pseudonymize, risk, report). Não tem os três ataques. Manual em `COMANDOS.md`.
- `docs/` é a pasta do GitHub Pages: tudo o que lá estiver fica público.

Cálculos em `docs/js/`, sem DOM: `generalizar.js` (níveis), `ataques.js` (isolar, ligar, inferir), `analise.js` (ficheiro qualquer), `sugerir.js` (correção com menor perda), `texto-livre.js` (dados no meio do texto). `xlsx.js` lê Excel sem bibliotecas, mas usa o DOMParser do browser.

## Comandos

```bash
pip install -e ".[dev]" playwright && playwright install chromium
python -m pytest -q
node --test "tests/js/*.test.js"
python scripts/gerar_exemplo.py      # refaz docs/exemplo
python -m http.server -d docs 8000   # ver as páginas
node scripts/arx/comparar.js JAVA LIBARX_JAR   # comparar com o ARX, ver METODO.md
```

Corre os dois conjuntos de testes antes de cada commit. Escreve primeiro o teste que falha.

## Regras que não se quebram

- Nunca dizer que um ficheiro está "anónimo", "seguro" ou "conforme". Só: ataque conseguido, resistiu a este ataque, não testado.
- Zero registos testados é "não testado", nunca sucesso.
- Com ficheiros do utilizador, ecrã e relatório mostram só contagens e nomes de colunas. Nomes de pessoas só na demo fictícia.
- Nada sai do browser. A CSP tem `connect-src 'none'` e não admite scripts nem estilos no HTML. Sem bibliotecas externas nem passo de compilação.
- Generalizar sempre os dois ficheiros antes de ligar. Só um daria uma falsa proteção.
- A inferência compara com o ficheiro antes de se retirarem linhas (`referencia`). Sem isso, um ficheiro reduzido a um só diagnóstico parecia seguro.
- Textos: as duas línguas têm as mesmas chaves. Dados entram com `textContent`.
- Os números do README são confirmados por um teste em `exemplo.test.js`.

## Estado em 01/01/2027

Feito: demo, página para ficheiros próprios, correção sugerida, relatório para o DPO, testes automáticos, README nas duas línguas, contagens do exemplo comparadas com o ARX (`METODO.md`).

O repositório é público e a demo está em https://omarcelocosta12.github.io/lethe/ataque.html. Um push para `main` publica logo a pasta `docs/` no GitHub Pages.

Por fazer:
- Opcional: comando `lethe attack`.

As Guidelines 02/2026 do CEPD eram um rascunho. Verificar se já há versão final antes de mexer nas referências. Os parágrafos citados vêm de uma leitura assistida e convém confirmá-los no original.

Desenho e decisões: `specs/2026-12-31-lethe-red-team-design.md`.
