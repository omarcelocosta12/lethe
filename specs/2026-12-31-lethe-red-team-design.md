# LETHE Red Team: especificação

Data: 2026-12-31. Tamanho: projeto. Estado: à espera de aprovação do Marcelo.

Marcação usada: **[M]** decidido ou aprovado pelo Marcelo; **[P]** proposta de quem escreveu, a corrigir se não servir.

## 1. Intenção

Uma página que ataca um CSV "anonimizado" e mostra se ainda dá para chegar às pessoas. **[M]**

- **Para quê:** peça principal do portfolio no GitHub, para recrutadores de segurança e proteção de dados, e útil com clientes. **[M]**
- **Vagas-alvo:** GRC e privacidade. **[P]**
- **O que tem de provar:** que o autor sabe atacar, medir, corrigir e explicar em termos de RGPD.

**Sucesso:** alguém que nunca viu o projeto abre o link, carrega num botão e percebe o problema em menos de 60 segundos. Depois encontra no repositório testes, limites e método que aguentam perguntas numa entrevista.

## 2. Objetivos e limites

**Objetivos**
1. Demo com um clique, sem ficheiro e sem instalação.
2. Três ataques, um por cada critério do CEPD: isolar, ligar, inferir.
3. Correção interativa, com o risco e a perda de utilidade lado a lado.
4. Relatório para um encarregado de proteção de dados (DPO).
5. Cálculos verificados contra uma implementação independente.

**Fora do âmbito da v1**
- Comando `lethe attack` na CLI (candidato à v2).
- Privacidade diferencial, dados sintéticos como técnica de proteção, texto livre, imagens.
- Estimar o risco na população inteira. A v1 mede só o que está nos ficheiros.
- Procurar pessoas na internet ou em fontes públicas.

**Falha mesmo que funcione, se:**
- disser "anónimo", "seguro" ou "conforme com o RGPD";
- servir para identificar pessoas reais (ver secção 6);
- enviar um único byte dos ficheiros para fora do browser;
- apresentar um número sem dizer o que ele mede.

## 3. Base legal do método

Fonte: CEPD, *Guidelines 02/2026 on Anonymisation*, versão 1.0, 7 de julho de 2026.
https://www.edpb.europa.eu/system/files/2026-07/edpb_guidelines_202602_anonymisation_v1_en_0.pdf

É um **rascunho para consulta pública**, encerrada a 30 de outubro de 2026. Em 31/12/2026 não foi encontrada versão final. A página e o relatório mostram sempre a versão e a data usadas. Antes de publicar, confirmar se já há versão final e ler no original os parágrafos citados (os parágrafos abaixo vêm de uma leitura assistida, e a tabela do par. 97 e o anexo 1 ficaram por ler).

| Critério | Ideia | Parágrafos |
|---|---|---|
| Sem isolamento de registos | Nenhuma combinação única de atributos corresponde a uma só pessoa. Testa-se só com os dados. | 55 a 58 |
| Sem ligação | Nenhum registo se liga, com certeza ou alta probabilidade, a um registo de outro conjunto. Exige saber que outros conjuntos existem. | 60 a 63 |
| Sem inferência | Não se tira uma conclusão específica e relevante sobre uma pessoa, que dependa dos dados e não de conhecimento geral. | 67 |

**Consequência para o produto:**
- Passar os três testes permite *presumir* anonimato (par. 52 e 95). Os nossos testes são uma aproximação e não esgotam os critérios.
- Falhar um **não** torna os dados automaticamente pessoais: obriga a mais análise (par. 52, 95 e 96).
- Por isso os resultados são só três: **"Ataque conseguido"**, **"Resistiu a este ataque"** e **"Não testado"**. Não há nota global nem selo.

## 4. Abordagens

| | Como | Troca |
|---|---|---|
| **A. Página nova dentro do LETHE (escolhida)** | `docs/ataque.html`, com módulos novos em JavaScript simples e reaproveitando `csv.js` e `report.js` | Alojamento grátis e dados no browser. Obriga a repetir em JS o que o Python já faz, daí os testes cruzados. |
| B. Python com servidor (Streamlit ou FastAPI) | Reutiliza pandas e pyCANON | Os ficheiros teriam de sair do computador de quem usa. Contradiz o projeto. |
| C. Repositório novo | Nome e página próprios | Duplica código e divide a atenção. O LETHE sozinho fica mais fraco. |

O desenho com tudo no browser foi aprovado **[M]**. Pôr a página no repositório do LETHE é **[P]**.

## 5. O que se vê

```
LETHE Red Team
"Tirámos os nomes. Está anónimo?"

[ Atacar o exemplo ]     [ Usar os meus ficheiros ]

 1 ISOLAR      ▓▓▓▓▓▓▓▓░░  N em 500 são únicos
 2 LIGAR       registo 217 -> "Marta Exemplo" · diagnóstico: ...
 3 INFERIR     N pessoas em grupos com o mesmo diagnóstico

 CORRIGIR      nascimento [dia | ano | década]
               postal     [7 díg. | 4 | 2 | remover]
               risco  antes ──▶ depois     utilidade antes ──▶ depois

 [ Relatório para o DPO ]
```

