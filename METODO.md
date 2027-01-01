# Método e comparação com o ARX

O [ARX](https://github.com/arx-deidentifier/arx) é uma ferramenta de referência em anonimização. Esta página compara as contagens do LETHE com as dele no exemplo fictício de 500 registos.

Feita em 31/12/2026, com a biblioteca `libarx` 3.9.2, Java Temurin 21.0.13.1 e Node.js 26.13.

## Resultado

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

## A escolha da correção é diferente

Pediu-se ao ARX a melhor solução com k ≥ 5, l ≥ 2 e até 10% de registos retirados, segundo cinco medidas de perda.

| Medida do ARX | Solução do ARX | Ficam |
|---|---|---|
| Loss, Precision e Discernibility | década / 4 dígitos / original | 499 |
| Non-uniform entropy e Average class size | ano / 2 dígitos / removido | 493 |

O LETHE rejeita as duas, porque faz mais uma pergunta: alguém continua único se quem ataca também souber o diagnóstico? Na primeira solução há 63 pessoas nessa situação e na segunda 84, números que o ARX confirma quando se inclui essa coluna. O ARX não está errado: respondeu às condições que lhe foram dadas, e essa não estava entre elas.

A página para ficheiros próprios sugere, para este exemplo, retirar a data de nascimento e manter 4 dígitos do código postal (perda 0,521). A demo recomenda outra correção, escolhida à mão: década de nascimento sem código postal (perda 0,570). Ambas resistem aos três ataques testados.

## O que esta comparação não confirma

- **Ligar.** Os 199 registos ligados a nomes, e os 62 depois da primeira redução, não foram confirmados pelo ARX. Ele estima o risco a partir de um modelo da população, mas não cruza duas listas como o LETHE.
- **Inferir.** Só o l foi comparado. A regra do LETHE, que assinala grupos em que 90% ou mais têm o mesmo diagnóstico, não foi.
- **Outros ficheiros.** O exemplo não tem valores em falta nem colunas numéricas, por isso esses casos ficaram de fora.
- **Anonimato.** Números iguais mostram que as contas batem certo, não que um ficheiro é anónimo.

## Um pormenor do ARX

Quando se permite retirar linhas e todas as colunas ficam apagadas, o ARX conta as 500 linhas como retiradas. Sem essa permissão, conta um grupo de 500, como o LETHE. Por isso a comparação só permite retirar linhas quando o ARX não encontra solução sem o fazer.

## Repetir

Precisa de um JDK 17 ou mais recente e da [`libarx-3.9.2.jar`](https://github.com/arx-deidentifier/arx/releases/tag/v3.9.2) (licença Apache 2.0). Não estão incluídos no repositório.

```bash
node scripts/arx/comparar.js /caminho/para/java /caminho/para/libarx-3.9.2.jar
```

O comando mostra os 64 casos e termina com erro se algum for diferente.
