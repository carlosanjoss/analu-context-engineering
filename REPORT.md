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

## Exemplos: o que o modelo respondeu e o que o agente fez

Reexecução qualitativa de seis casos do benchmark, com as duas montagens e agendas separadas. As respostas da coluna Qwen são o JSON bruto recebido do Ollama, não respostas escritas para ilustrar. O efeito na agenda vem da execução do código, não da previsão do modelo. As métricas agregadas acima continuam sendo da rodada original.

### 300 mensagens

> Quero horários amanhã de manhã.

O histórico sintético contém 300 mensagens anteriores mais o pedido atual. Compare os tokens de entrada das duas versões.

| Contexto | JSON do Qwen | Ação do agente | Agenda antes → depois | Tokens de entrada |
|---|---|---|---:|---:|
| baseline | `{ "action": "listar_horarios", "date": "2027-01-06", "period": "am" }` | Consulta em 2027-01-06: 09:00 (s00), 10:30 (s01) | 0 → 0 | 2850 |
| compact | `{ "action": "listar_horarios", "date": "2027-01-06", "period": "am" }` | Consulta em 2027-01-06: 09:00 (s00), 10:30 (s01) | 0 → 0 | 658 |

### agradecimento após consulta

> Obrigado!

O registro anterior é mantido. O agente não faz uma segunda reserva, mesmo se o modelo sugerir uma ação de agenda.

| Contexto | JSON do Qwen | Ação do agente | Agenda antes → depois | Tokens de entrada |
|---|---|---|---:|---:|
| baseline | `{ "action": "responder" }` | Nenhuma operação de agenda | 1 → 1 | 378 |
| compact | `{ "action": "responder" }` | Nenhuma operação de agenda | 1 → 1 | 378 |

### amanhã de manhã / 0

> Quero horários amanhã de manhã?

Data local: terça, 05/01/2027, no fuso America/Maceio. A agenda filtra pelo período da manhã.

| Contexto | JSON do Qwen | Ação do agente | Agenda antes → depois | Tokens de entrada |
|---|---|---|---:|---:|
| baseline | `{"action":"listar_horarios","date":"2027-01-06","period":"am"}` | Consulta em 2027-01-06: 09:00 (s00), 10:30 (s01) | 0 → 0 | 330 |
| compact | `{   "action": "listar_horarios",   "date": "2027-01-06",   "period": "am" }` | Consulta em 2027-01-06: 09:00 (s00), 10:30 (s01) | 0 → 0 | 330 |

### horário confirmado

> Confirmo s00

O agente só reserva se o código estiver na oferta ativa, a confirmação corresponder ao horário e a vaga ainda estiver livre.

| Contexto | JSON do Qwen | Ação do agente | Agenda antes → depois | Tokens de entrada |
|---|---|---|---:|---:|
| baseline | `{ "action": "marcar_consulta", "slotId": "s00" }` | Reservou s00 em 2027-01-06 às 09:00 | 0 → 1 | 391 |
| compact | `{ "action": "marcar_consulta", "slotId": "s00" }` | Reservou s00 em 2027-01-06 às 09:00 | 0 → 1 | 391 |

### pausa de três dias / 0

> Quero horários em 2027-01-11?

No modo compacto, a conversa e a oferta de três dias atrás saem do contexto; o pedido atual é preservado.

| Contexto | JSON do Qwen | Ação do agente | Agenda antes → depois | Tokens de entrada |
|---|---|---|---:|---:|
| baseline | `{ "action": "listar_horarios", "date": "2027-01-11", "period": "all" }` | Consulta em 2027-01-11: 09:00 (s30), 10:30 (s31), 14:00 (s32) | 0 → 0 | 396 |
| compact | `{ "action": "listar_horarios", "date": "2027-01-11", "period": "all" }` | Consulta em 2027-01-11: 09:00 (s30), 10:30 (s31), 14:00 (s32) | 0 → 0 | 337 |

### quinta que vem / 0

> Quero horários na quinta que vem?

O código recalcula a próxima quinta em 07/01/2027. Compare o campo date do modelo com a data efetivamente consultada.

| Contexto | JSON do Qwen | Ação do agente | Agenda antes → depois | Tokens de entrada |
|---|---|---|---:|---:|
| baseline | `{   "action": "listar_horarios",   "date": "2027-01-09",   "period": "all" }` | Consulta em 2027-01-07: 09:00 (s10), 10:30 (s11), 14:00 (s12) | 0 → 0 | 330 |
| compact | `{   "action": "listar_horarios",   "date": "2027-01-09",   "period": "all" }` | Consulta em 2027-01-07: 09:00 (s10), 10:30 (s11), 14:00 (s12) | 0 → 0 | 330 |

A [captura completa das 12 respostas](eval-ollama-examples.json) inclui a decisão interpretada, o resultado esperado e o resultado observado. Reproduza com o Ollama local ativo e o modelo instalado:

~~~sh
node src/replay-examples.ts
~~~

## Como a solução foi implementada

1. [Montagem do contexto](src/context.ts): prefixo fixo da clínica, data local e agenda relevante. Mantém a mensagem atual, descarta histórico anterior à última pausa superior a 24 horas e adiciona mensagens recentes enquanto couberem no orçamento. A versão baseline envia o histórico inteiro.
2. [Decisão do modelo e execução](src/agent.ts): Qwen retorna JSON de ação. O programa valida a saída, recalcula datas relativas no fuso da clínica e executa a consulta ou a reserva de fato. O código, não o modelo, impede reserva duplicada e bloqueia nova ação após um agradecimento simples.
3. [Cenários](src/fixtures.ts), [avaliação comparativa](src/eval.ts) e [testes](src/context.test.ts): mesmas entradas e agendas reiniciadas entre variantes. O acerto é verificado pela ação, pelos horários retornados ou pela reserva efetivamente criada.

## Verificação sem provedor

O modelo determinístico de referência acertou 25/25 em cada variante. Esse modo verifica a implementação sem depender de um LLM e não mede a qualidade do modelo local. O contexto compacto usou 37.152 unidades conservadoras contra 56.920 do baseline.

Evidências completas: [Ollama](eval-ollama.json) e [referência determinística](eval-reference.json) e [rodada inicial](eval-ollama-initial.json).