1. **Entrada.** Uma frase e dois botões.
2. **Isolar.** Conta quantas pessoas são únicas pelas colunas escolhidas.
3. **Ligar.** Os nomes da lista fictícia aparecem ao lado dos registos "anónimos". É o momento principal da demo, com animação curta que respeita `prefers-reduced-motion`.
4. **Inferir.** Mostra um grupo em que ninguém é único, mas todos têm o mesmo diagnóstico.
5. **Corrigir.** Cada controlo volta a correr os três ataques.
6. **Relatório.** Descarrega o ficheiro.

Funciona em telemóvel (360 px), por teclado e com contraste AA. Texto em português de Portugal, com botão para inglês **[P]**: um recrutador internacional tem de perceber a demo. Os textos ficam todos num só ficheiro.

## 6. Regras contra mau uso

- **Só o exemplo mostra nomes e linhas concretas.** Com ficheiros do utilizador, os três ataques devolvem apenas contagens e percentagens, no ecrã e no relatório.
- Antes de carregar um segundo ficheiro, a página pede confirmação de que a pessoa tem legitimidade para fazer o teste. Cruzar dados pessoais também é um tratamento de dados.
- Nenhum valor original entra no relatório, na consola ou em `localStorage`.
- `Content-Security-Policy` com `default-src 'none'`, `script-src 'self'`, `style-src 'self'`, `img-src 'self' data:` e `connect-src 'none'`. Assim o browser bloqueia pedidos de rede feitos pelos scripts.

## 7. Cálculos

Vocabulário: **A** é o ficheiro atacado, **B** é a lista auxiliar com identidades. Um *grupo* é o conjunto de linhas de A com os mesmos valores nas colunas escolhidas.

**Normalização, igual em A e B:** retirar espaços nas pontas, ignorar maiúsculas e acentos, e ler datas em `AAAA-MM-DD` ou `DD/MM/AAAA`. Uma data inválida conta como valor em falta. Uma linha com algum valor em falta nas colunas escolhidas fica fora do teste, e o número dessas linhas é mostrado.

Todas as percentagens usam como denominador as linhas testadas de A, exceto onde se diz outra coisa.

### 7.1 Isolar
- Valor principal: linhas em grupos de tamanho 1.
- Também: menor grupo (k), e linhas em grupos com menos de 5.
- Segunda linha, mais exigente: o mesmo cálculo com **todas** as colunas, porque o critério do CEPD fala da combinação de atributos sem a limitar às colunas escolhidas.
- Ataque conseguido se existir pelo menos uma linha única em qualquer dos dois cálculos. O ecrã separa-os.

### 7.2 Ligar
- O utilizador indica que coluna de A corresponde a cada coluna de B.
- **Ligação única:** a combinação aparece exatamente uma vez em A e uma vez em B.
- Resultado: número de ligações únicas e percentagem de A.
- Ataque conseguido se houver pelo menos uma. Sem ficheiro B, o resultado é "Não testado".
- Aviso fixo: se B não incluir toda a gente, uma ligação única pode ser falsa.
- No exemplo, como a verdade é conhecida, mostra-se também quantas ligações estão certas.

### 7.3 Inferir
- Precisa de uma coluna sensível. Sem ela, "Não testado".
- Só grupos com 2 ou mais linhas, para não contar outra vez os casos de 7.1.
- Um grupo **revela** quando o valor mais frequente cobre pelo menos 90% das linhas e esse valor cobre menos de 90% do ficheiro original, antes de se retirarem linhas. A segunda condição afasta o que já se saberia sem o grupo. O limiar de 90% é **[P]**, visível e ajustável entre 50% e 100%.
- Resultado: linhas em grupos que revelam, e a menor l-diversidade.
- Ataque conseguido se existir pelo menos um grupo que revela.

### 7.4 Corrigir

| Tipo de coluna | Níveis |
|---|---|
| Data | original, ano, década, removida |
| Código postal | 7 dígitos, 4, 2, removida |
| Número | original, faixas de 5, faixas de 10, removida |
| Categoria | original, removida |

- O utilizador confirma o tipo de cada coluna. A página só sugere.
- Opção extra: retirar as linhas em grupos com menos de *k* pessoas (k de 2 a 20, valor inicial 5).
- A mesma generalização aplica-se a B antes de voltar a ligar. Sem isto, a ligação falharia só por formato e daria uma falsa sensação de proteção.
- **Utilidade:** percentagem de linhas mantidas e, por coluna, valores distintos antes e depois. Não há um índice único, porque a utilidade depende do fim.
- O CSV corrigido pode ser descarregado.

## 8. Dados do exemplo

Gerados por `scripts/gerar_exemplo.py`, com semente fixa e sem dados de pessoas reais.

