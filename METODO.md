# Método e comparação com o ARX

Esta página diz como o LETHE conta e compara essas contagens com as de outra ferramenta.

## Como o LETHE conta

**Quem é uma pessoa.** Por omissão, cada registo conta como uma pessoa diferente. Se uma coluna disser de quem é cada registo, os grupos contam pessoas: alguém com cinco consultas é uma pessoa, não um grupo de cinco. O LETHE propõe essa coluna quando encontra valores repetidos numa coluna que identifica, e quem testa pode mudá-la. Registos sem esse identificador contam todos como uma só pessoa, para nunca fazerem um grupo parecer maior.

**Os três ataques.**

| Ataque | É conseguido quando |
|---|---|
| Isolar | há uma combinação de valores que pertence a uma só pessoa |
| Ligar | uma combinação pertence a uma só pessoa no ficheiro e aparece uma só vez na outra lista |
| Inferir | num grupo de 2 ou mais pessoas, pelo menos 90% têm o mesmo valor sensível |

**Valores próximos.** Se a coluna sensível for uma quantidade, como um salário, a inferência também é conseguida quando pelo menos 90% das pessoas do grupo cabem num intervalo cuja largura não passa de 10% do valor central. Saber que alguém ganha entre 1000 e 1009 € revela quase tanto como saber o valor exato.

**O que já se sabia.** Um grupo só conta na inferência se ensinar alguma coisa. Se 90% das pessoas do ficheiro inteiro já tiverem aquele valor, ou estiverem a menos de 10% dele, não conta. A comparação usa o ficheiro antes de se retirarem registos.

**Os quatro resultados.**

| Resultado | Significado |
|---|---|
| Ataque conseguido | há pelo menos um caso |
| Resistiu a este ataque | testou-se tudo o que fica no ficheiro e não há nenhum caso |
| Inconclusivo | não há nenhum caso no que se testou, mas ficou alguma coisa por testar |
| Não testado | não havia nada para testar |

Um resultado fica inconclusivo se houver registos com valores em falta ou ilegíveis nas colunas que identificam, se a outra lista os tiver (só para ligar), ou se o mesmo pseudónimo aparecer em vários registos. Neste último caso, quem juntar os registos de uma pessoa pode conseguir identificá-la, e o LETHE não testa isso.

Os limites de 90% e de 10% são escolhas do LETHE. As orientações do CEPD não fixam estes números.

**O que estas regras não veem:**

- pessoas que se identificam pela sequência dos seus registos, e não por um só;
- pessoas repetidas na outra lista, que contam como pessoas diferentes;
- datas sensíveis próximas umas das outras, porque a proximidade só se aplica a quantidades;
- valores sensíveis diferentes mas com o mesmo sentido, como duas formas da mesma doença;
- números com um só separador e três casas, como `1.234`: são ambíguos e leem-se como decimais.

Um teste com 60 conjuntos aleatórios confirma por força bruta, em Python, a contagem por pessoa e os valores próximos.

## Como o LETHE classifica as colunas

A classificação é uma sugestão. Conta o que ficar escolhido na página, e os três ataques são iguais seja qual for a origem da escolha. Cada sugestão traz os motivos e um de três graus de confiança. **O grau é uma regra, não uma probabilidade:** "alta" não quer dizer que acerta 95% das vezes.

| Confiança | Quando |
|---|---|
| Alta | o título e os valores concordam, ou os valores chegam por si: por exemplo, pelo menos 90% passam o dígito de controlo do NIF |
| Média | há um só sinal e nada o contradiz |
| Baixa | os sinais são fracos ou contradizem-se. A coluna fica "por rever", e os resultados avisam enquanto assim estiver |

**Dados sensíveis.** O título sozinho não chega. É preciso que os valores sejam termos conhecidos de saúde, religião, orientação sexual ou origem étnica, ou que pelo menos possam ser um dado desses: um salário tem de ser um número, e um código que nunca se repete não é um diagnóstico. Se os valores não confirmarem o título, a coluna fica em "Outra informação", por rever. Com menos de 10 valores preenchidos não dá para ver repetições, e o LETHE aceita o título com confiança média.

