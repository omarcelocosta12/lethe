# LETHE no terminal: manual

Manual completo do comando `lethe`. Para conhecer o projeto, começa pelo [README](README.pt.md).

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

Deteta automaticamente o separador (`;`, `,` ou tabulação) pela linha de
títulos e a codificação (UTF-16 com marca inicial, `utf-8-sig`, `cp1252`,
`latin-1`) pelo ficheiro inteiro. Se umas aspas não fecharem bem, recusa o
ficheiro e diz a linha, em vez de o ler mal.
Todas as colunas são lidas como texto, nunca como número, para não perder
zeros à esquerda em códigos postais, NIFs ou IBANs.

Ao escrever um CSV, um valor que o Excel pudesse executar como fórmula
(começado por `=`, `+`, `-` ou `@`) leva um `'` antes. Números e telefones
ficam como estão.

## O que não faz (ainda, ou de todo)

- **Conta linhas, não pessoas.** Se alguém aparecer em várias linhas, o
  `risk` dá um k maior do que o real. A página do LETHE conta pessoas.
- **Não testa linhas com quase-identificadores vazios.** O `risk` diz
  quantas são e avisa que o resultado é inconclusivo.

- **Não deteta nomes nem moradas em texto livre.** Isso precisa de
  reconhecimento de entidades (ex.: Presidio + spaCy), fora do âmbito
  desta fase.
- **Não gera pseudónimos com formato válido** (um NIF sintético que passe
  o próprio validador de NIF). Foi uma escolha deliberada — ver acima.
- **Não junta várias tabelas automaticamente.**
- **Nunca regista nem imprime os valores originais** — nem no relatório,
  nem nos logs.
