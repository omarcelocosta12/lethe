# LETHE Red Team, demo: plano de implementação

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: usar superpowers:subagent-driven-development ou superpowers:executing-plans, tarefa a tarefa. Os passos usam caixas `- [ ]`.

**Objetivo:** uma página em que, com um clique, se ataca um ficheiro fictício "anonimizado", se vê os nomes reaparecer e se corrige o problema.

**Arquitetura:** duas bibliotecas JavaScript puras (generalizar e atacar), um gerador de dados em Python e uma página estática que os liga. Tudo corre no browser. Os cálculos são comparados com o pyCANON.

**Tecnologias:** JavaScript sem framework nem compilação, Python 3.10+, `node --test`, pytest, Playwright só nos testes.

**Especificação:** `specs/2026-12-31-lethe-red-team-design.md`

**Âmbito:** etapas 1 e 2 da secção 13. Ficam para um segundo plano: ficheiros do utilizador, relatório, CSV corrigido, comparação com o ARX, `METODO.md`, `AMEACAS.md`, README, GitHub Actions, correções ao código antigo e publicação.

## Restrições globais

- Resultados possíveis: `conseguido`, `resistiu`, `nao_testado`. Na página: "Ataque conseguido", "Resistiu a este ataque", "Não testado".
- A página nunca diz que os dados estão "seguros" ou "conformes", nem afirma que estão anónimos.
- CSP: `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'none'`. Logo, sem scripts nem estilos dentro do HTML.
- Módulos no padrão existente: função imediata que publica `global.LetheXxx`. Nomes e comentários em português.
- Textos em português de Portugal, com botão para inglês, todos em `docs/js/textos.js`.
- Os números mostrados vêm sempre do cálculo.
- Funciona a 360 px, por teclado, com contraste AA e `prefers-reduced-motion`.
- A página mostra: "CEPD, Guidelines 02/2026, versão 1.0 (rascunho), 7 de julho de 2026".
- Commits locais no ramo `lethe-red-team`. Nada é enviado para o GitHub sem autorização.

## Foco da revisão

1. **Datas impossíveis ou vazias** (`31/02/1980`): contam como em falta, e a linha sai do teste e é contada. (Tarefa 1 e 2)
2. **Generalizar só um dos ficheiros:** a ligação falharia pelo formato e pareceria proteção. (Tarefas 2 e 4)
3. **Tudo removido ou suprimido:** com zero linhas testadas, o resultado é `nao_testado`, nunca `resistiu`, e a percentagem é 0 e não `NaN`. (Tarefa 2)
4. **Pessoa repetida em B:** não é ligação única. (Tarefa 2)
5. **Mudar as correções depressa ou trocar de idioma a meio:** os resultados correspondem aos controlos visíveis e não voltam ao início. (Tarefa 4)

## Ficheiros

| Ficheiro | Ação | Responsabilidade |
|---|---|---|
| `docs/js/generalizar.js` | criar | Normalizar, generalizar, suprimir |
| `docs/js/ataques.js` | criar | Isolar, ligar, inferir |
| `scripts/gerar_exemplo.py` | criar | Gerar os dados fictícios |
| `docs/exemplo/dados.js`, `docs/exemplo/verdade.json` | gerados | Dados e correspondências |
| `docs/js/textos.js`, `docs/js/ataque-ui.js` | criar | Textos e interação |
| `docs/ataque.html`, `docs/css/ataque.css` | criar | Página |
| `tests/js/*.test.js`, `tests/test_cruzado.py`, `tests/test_exemplo.py`, `tests/test_pagina.py` | criar | Testes |

Comandos: `node --test "tests/js/*.test.js"` e `python -m pytest -q`.

---

### Tarefa 1: normalizar e generalizar

**Ficheiros:** criar `docs/js/generalizar.js`, `tests/js/generalizar.test.js`.

**Interfaces. Produz `LetheGeneralizar`:**
- `normalizarTexto(valor): string`
- `lerData(valor): {ano, mes, dia} | null`
- `generalizarValor(valor, tipo, nivel): string | null`; `null` é valor em falta
- `NIVEIS`: `{data: ['original','ano','decada','removida'], postal: ['original','4','2','removida'], numero: ['original','faixa5','faixa10','removida'], categoria: ['original','removida']}`
- `generalizarLinhas(linhas, config): linhas`, com `config = {coluna: {tipo, nivel}}`. Devolve cópias; colunas fora de `config` ficam iguais.
- `suprimirPequenos(linhas, colunas, minimo): {linhas, retiradas}`

- [ ] **Passo 1: testes que falham**