**Identificadores potenciais.** Um número de cliente identifica para quem tiver a lista que o liga ao nome. Fica em "Identifica sozinha". Uma coluna sem título reconhecido, mas com pelo menos 90% de valores diferentes, fica em "Outra informação", por rever.

**Classificações próprias.** São um nome dado por quem testa a um dos papéis que já existem. Aparecem no relatório e não mudam nenhum cálculo.

**O que a classificação não vê:** títulos noutras línguas, abreviaturas internas, termos sensíveis fora da lista e, em ficheiros grandes, o que só apareça depois dos primeiros valores preenchidos de cada coluna: 500 para reconhecer NIF, emails, telefones, IBAN, datas e números, e 2000 para o resto. A taxa de acerto ainda não foi medida em ficheiros reais.

## Perfis por área

Quem testa pode dizer que os dados são de saúde, recursos humanos, educação ou finanças. Isso só dá dicas: o que costuma identificar, o que costuma ser sensível, quem pode ter outra lista e que colunas convém rever.

O perfil **não muda nada nas contas**: não classifica colunas, não altera limites e não entra nos ataques. Um teste troca de perfil e confirma que os resultados, as classificações e o CSV guardado ficam iguais. O relatório diz que área foi escolhida.

As dicas são escolhas do LETHE, feitas a partir de casos comuns em cada área. Não são uma lista completa nem aconselhamento jurídico.

## Como se lê o resumo

O resumo não acrescenta medições: junta o que os três ataques mediram. **Não há uma nota global**, porque somar ataques diferentes daria um número sem significado definido.

| Frase | Quando |
|---|---|
| Este ficheiro expõe pessoas | há pelo menos uma forma medida de expor alguém |
| Ainda não dá para concluir | não há nenhuma, mas ficou um ataque inconclusivo ou por testar |
| O ficheiro resistiu aos três ataques testados | os três foram testados por inteiro e nenhum teve casos |

**Formas de expor alguém.** Contam-se à parte: registos únicos nas colunas que ajudam a identificar; mais registos únicos quando se juntam todas as colunas que ficam; registos com par único na outra lista; cada coluna sensível revelada pelo grupo; e dados pessoais que fiquem no meio do texto. É uma contagem de problemas, não uma medida de gravidade.

**O que fazer.** São regras fixas, conforme o resultado de cada ataque. Quando o ficheiro está no original, o conselho para isolar começa pela coluna sem a qual sobram menos registos únicos.

Todos os números são contagens do ficheiro. O LETHE não faz estimativas.

## Qualidade dos dados

Os avisos de qualidade apontam possíveis erros do ficheiro. Não entram no resumo nem mudam os ataques. Alguns explicam porque é que há registos por testar, e esses estão assinalados.

| Aviso | Regra |
|---|---|
| Sem valor | célula vazia ou só com espaços |
| Sinal de falta | "N/A", "-", "?", "desconhecido", erros do Excel e semelhantes |
| Inválido | data ou código postal impossível; nascimento no futuro ou antes de 1900; idade abaixo de 0 ou acima de 120; NIF, IBAN, email ou telefone que não passa a validação |
| Tipo inesperado | o valor não se lê como o tipo da coluna, por exemplo texto entre números |
| Formato diferente | registos fora do formato mais usado na coluna, em datas, códigos postais e casas decimais |
| Outra escrita | o mesmo valor com maiúsculas, acentos ou espaços diferentes |
| Muito afastado | em quantidades com 20 ou mais valores, mais de 3 amplitudes interquartis para lá dos quartis |
| Repetido | registo igual a outro em todas as colunas, em ficheiros com mais de 2 colunas |

A amplitude interquartil é a distância entre o valor abaixo do qual está um quarto dos registos e o valor abaixo do qual estão três quartos.

