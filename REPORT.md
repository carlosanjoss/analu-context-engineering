# Avaliação do montador de contexto

## Qwen 2.5 3B no Ollama local

Uma execução, 25 cenários fictícios por variante, chamadas alternadas e temperatura zero. Cada cenário começa com uma agenda independente. A medição inclui o processamento completo de cada turno; houve uma chamada de aquecimento antes das medições.

| Medida | Baseline | Compacto |
|---|---:|---:|
| Casos corretos | 25/25 | 25/25 |
| Tokens de entrada reportados | 13147 | 9050 |
| Tokens de saída reportados | 792 | 801 |
| Latência média (ms) | 2467.2 | 1482.5 |
| Tarifas de API | US$ 0 | US$ 0 |

Redução de tokens de entrada reportados: 31.2%. As tarifas são zero porque o modelo roda localmente; energia e hardware não foram medidos.

Os resultados não demonstram superioridade geral. Cenários parafraseados não são independentes; latência depende do hardware, estado do modelo e cache. A medição do Ollama corresponde aos contadores retornados, não a cobrança de terceiros.

Na primeira rodada, a data de “quinta que vem” divergiu da regra do desafio nas duas variantes. O cálculo das datas relativas passou a usar o calendário da clínica no código, com testes de regressão aplicados às duas variantes. Também aumentamos a capacidade do provedor para medir a conversa longa no baseline. A rodada inicial não é diretamente comparável à final.

### Casos que não passaram
Nenhum.

## Verificação sem provedor

O modelo determinístico de referência acertou 25/25 em cada variante. Esse modo verifica a implementação sem depender de um LLM e não mede a qualidade do modelo local. O contexto compacto usou 37.152 unidades conservadoras contra 56.920 do baseline.

Evidências completas: [Ollama](eval-ollama.json) e [referência determinística](eval-reference.json) e [rodada inicial](eval-ollama-initial.json).
