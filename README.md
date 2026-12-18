# Analu: primeira etapa de context engineering

Filtra o histórico após a última pausa superior a 24 horas. Uma pausa de exatamente 24 horas preserva o histórico. A função recebe mensagens em ordem cronológica e não altera a entrada nem as consultas registradas.

## Como testar

Com Node.js 22.18 ou mais recente, rode `npm test`. Não há dependências nem chaves de API. Os testes usam apenas dados fictícios.

## Fora desta etapa

Montagem completa de contexto, ferramenta de agendamento, comparação com baseline e avaliação do LLM.