**O que não veem:** um valor errado mas possível, datas com dia e mês trocados que continuem válidas, e colunas em contradição entre si. Numa coluna de texto, um "N/A" conta nos ataques como um valor igual aos outros.

## Dados no meio do texto

Em colunas de texto, o LETHE procura dados pessoais e troca-os por etiquetas, como `[NOME]`. Não usa inteligência artificial nem serviços externos: são regras, listas e dígitos de controlo, tudo no browser.

- **Por formato:** email, IBAN, telefone português, NIF, código postal, matrícula e números de documento (cartão de cidadão, BI, NISS, utente, passaporte e carta de condução). IBAN e NIF só contam se o dígito de controlo estiver certo. Um número de documento sem essa prova só conta ao lado da palavra que o anuncia.
- **Data de nascimento:** só quando o texto diz que o é, por exemplo "nascido a". As outras datas não contam.
- **Nomes:** uma lista escrita à mão de nomes e apelidos frequentes em Portugal, incluindo nomes de origem brasileira, africana, ucraniana e indiana, junto com títulos ("Dra.") e palavras próximas ("filho", "em nome de"). Nomes que também são palavras, como Clara ou Rosa, precisam de mais um sinal.
- **Moradas:** tipo de via com nome e número de porta, ou depois de "mora em" e semelhantes.
- **Organizações:** palavras como "Hospital" ou "Escola" seguidas de nome próprio, ou formas jurídicas como "Lda.". Uma organização não é uma pessoa: o LETHE avisa, mas só a tapa a pedido, e não conta como forma de expor alguém.

Numa coluna que ajuda a identificar só se procuram os formatos, para não trocar um concelho por "[NOME]" e mudar os ataques.

### O que acerta e o que falha

Medido em 200 textos fictícios (`tests/fixtures/detecao-controlo.txt`), escritos à parte por um agente de IA que não viu as regras. As regras foram afinadas só com outro conjunto (`detecao-treino.txt`) e ficaram fechadas antes de uma única medição. As falhas não foram usadas para as melhorar.

| Dado | Tapados por inteiro |
|---|---|
| Nomes `[NOME]` | 73 de 78 |
| Moradas `[MORADA]` | 18 de 21 |
| Organizações `[ORGANIZACAO]` | 17 de 20 |
| Documentos `[DOCUMENTO]` | 12 de 13 |
| Datas de nascimento `[NASCIMENTO]` | 9 de 10 |
| Telefones `[TELEFONE]` | 12 de 12 |
| Códigos postais `[POSTAL]` | 11 de 11 |
| Emails `[EMAIL]` | 10 de 10 |
| NIF `[NIF]` | 10 de 10 |
| IBAN `[IBAN]` | 10 de 10 |
| Matrículas `[MATRICULA]` | 10 de 10 |

No total, 192 de 205. Das 80 linhas sem dados pessoais, 2 tiveram um aviso errado.

**Estes números não garantem nada em ficheiros reais.** A amostra é pequena e artificial: com 10 casos por tipo, uma falha muda o resultado em 10 pontos. Em textos reais, com mais erros e abreviaturas, conta com mais falhas.

**O que costuma escapar:** nomes fora da lista e sem apelido conhecido, alcunhas, iniciais, moradas sem tipo de via ou sem número, organizações conhecidas só pela marca, números com erros e texto noutras línguas. Uma descrição como "o único farmacêutico da aldeia" identifica alguém e não é detetada. Num texto com mais de 2000 caracteres, um dado cortado entre dois pedaços pode escapar.

## Juntar valores raros

Numa coluna de texto que ajuda a identificar, como a profissão, os valores de menos de 5 pessoas podem juntar-se em `[OUTROS]`. Perde-se menos do que retirar a coluna inteira.

