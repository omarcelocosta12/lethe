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

- **sugere o que é cada coluna e diz porquê**: com confiança alta, média ou baixa, e pede-te que revejas as incertas;
- **dá dicas para a tua área**: saúde, recursos humanos, educação ou finanças, sem mudar nenhum resultado;
- **deixa-te escolher a folha do Excel** e avisa de colunas vazias, linhas desalinhadas e repetições;
- **resume os três ataques e diz o que fazer a seguir**, sem uma nota global que não queria dizer nada;
- **avisa de possíveis erros nos dados**, como valores em falta, inválidos ou muito afastados, à parte do risco para as pessoas;
- **sugere a melhor correção**: a que resiste aos ataques testados com a menor perda de detalhe, poupando a coluna que mais te faz falta;
- **mostra que colunas mais expõem as pessoas**;
- **encontra dados pessoais no meio de texto em português**, como nomes, moradas, telefones e números de documento, e tapa-os;
- **compara o antes e o depois**: o que foi feito ao ficheiro, o que mudou em cada ataque, o que ainda falha e o detalhe que se perdeu;
- **guarda um CSV corrigido e um relatório em PDF ou HTML** para o DPO, com pseudónimos (HMAC) se quiseres. O relatório não certifica que os dados são anónimos.

Se alguém tiver vários registos, o LETHE conta pessoas e não registos. E se não conseguir testar tudo, diz "Inconclusivo" em vez de "Resistiu". As regras estão no [`METODO.md`](METODO.md).

As páginas correm no browser e o comando corre no teu computador. Nenhum ficheiro é enviado, e uma política de segurança faz o browser bloquear pedidos de rede diretos feitos pelos scripts destas páginas. O [`SECURITY.md`](SECURITY.md), em inglês, diz que proteções há, como foram testadas e que limites têm.

## Linha de comandos

Precisa de Python 3.10 ou mais recente.

```bash
pip install -e .
lethe scan tests/fixtures/exemplo.csv
lethe risk tests/fixtures/exemplo.csv --qi codigo_postal --qi idade_faixa --sensivel diagnostico
```

O segundo comando dá um k-anonimato de 4, que parece aceitável, e uma l-diversidade de 1, que não é: há um grupo de quatro pessoas com o mesmo diagnóstico. O [manual da linha de comandos](COMANDOS.md) explica todos os comandos.

## Como sei que os cálculos estão certos

- O k-anonimato e a l-diversidade em JavaScript dão os mesmos valores que o [pyCANON](https://github.com/IFCA-Advanced-Computing/pyCANON) em 50 conjuntos de dados aleatórios.
- A contagem por pessoa e a deteção de valores próximos são confirmadas por força bruta, em Python, noutros 60.
- No exemplo, as contagens de isolamento, k e l coincidem com as do [ARX](https://github.com/arx-deidentifier/arx) nos 64 casos comparados. O [`METODO.md`](METODO.md) mostra os resultados, o que o ARX não confirma e como repetir.
- As duas páginas são testadas em Chromium, Firefox e WebKit, o motor do Safari, incluindo que não fazem pedidos de rede depois de carregar.
- Um teste de força bruta confirma que, no exemplo, nenhuma das correções que o LETHE sabe fazer perde menos detalhe do que a sugerida e resiste aos ataques. Isto vale para a sugestão do LETHE, não para a correção escolhida à mão na demo.
- O CSV descarregado é contado outra vez com o pandas e tem de bater certo com o que a página disse.
- Os números acima são verificados por um teste: se o código mudar e eles não, o teste falha.

```bash
pip install -e ".[dev]" playwright && playwright install chromium
python -m pytest -q
npm ci && npm run check
```

## O que isto não prova

- **Resistir aos três ataques não quer dizer anónimo.** Quer dizer que resistiu a estes ataques, com estas colunas e esta lista.
- **Dados pseudonimizados continuam, em princípio, a ser dados pessoais** para o RGPD.
- **És tu que dizes o que é cada coluna.** O LETHE sugere, mas uma escolha errada muda o resultado.
- **A confiança de uma sugestão é uma regra, não uma probabilidade.** A taxa de acerto não foi medida em ficheiros reais.
- **Os ficheiros têm limites:** 50 MB, 300 000 registos e 4 milhões de células.
- **Falha alguns dados pessoais dentro de texto livre.** Em [200 textos fictícios](METODO.md#o-que-acerta-e-o-que-falha) tapou por inteiro 192 de 205 dados, e 73 de 78 nomes. Conta com mais falhas em ficheiros reais e vê tu colunas como as observações.
- **Não é a primeira ferramenta da área.** O [ARX](https://github.com/arx-deidentifier/arx) é muito mais completo para anonimizar dados a sério. O [Anonymeter](https://github.com/statice/anonymeter) mede os mesmos três riscos em dados sintéticos. O LETHE serve para mostrar o problema depressa e em português.

Nada aqui substitui aconselhamento jurídico.

## Como foi feito

Eu defini o objetivo, escolhi o caminho e aprovei o desenho. A [especificação e o plano](specs/) estão no repositório.

## Licença

MIT — ver [LICENSE](LICENSE).

A fonte incluída, Atkinson Hyperlegible Next, tem a [SIL Open Font License](docs/fontes/OFL.txt).
