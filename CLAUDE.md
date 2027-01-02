# LETHE

Ferramenta de teste de reidentificação, em português e inglês. Serve para mostrar o problema e como primeira triagem de um ficheiro antes de ser partilhado. Responde-lhe em português de Portugal, sem jargão desnecessário.

## Partes

- `docs/ataque.html`: demo LETHE Red Team, só com dados fictícios. UI em `ataque-ui.js`, textos em `textos.js`.
- `docs/index.html`: ficheiros próprios (CSV e Excel). UI em `lethe-ui.js`, com as peças das etapas de importação em `importar-ui.js`, as do resumo e da qualidade em `painel-ui.js` e as do antes e depois em `comparar-ui.js`, textos em `textos-lethe.js`; o que lá faltar vem de `textos.js`.
- `src/lethe/`: linha de comandos em Python (scan, pseudonymize, risk, report). Não tem os três ataques. Manual em `COMANDOS.md`.
- `docs/` é a pasta do GitHub Pages: tudo o que lá estiver fica público.

Cálculos em `docs/js/`, sem DOM: `generalizar.js` (níveis), `ataques.js` (isolar, ligar, inferir), `classificar.js` (o que é cada coluna, com confiança e motivos), `analise.js` (ficheiro qualquer), `painel.js` (resumo, vulnerabilidades e o que fazer), `qualidade.js` (possíveis erros dos dados), `sugerir.js` (correção com menor perda), `comparar.js` (antes e depois), `perfis.js` (dicas por área), `texto-livre.js` (dados no meio do texto, com as listas de `nomes-pt.js`). `xlsx.js` lê Excel sem bibliotecas, mas usa o DOMParser do browser.

## Comandos

```bash
pip install -e ".[dev]" playwright && playwright install chromium
python -m pytest -q
npm ci && npm run check              # ESLint, tipos e testes de JavaScript
LETHE_BROWSER=firefox python -m pytest -q tests/test_pagina.py tests/test_pagina_lethe.py tests/test_seguranca.py   # ou webkit
node scripts/textos-html.js          # depois de mudar textos: volta a escrever o português no HTML
python scripts/gerar_exemplo.py      # refaz docs/exemplo
python -m http.server -d docs 8000   # ver as páginas
node scripts/arx/comparar.js JAVA LIBARX_JAR   # comparar com o ARX, ver METODO.md
```

ESLint e TypeScript só servem para desenvolver: o site continua sem build nem dependências. Corre `npm run check` e o pytest antes de cada commit. Escreve primeiro o teste que falha.

## Regras que não se quebram

- Nunca dizer que um ficheiro está "anónimo", "seguro" ou "conforme". Só: ataque conseguido, resistiu a este ataque, inconclusivo, não testado.
- Zero registos testados é "não testado", nunca sucesso.
- Enquanto ficar no ficheiro algum registo por testar, o resultado é "inconclusivo", nunca "resistiu".
- Os grupos contam pessoas quando há uma coluna que diz de quem é cada registo. `sugerir.js` tem uma contagem rápida própria, que tem de seguir as mesmas regras de `ataques.js`.
- As regras estão em `METODO.md`. Mudar uma regra é mudar também esse texto e a versão (`pyproject.toml`, `__init__.py`, `relatorio.js`).
- Com ficheiros do utilizador, ecrã e relatório mostram só contagens e nomes de colunas. Nomes de pessoas só na demo fictícia.
- A confiança de uma classificação é uma regra com motivos à vista, nunca uma probabilidade. Os motivos levam códigos e proporções, nunca valores. Nenhuma coluna é sensível só pelo título.
- A classificação não mexe nos ataques: `analisar` só usa papel, tipo, nível e tratamento.
- Sem nota global nem verde: o resumo é uma frase e contagens, e "resistiu" aparece em azul-tinta.
- A qualidade dos dados fica separada do risco: não entra no resumo nem nos ataques.
- Deteção no texto: afina-se só com `detecao-treino.txt`. Não abras as falhas de `detecao-controlo.txt` para melhorar regras: os acertos publicados deixavam de ser independentes. `node tests/js/medir-detecao.js FICHEIRO` mede.
- O relatório é construído em DOM com `textContent` e serve o PDF e o HTML (`relatorio.js`). O PDF é a impressão do browser: numa página de teste, troca `window.print` antes de carregar no botão. Leva sempre a declaração de que não é uma certificação.
- "Antes e depois": descer uma contagem nunca se descreve como ficheiro anónimo.
- Os perfis por área só dão dicas. Nenhum cálculo pode ler `perfis.js`: há testes que o confirmam.
- Um ficheiro nunca é de confiança. Cada proteção da leitura tem um teste com um ficheiro hostil (`tests/test_seguranca.py` e `test_pagina_lethe.py`). Mudar proteções ou limites é mudar também `SECURITY.md`.
- Objetos indexados por títulos de colunas criam-se sem herança (`Object.create(null)`) se alguma vez se perguntar por uma chave que pode não existir.
- Nada fica guardado no browser. O histórico local só se faz quando houver domínio próprio: em `github.io` o armazenamento é partilhado com os outros sites da conta.
- A linha de comandos nunca grava por cima do original.
- Nada sai do browser. A CSP tem `connect-src 'none'` e não admite scripts nem estilos no HTML. Sem bibliotecas externas nem passo de compilação.
- Generalizar sempre os dois ficheiros antes de ligar. Só um daria uma falsa proteção.
- A inferência compara com o ficheiro antes de se retirarem linhas (`referencia`). Sem isso, um ficheiro reduzido a um só diagnóstico parecia seguro.
- O HTML já traz os textos em português, para a página se ler antes dos scripts. Um teste falha se ficarem diferentes dos de `textos*.js`.
- Textos: as duas línguas têm as mesmas chaves. Dados entram com `textContent`.
- Os números do README são confirmados por um teste em `exemplo.test.js`.

## Estado em 02/01/2027

Feito: demo, página para ficheiros próprios, correção sugerida, relatório para o DPO, testes automáticos, README nas duas línguas, contagens do exemplo comparadas com o ARX (`METODO.md`), contagem por pessoa, resultado inconclusivo e valores próximos (versão 0.2.0). Importação em quatro etapas, com escolha da folha, limites, motivos e confiança (versão 0.3.0). Resumo, recomendações por ataque e qualidade dos dados (versão 0.4.0). Nomes, moradas, documentos e organizações em texto português, com acertos medidos (versão 0.5.0). Comparação antes e depois, junção de valores raros e relatório em PDF (versão 0.6.0). Perfis por área e reforço da segurança (versão 0.7.0). Testes em Firefox e WebKit, abertura mais rápida e imagem de partilha (versão 0.8.0).

O repositório é público e a demo está em https://omarcelocosta12.github.io/lethe/ataque.html. Um push para `main` publica a pasta `docs/`. O workflow só publica depois de os testes passarem.

Por fazer:
- Histórico local, só com contagens e com consentimento, à espera de domínio próprio.
- Opcional: comando `lethe attack`.

As Guidelines 02/2026 do CEPD eram um rascunho. Verificar se já há versão final antes de mexer nas referências. Os parágrafos citados foram confirmados na versão 1.0 em 02/01/2027.

Desenho e decisões: `specs/2026-12-31-lethe-red-team-design.md`.