```js
g('07/03/1984', 'data', 'original') === '1984-03-07'
g('1984-03-07', 'data', 'ano')      === '1984'
g('1984-03-07', 'data', 'decada')   === '1980-1989'
g('31/02/1980', 'data', 'ano')      === null
g('4700-123', 'postal', 'original') === '4700123'
g('4700-123', 'postal', '4')        === '4700'
g('4700-123', 'postal', '2')        === '47'
g('37', 'numero', 'faixa5')         === '35-39'
g('37', 'numero', 'faixa10')        === '30-39'
g(' Diabetes Á ', 'categoria', 'original') === 'diabetes a'
g('qualquer', 'data', 'removida')   === '*'
g('', 'categoria', 'original')      === null
```
  Mais dois: `generalizarLinhas` não altera a entrada; `suprimirPequenos` com grupos de 5 e 4 e mínimo 5 devolve 5 linhas e `retiradas === 4`.
- [ ] **Passo 2:** correr e ver falhar por módulo inexistente.
- [ ] **Passo 3:** implementar. `removida` dá sempre `'*'`, mesmo com o valor em falta.
- [ ] **Passo 4:** correr; tudo passa.
- [ ] **Passo 5:** commit `feat: generalização de datas, códigos postais e categorias`.

### Tarefa 2: os três ataques

**Ficheiros:** criar `docs/js/ataques.js`, `tests/js/ataques.test.js`, `tests/js/correr.js`, `tests/test_cruzado.py`.

**Interfaces.** Recebe linhas já passadas por `generalizarLinhas`; `null` é valor em falta. **Produz `LetheAtaques`:**
- `isolar(linhas, colunas): {estado, testadas, excluidas, unicas, percentagem, k, emGruposPequenos, indicesUnicos}`; grupo pequeno tem menos de 5
- `ligar(a, b, pares): {estado, testadas, excluidas, percentagem, ligacoes}`, com `pares = [{a, b}]` e `ligacoes = [{indiceA, indiceB}]`
- `inferir(linhas, colunas, sensivel, limiar = 0.9): {estado, testadas, excluidas, reveladas, percentagem, lMin, grupos}`, com `grupos = [{indices, valor, proporcao}]` só com os que revelam
- Percentagens de 0 a 100, sem arredondar.

- [ ] **Passo 1: testes que falham**
  - `isolar`: valores `x,x,y` dão `unicas 1`, `k 1`, `conseguido`; `x,x` dá `resistiu`; uma linha com `null` dá `excluidas 1`.
  - `ligar`: única em A e em B dá uma ligação com os índices certos; repetida em B dá 0; repetida em A dá 0; `b` a `null` dá `nao_testado`.
  - `ligar` depois de generalizar A e B para `ano` encontra o par; generalizar só A não o encontra.
  - `inferir`: 9 iguais em 10 (90%), num ficheiro em que esse valor cobre menos de 90%, revela 10 linhas; 8 em 10 não revela; valor que cobre 90% ou mais do ficheiro não revela; grupo de 1 é ignorado; sem coluna sensível dá `nao_testado`.
  - Os três com lista vazia: `nao_testado` e `percentagem === 0`.
  - Desempenho: 10 000 linhas pelos três ataques em menos de 2 000 ms.
- [ ] **Passo 2:** correr e ver falhar.
- [ ] **Passo 3:** implementar. Chave do grupo: `JSON.stringify` dos valores, para que nenhum carácter nos dados junte dois grupos. `lMin` considera todos os grupos, incluindo os de 1, para coincidir com o pyCANON.
- [ ] **Passo 4:** correr; passa.
- [ ] **Passo 5: teste cruzado.** `tests/js/correr.js` lê `{linhas, colunas, sensivel}` em JSON do stdin e escreve `{k, lMin}`. `test_cruzado.py` gera 50 conjuntos com `random.Random(2026)` (20 a 200 linhas, 2 a 4 colunas, 2 a 6 valores por coluna) e exige `k` e `lMin` iguais a `k_anonymity` e `l_diversity`.
- [ ] **Passo 6:** correr pytest; os 36 testes atuais e o novo passam.
- [ ] **Passo 7:** commit `feat: ataques de isolamento, ligação e inferência`.

### Tarefa 3: dados fictícios

**Ficheiros:** criar `scripts/gerar_exemplo.py`, `tests/js/exemplo.test.js`, `tests/test_exemplo.py`; gerar `docs/exemplo/dados.js` e `docs/exemplo/verdade.json`.

**Interfaces. Produz** `globalThis.LetheExemplo = {hospital, clube}`:
- `hospital`: 500 linhas `{nascimento, codigo_postal, sexo, diagnostico}`
- `clube`: 800 linhas `{nome, nascimento, codigo_postal, sexo}`
- `verdade.json`: lista de 200 pares `[indiceHospital, indiceClube]`
- `gerar(semente=2026) -> tuple[list, list, list]`

**Decisões dos dados**
- Cinco diagnósticos (asma, diabetes, hipertensão, enxaqueca, anemia), com pesos parecidos.
- Nomes próprios comuns com os apelidos `Exemplo`, `Fictício`, `Teste`, `Amostra`, `Inventado`.
- Seis linhas do hospital partilham nascimento `1950-01-01`, código postal, sexo e diagnóstico `diabetes`. Representam datas desconhecidas registadas a 1 de janeiro, e dão o grupo que revela sem ninguém ser único.
- Hospital "de Vila Inventada" e clube "Desportivo de Vila Inventada".

