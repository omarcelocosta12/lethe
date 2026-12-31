# LETHE

[English](README.md) | **Português**

[![Testes](https://github.com/omarcelocosta12/lethe/actions/workflows/testes.yml/badge.svg)](https://github.com/omarcelocosta12/lethe/actions/workflows/testes.yml)

**Tirámos os nomes. Está anónimo?** O LETHE ataca um ficheiro "anonimizado", mostra quem ainda dá para identificar e ajuda a corrigi-lo.

![O ataque devolve os nomes a um ficheiro de hospital fictício, e a correção volta a tapá-los](docs/img/demo-pt.gif)

**[Abrir a demo LETHE Red Team](https://omarcelocosta12.github.io/lethe/ataque.html)** | **[Abrir o LETHE](https://omarcelocosta12.github.io/lethe/)**

## O que a demo mostra

Um hospital fictício quer partilhar 500 registos e apagou os nomes. Ficaram a data de nascimento, o código postal, o sexo e o diagnóstico.

| Ataque | Pergunta | Resultado no exemplo |
|---|---|---|
| **Isolar** | Há alguém único? | **494** das 500 pessoas |
| **Ligar** | Outra lista devolve os nomes? | **199** registos, com a lista de sócios de um clube |
| **Inferir** | O grupo conta o segredo? | 6 pessoas num grupo em que todas têm diabetes |

Reduzir a data ao ano e o código postal a 4 dígitos ainda deixa **62** registos ligados a um nome, mas só **25** ao nome certo. A correção recomendada na demo, escolhida à mão, resiste aos três ataques e mantém os 500 registos. Em troca, perde o código postal e só fica a década de nascimento. Não é a única opção: para o mesmo ficheiro, o LETHE sugere retirar a data de nascimento e manter 4 dígitos do código postal, o que perde um pouco menos de detalhe, pela medida que usa.

Os três ataques seguem os critérios das [Guidelines 02/2026 do CEPD sobre anonimização](https://www.edpb.europa.eu/system/files/2026-07/edpb_guidelines_202602_anonymisation_v1_en_0.pdf), versão 1.0, um rascunho de julho de 2026.

## O que há neste repositório

| Parte | O que faz |
|---|---|
| **LETHE Red Team** ([`docs/ataque.html`](docs/ataque.html)) | Os três ataques e a correção, sobre um exemplo fictício |
| **LETHE** ([`docs/index.html`](docs/index.html)) | Os mesmos ataques num CSV ou Excel teu, em português e inglês |
| **LETHE no terminal** ([`src/lethe`](src/lethe)) | Deteta dados pessoais, mede o k-anonimato e a l-diversidade e pseudonimiza, para automatizar |

Com um ficheiro teu, o LETHE também:

- **sugere a melhor correção**: a que resiste aos ataques testados com a menor perda de detalhe, poupando a coluna que mais te faz falta;
- **mostra que colunas mais expõem as pessoas**;
- **encontra emails, telefones, NIF e IBAN no meio do texto**, e tapa-os;
- **guarda um CSV corrigido e um relatório** para o DPO, com pseudónimos (HMAC) se quiseres.

As páginas correm no browser e o comando corre no teu computador. Nenhum ficheiro é enviado, e uma política de segurança faz o browser impedir que os scripts destas páginas enviem dados.

## Como sei que os cálculos estão certos

- O k-anonimato e a l-diversidade em JavaScript dão os mesmos valores que o [pyCANON](https://github.com/IFCA-Advanced-Computing/pyCANON) em 50 conjuntos de dados aleatórios.
- As duas páginas são testadas num browser real, incluindo que não fazem pedidos de rede depois de carregar.
- Um teste de força bruta confirma que, no exemplo, nenhuma das correções que o LETHE sabe fazer perde menos detalhe do que a sugerida e resiste aos ataques. Isto vale para a sugestão do LETHE, não para a correção escolhida à mão na demo.
- O CSV descarregado é contado outra vez com o pandas e tem de bater certo com o que a página disse.
- Os números acima são verificados por um teste: se o código mudar e eles não, o teste falha.

```bash
pip install -e ".[dev]" playwright && playwright install chromium
python -m pytest -q
node --test "tests/js/*.test.js"
```

## O que isto não prova

- **Resistir aos três ataques não quer dizer anónimo.** Quer dizer que resistiu a estes ataques, com estas colunas e esta lista.
- **És tu que dizes o que é cada coluna.** O LETHE sugere, mas uma escolha errada muda o resultado.
- **Não encontra nomes dentro de texto livre.** Vê tu colunas como as observações.
- **Não é a primeira ferramenta da área.** O [ARX](https://github.com/arx-deidentifier/arx) é muito mais completo para anonimizar dados a sério. O [Anonymeter](https://github.com/statice/anonymeter) mede os mesmos três riscos em dados sintéticos. O LETHE serve para mostrar o problema depressa e em português.

## Antes de usares: dois avisos importantes

**Pseudonimizar não é anonimizar.** Com os identificadores trocados por
pseudónimos, os dados continuam, em princípio, a ser dados pessoais para
efeitos do RGPD — partilhá-los continua a precisar de uma base legal. O
Comité Europeu para a Proteção de Dados (CEPD/EDPB) adotou em janeiro de
2025 orientações sobre pseudonimização que não fixam um teste claro para
saber quando uma pseudonimização é "suficientemente boa"; trata o resultado
desta ferramenta como uma redução de risco, nunca como uma garantia.

**k-anonimato sozinho engana.** Um k alto só diz que cada combinação de
quase-identificadores aparece em, pelo menos, k registos — mas se todos
esses registos partilharem o mesmo valor sensível (a mesma doença, o mesmo
salário), a privacidade está na mesma comprometida. É o chamado *ataque de
homogeneidade*. Por isso esta ferramenta calcula sempre l-diversity a par
do k-anonimato, sempre que declarares um atributo sensível.

Nada aqui substitui aconselhamento jurídico.

## Instalar o comando

```bash
pip install -e .
```

Requer Python 3.10+. As métricas de k-anonimato e l-diversity usam o
[pyCANON](https://github.com/IFCA-Advanced-Computing/pyCANON) — não há
motivo para reimplementar algo já publicado e revisto por pares.

## Exemplo completo (dados fictícios)

O ficheiro `tests/fixtures/exemplo.csv` tem 12 linhas de dados inventados:
NIFs e IBANs estruturalmente válidos (passam o dígito de controlo) mas que
não correspondem a nenhuma pessoa ou conta real — gerados com
`tests/geradores.py`.

### 1. Descobrir que colunas parecem ter dados pessoais

```bash
$ lethe scan tests/fixtures/exemplo.csv
Ficheiro: tests/fixtures/exemplo.csv  (utf-8-sig, separador ';')
12 linhas, 6 colunas.

nif: NIF (confiança 100%, 12/12 valores na amostra, nome da coluna sugere isto)
email: EMAIL (confiança 100%, 12/12 valores na amostra, nome da coluna sugere isto)
iban: IBAN (confiança 100%, 12/12 valores na amostra, nome da coluna sugere isto)
codigo_postal: sem sugestão
idade_faixa: sem sugestão
diagnostico: sem sugestão
```

`scan` nunca altera o ficheiro. É uma sugestão para confirmares — nomes e
moradas em texto livre não são detetados nesta fase (ver "O que não faz").

### 2. Medir o risco de reidentificação

```bash
$ lethe risk tests/fixtures/exemplo.csv --qi codigo_postal --qi idade_faixa --sensivel diagnostico
k-anonimato = 4 (o grupo mais pequeno de registos indistinguíveis entre si tem 4 linha(s))
l-diversity = 1 (dentro do grupo mais homogéneo, há 1 valor(es) distinto(s) de 'diagnostico')
Aviso: l=1 significa que existe pelo menos um grupo onde todos os registos
partilham o mesmo valor sensível (risco de ataque de homogeneidade), mesmo
que o k-anonimato pareça aceitável.
```

Este é exatamente o caso que o aviso acima descreve: **k=4 parece seguro,
mas l=1 mostra que há um grupo de 4 pessoas com o mesmo código postal e a
mesma faixa etária — e todas com o mesmo diagnóstico.** Sem calcular
l-diversity, esse risco passaria despercebido.

### 3. Pseudonimizar as colunas identificadas

A chave nunca é um argumento da linha de comandos (ficaria visível na
lista de processos do sistema). Usa uma variável de ambiente ou um
ficheiro com permissões restritas:

```bash
$ export LETHE_KEY="uma-chave-longa-e-aleatória-só-tua"
$ lethe pseudonymize tests/fixtures/exemplo.csv \
    --col nif:NIF --col email:EMAIL --col iban:IBAN \
    -o saida.csv
Escrito: saida.csv
  nif: 12 valor(es) pseudonimizado(s)
  email: 12 valor(es) pseudonimizado(s)
  iban: 12 valor(es) pseudonimizado(s)
```

Os pseudónimos são opacos de propósito (`NIF_4fec6e0ea2dc7f2b`, por
exemplo) — nunca um NIF ou IBAN sintético com dígito de controlo válido,
para nunca correr o risco de coincidir com o de uma pessoa real. São
determinísticos: o mesmo valor de entrada dá sempre o mesmo pseudónimo com
a mesma chave, o que permite juntar tabelas — mas por isso mesmo, **usa
uma chave por conjunto de dados**, a não ser que precises mesmo de cruzar
dois ficheiros pela mesma pessoa.

### 4. Gerar o relatório

```bash
$ lethe report tests/fixtures/exemplo.csv \
    --qi codigo_postal --qi idade_faixa --sensivel diagnostico \
    -o relatorio.html
Relatório escrito em: relatorio.html
```

O relatório (HTML, em PT-PT) junta a deteção e o risco, com os mesmos
avisos de enquadramento acima. Nunca mostra valores reais das colunas —
só contagens, nomes de colunas e métricas agregadas.

## Referência de comandos

| Comando | O que faz |
|---|---|
| `lethe scan FICHEIRO` | Sugere colunas candidatas a NIF, IBAN, e-mail ou telefone |
| `lethe pseudonymize FICHEIRO --col nome:TIPO -o SAIDA` | Pseudonimiza as colunas indicadas (NIF, IBAN, EMAIL, TELEFONE) |
| `lethe risk FICHEIRO --qi COL [--qi COL ...] [--sensivel COL]` | Calcula k-anonimato e, opcionalmente, l-diversity |
| `lethe report FICHEIRO [--qi ... --sensivel ...] -o relatorio.html` | Gera o relatório HTML combinando os dois acima |

## Como lida com CSVs portugueses

Deteta automaticamente o separador (`;` é comum em exportações do Excel
PT-PT, mas `,` também funciona) e tenta várias codificações por ordem
(`utf-8-sig`, `cp1252`, `latin-1`) até conseguir ler o ficheiro sem erros.
Todas as colunas são lidas como texto, nunca como número, para não perder
zeros à esquerda em códigos postais, NIFs ou IBANs.

## O que não faz (ainda, ou de todo)

- **Não deteta nomes nem moradas em texto livre.** Isso precisa de
  reconhecimento de entidades (ex.: Presidio + spaCy), fora do âmbito
  desta fase.
- **Não gera pseudónimos com formato válido** (um NIF sintético que passe
  o próprio validador de NIF). Foi uma escolha deliberada — ver acima.
- **Não junta várias tabelas automaticamente.**
- **Nunca regista nem imprime os valores originais** — nem no relatório,
  nem nos logs.

## Como foi feito

Fiz este projeto com o Claude, o assistente de IA da Anthropic, que escreveu a maior parte do código. Eu defini o objetivo, escolhi o caminho e aprovei o desenho. A [especificação e o plano](specs/) estão no repositório.

## Licença

MIT — ver [LICENSE](LICENSE).

A fonte incluída, Atkinson Hyperlegible Next, tem a [SIL Open Font License](docs/fontes/OFL.txt).