- Contam-se pessoas e não registos, sempre no ficheiro original e antes de se retirar alguém.
- A outra lista é tratada da mesma maneira: o que não for comum no ficheiro passa também a `[OUTROS]`.
- Se só uma pessoa tiver um valor raro, fica sozinha em `[OUTROS]` e continua única. O ataque apanha-a.
- Juntar pessoas diferentes pode criar um grupo com o mesmo valor sensível. Por isso os três ataques correm sempre outra vez.

O limite de 5 é uma escolha do LETHE. As classes são automáticas: não dá para definir categorias à mão, porque isso obrigava a mostrar os valores do ficheiro.

## Antes e depois

A comparação junta duas medições feitas com as mesmas regras: uma ao ficheiro original, outra ao ficheiro com as correções escolhidas. Não acrescenta nenhuma conta nova aos ataques.

| Mudança | Quando |
|---|---|
| Desceu, subiu ou igual | o número de registos apanhados, comparado nos dois ficheiros |
| Sem comparação | um dos dois lados não foi testado |

Cada coluna sensível compara-se consigo própria. Como retirar registos também faz descer as contagens, cada número aparece com o total testado, e a parte "O que se perde" diz quantos registos ficaram.

**O que não diz:** que o ficheiro corrigido é anónimo. Uma contagem mais baixa vale só para estes ataques, com estas colunas e esta lista. Quem tiver o original pode voltar a ligar os registos.

**O que conta como "antes".** As colunas que identificam sozinhas ficam de fora dos dois lados, porque o LETHE parte do princípio de que são tratadas ao guardar.

## Relatório

O relatório sai em PDF ou em HTML, com o mesmo conteúdo. Só tem nomes de colunas e contagens, nunca valores do ficheiro. Os parágrafos do CEPD citados foram confirmados no original (versão 1.0, para consulta pública, adotada em 7 de julho de 2026) em 2 de janeiro de 2027: isolamento, 55 a 58; ligação, 60 a 63; inferência, 67.

O PDF é criado pela janela de impressão do browser, sem bibliotecas. As páginas saem numeradas no Chrome e no Edge. O Firefox ainda não suporta essa numeração, e no Safari não foi testada.

## Limites dos ficheiros

| Limite | Valor |
|---|---|
| Tamanho do ficheiro | 50 MB |
| Excel depois de descomprimido, no total | 200 MB |
| Registos | 300 000 |
| Colunas | 1000 |
| Células | 4 milhões |
| Elementos no XML de um Excel | 24,6 milhões |

Acima disto o ficheiro é recusado, com o motivo. Enquanto lê ou calcula, a página não responde.

Tempos num computador portátil, com dados inventados, medidos uma vez em 02/01/2027. Variam com a máquina e com o ficheiro.

| | Chromium | Firefox | WebKit (motor do Safari) |
|---|---|---|---|
| CSV de 100 000 registos e 8 colunas: ler | 0,9 s | 1,0 s | 0,6 s |
| O mesmo: atacar | 1,4 s | 1,8 s | 1,2 s |
| O mesmo: sugerir a correção | 6,3 s | 6,3 s | 5,5 s |
| Excel de 300 000 registos e 13 colunas: ler | 8 s | 27,5 s | 18,2 s |

Com 300 000 registos em CSV, no Chromium: ler 2,6 s, atacar 5 s e sugerir 13,2 s, com cerca de 760 MB de memória no fim. Num telemóvel, usa ficheiros mais pequenos.

De um Excel leem-se só os valores de uma folha. As fórmulas não são calculadas: conta o último resultado que o Excel guardou. As macros de um `.xlsm` não são lidas nem executadas. Um ficheiro com `DOCTYPE` no XML é recusado. Ficheiros com palavra-passe e `.xls` antigos não são suportados.

O limite de elementos existe porque um Excel de 190 KB, feito de propósito, podia prender a página sem fim. As proteções e os limites de segurança estão em [`SECURITY.md`](SECURITY.md), em inglês.

## Comparação com o ARX