- **A, "hospital":** 500 linhas com nascimento, código postal, sexo e diagnóstico, sem nomes.
- **B, "clube desportivo":** 800 linhas com nome, nascimento, código postal e sexo. 200 pessoas estão também em A.
- Os nomes combinam listas curtas, com apelidos claramente fictícios (Exemplo, Fictício, Teste). As instituições e a localidade são inventadas.
- Um ficheiro `verdade.json` guarda as correspondências, para medir os acertos.

O gerador tem de garantir, e os testes confirmam: maioria das linhas de A únicas; pelo menos 100 ligações únicas; pelo menos um grupo que revela o diagnóstico; e uma combinação de correções que leva os três ataques a "Resistiu" mantendo pelo menos 80% das linhas. Os números da página e do README saem do código, nunca são escritos à mão.

## 9. Relatório

HTML autónomo, como o atual, com folha de estilo para impressão. O PDF faz-se com "Guardar como PDF" do browser, sem acrescentar uma biblioteca **[P]**.

Conteúdo: nome e resumo SHA-256 dos ficheiros, data, versão do LETHE e das orientações do CEPD; colunas usadas e linhas excluídas; os três resultados com o respetivo parágrafo; correções aplicadas com antes e depois; o que não foi testado; e um espaço para a decisão e assinatura do DPO. Termina com: *"Este relatório regista o resultado de ataques concretos. Não certifica anonimização e não substitui aconselhamento jurídico."*

## 10. Estrutura

| Ficheiro | Responsabilidade |
|---|---|
| `docs/ataque.html`, `docs/css/ataque.css` | Página |
| `docs/js/ataques.js` | Isolar, ligar, inferir. Funções puras, sem DOM. |
| `docs/js/generalizar.js` | Normalização e níveis da secção 7.4. Funções puras. |
| `docs/js/ataque-relatorio.js` | Relatório |
| `docs/js/ataque-ui.js`, `docs/js/textos.js` | Interação e textos PT/EN |
| `docs/exemplo/` | Dados do exemplo, incluídos como ficheiros `.js` por causa de `connect-src 'none'` |
| `scripts/gerar_exemplo.py` | Gerador |
| `tests/js/` | Testes com `node --test`, sem dependências |

Sem framework e sem passo de compilação, como o resto do LETHE.

**A corrigir no que já existe**
1. `docs/index.html` tem no fim um `<script type="module">` que não pertence ao projeto (veio da pré-visualização no Claude). Retirar.
2. O README diz "Não tem interface gráfica", mas tem. Corrigir.
3. `idSeguro()` em `app.js` pode dar o mesmo id a duas colunas com símbolos diferentes. Usar o índice da coluna.
4. Um CSV com cabeçalhos repetidos perde dados em silêncio em `csv.js`. Recusar com mensagem clara.
5. Ligar as duas páginas entre si.

## 11. Verificação

- **Casos feitos à mão** para cada ataque: tudo único, tudo igual, valores em falta, B vazio, B com repetidos, limiar exato de 90%.
- **Teste cruzado:** k e l calculados em JS iguais aos do pyCANON em 50 conjuntos aleatórios com semente fixa.
- **Comparação com o ARX:** feita uma vez, à mão, no exemplo, e registada em `METODO.md` com versão e capturas.
- **Privacidade:** teste em browser que falha se houver algum pedido de rede depois de a página carregar, ou se um valor original aparecer no relatório.
- **Conteúdo hostil:** cabeçalhos e valores com HTML não executam nada. No CSV descarregado, valores iniciados por `=`, `+`, `-` ou `@` são neutralizados.
- **Desempenho:** 10 000 linhas em menos de 2 segundos num portátil comum.
- GitHub Actions corre os testes de Python e JS em cada envio.

## 12. O que o repositório mostra a um recrutador

- **README**, em inglês com versão portuguesa: GIF de 20 segundos, link da demo, o problema em três frases, como funciona e limites.
- **`METODO.md`**: fórmulas, ligação aos parágrafos do CEPD e comparação honesta com ARX, Anonymeter e howunique (verificar cada um antes de escrever).
- **`AMEACAS.md`**: quem ataca, o que sabe e o que fica fora.
- **Caso de estudo** de uma página: "Como identifiquei N de 500 pacientes fictícios sem nomes".

## 13. Ordem de entrega

1. Cálculos e gerador, com testes.
2. Demo do exemplo, do primeiro ecrã à correção.
3. Ficheiros do utilizador e relatório.
4. Correções da secção 10, documentação e publicação.

O ponto 2 já é mostrável sozinho.

**Só o Marcelo pode fazer ou autorizar:** tornar o repositório público e ativar o GitHub Pages. Está privado, e em 31/12/2026 o link da demo que está no README não abriu.

## 14. Fica ao critério de quem constrói

Cores e tipografia (coerentes com o LETHE atual), textos exatos, animação e organização interna dos módulos.