- [ ] **Passo 1: testes que falham**
  - Python: `gerar()` duas vezes dá o mesmo; tamanhos 500, 800 e 200; nenhuma linha do hospital tem `nome`; todos os apelidos são da lista; os ficheiros guardados são iguais ao que `gerar()` produz.
  - JS, dados originais e colunas nascimento, postal e sexo: `isolar().percentagem > 50`; pelo menos 100 ligações, e pelo menos 95% delas presentes em `verdade.json`; `inferir` revela pelo menos 6 linhas.
  - JS, correção recomendada (nascimento `decada`, postal `removida`, sexo original, mínimo 5 nas colunas escolhidas): os três ataques dão `resistiu`, `isolar` com **todas** as colunas também, e ficam pelo menos 400 linhas.
- [ ] **Passo 2:** correr e ver falhar.
- [ ] **Passo 3:** implementar. Se a correção recomendada não passar, ajustar pesos ou semente, nunca os testes nem os ataques.
- [ ] **Passo 4:** correr; passa.
- [ ] **Passo 5:** commit `feat: dados fictícios do exemplo, com semente fixa`.

### Tarefa 4: a página

**Ficheiros:** criar `docs/ataque.html`, `docs/css/ataque.css`, `docs/js/textos.js`, `docs/js/ataque-ui.js`, `tests/test_pagina.py`; acrescentar em `docs/index.html` uma ligação para `ataque.html`.

**Interfaces.** Usa `LetheGeneralizar`, `LetheAtaques`, `LetheExemplo`. Produz `LetheTextos = {pt: {...}, en: {...}}`.

**O que se vê**
1. Título "Tirámos os nomes. Está anónimo?", uma frase, o botão **Atacar o exemplo** e cinco linhas do ficheiro sem nomes.
2. **Isolar:** `N em 500` e uma grelha de 500 pontos, com os únicos destacados. Segunda linha: o mesmo com todas as colunas.
3. **Ligar:** seis registos, com o nome a surgir ao lado do diagnóstico, e "N ligações, X% certas", calculado com a verdade embutida em `dados.js` (`LetheExemplo.verdade`).
4. **Inferir:** o maior grupo que revela, com o diagnóstico comum.
5. **Corrigir:** controlos de nascimento, postal, sexo e mínimo por grupo (desligado, 2 a 20), botão **Aplicar correção recomendada** e **Repor**. Antes e depois de cada ataque, linhas mantidas e valores distintos por coluna.
6. **O que isto não prova:** três frases, a referência ao CEPD e uma ligação ao LETHE.

O botão "Usar os meus ficheiros" não aparece nesta versão. Antes de desenhar, usar a skill `frontend-design`.

- [ ] **Passo 1: testes de browser que falham** (Playwright, servidor local; saltam se não houver browser)
  - Antes do clique não há nenhum nome do clube na página; depois do clique há pelo menos seis.
  - O número de únicos no ecrã é igual ao de `LetheAtaques.isolar`.
  - A correção recomendada mostra três vezes "Resistiu a este ataque" e deixa de mostrar nomes.
  - Mudar cinco controlos seguidos deixa resultados iguais aos calculados para o estado final.
  - Trocar para inglês depois de corrigir mantém os valores e muda os textos; `pt` e `en` têm as mesmas chaves.
  - Retirar todas as linhas mostra "Não testado".
  - Nenhum pedido de rede depois de carregar; nenhum erro na consola, incluindo de CSP.
  - A 360 px não há deslocamento horizontal; dá para completar tudo só com o teclado.
- [ ] **Passo 2:** correr e ver falhar.
- [ ] **Passo 3:** implementar. Um só objeto de estado e uma função `desenhar()` que recalcula tudo a partir dele. Generalizar sempre A e B com a mesma `config`. Inserir dados com `textContent`.
- [ ] **Passo 4:** correr todos os testes; passam.
- [ ] **Passo 5:** ver capturas a 360 e 1280 px, antes e depois da correção, e corrigir o que estiver ilegível.
- [ ] **Passo 6:** commit `feat: demo do LETHE Red Team`.
- [ ] **Passo 7:** entregar ao Marcelo a demo para abrir e as capturas.

---

## Revisão própria

- **Cobertura:** secções 5, 7.1 a 7.4 e 8 da especificação estão nas tarefas 1 a 4. Da secção 6 aplicam-se a CSP e a ausência de rede. As restantes estão listadas em "Âmbito" como segundo plano.
- **Desvio:** `LetheExemplo` inclui também `verdade`, porque a CSP impede a página de ler o `.json`. O ficheiro `.json` mantém-se para os testes.
- **Nomes:** iguais entre tarefas.