O [ARX](https://github.com/arx-deidentifier/arx) é uma ferramenta de referência em anonimização. Comparam-se aqui as contagens do LETHE com as dele no exemplo fictício de 500 registos.

Feita em 31/12/2026, com a biblioteca `libarx` 3.9.2, Java Temurin 21.0.13.1 e Node.js 26.13.

### Resultado

**As contagens coincidem nos 64 casos testados.** São as 32 combinações possíveis de níveis das três colunas (data de nascimento, código postal e sexo), cada uma com e sem retirar grupos com menos de 5 pessoas.

Em cada caso comparam-se seis números: registos que ficam, registos únicos, k, registos em grupos com menos de 5 pessoas, l e registos únicos quando quem ataca também sabe o diagnóstico. O ARX generaliza os dados com hierarquias próprias, sem usar código do LETHE.

| Nascimento / postal / sexo | Grupo mínimo | Ficam | Únicos | k | l | Únicos com o diagnóstico |
|---|---|---|---|---|---|---|
| original / original / original | não | 500 | 494 | 1 | 1 | 494 |
| ano / 4 dígitos / original | não | 500 | 171 | 1 | 1 | 412 |
| década / 4 dígitos / original | 5 | 499 | 0 | 6 | 3 | 63 |
| década / removido / original | 5 | 500 | 0 | 28 | 5 | 0 |
| removida / 4 dígitos / original | não | 500 | 0 | 55 | 5 | 0 |

- **k** é o tamanho do grupo mais pequeno de pessoas com os mesmos valores.
- **l** é o menor número de diagnósticos diferentes dentro de um grupo.

### A escolha da correção é diferente

Pediu-se ao ARX a melhor solução com k ≥ 5, l ≥ 2 e até 10% de registos retirados, segundo cinco medidas de perda.

| Medida do ARX | Solução do ARX | Ficam |
|---|---|---|
| Loss, Precision e Discernibility | década / 4 dígitos / original | 499 |
| Non-uniform entropy e Average class size | ano / 2 dígitos / removido | 493 |

O LETHE rejeita as duas, porque faz mais uma pergunta: alguém continua único se quem ataca também souber o diagnóstico? Na primeira solução há 63 pessoas nessa situação e na segunda 84, números que o ARX confirma quando se inclui essa coluna. O ARX não está errado: respondeu às condições que lhe foram dadas, e essa não estava entre elas.

A página para ficheiros próprios sugere, para este exemplo, retirar a data de nascimento e manter 4 dígitos do código postal (perda 0,521). A demo recomenda outra correção, escolhida à mão: década de nascimento sem código postal (perda 0,570). Ambas resistem aos três ataques testados.

### O que esta comparação não confirma

- **Ligar.** Os 199 registos ligados a nomes, e os 62 depois da primeira redução, não foram confirmados pelo ARX. Ele estima o risco a partir de um modelo da população, mas não cruza duas listas como o LETHE.
- **Inferir.** Só o l foi comparado. A regra do LETHE, que assinala grupos em que 90% ou mais têm o mesmo diagnóstico, não foi.
- **Outros ficheiros.** O exemplo não tem valores em falta nem colunas numéricas, e tem um registo por pessoa, por isso os outros casos ficaram de fora.
- **Anonimato.** Números iguais mostram que as contas batem certo, não que um ficheiro é anónimo.

### Um pormenor do ARX

Quando se permite retirar linhas e todas as colunas ficam apagadas, o ARX conta as 500 linhas como retiradas. Sem essa permissão, conta um grupo de 500, como o LETHE. Por isso a comparação só permite retirar linhas quando o ARX não encontra solução sem o fazer.

### Repetir

Precisa de um JDK 17 ou mais recente e da [`libarx-3.9.2.jar`](https://github.com/arx-deidentifier/arx/releases/tag/v3.9.2) (licença Apache 2.0). Não estão incluídos no repositório.

```bash
node scripts/arx/comparar.js /caminho/para/java /caminho/para/libarx-3.9.2.jar
```

O comando mostra os 64 casos e termina com erro se algum for diferente.
