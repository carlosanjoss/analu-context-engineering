# Analu | Context engineering do agente

Desafio para **Software Engineer Intern**. Agente de recepção de uma clínica fictícia, com duas ações de agenda: consultar disponibilidade e registrar uma reserva em memória. O mesmo agente recebe o histórico inteiro (baseline) ou um contexto selecionado (compacto).

## Rodar

Requer Node 22.18+ (testado no Node 24), sem instalar dependências.

```sh
npm test
npm run demo
npm run eval -- --output=eval-reference.json
```

Na demo, peça “Quais são os horários amanhã de manhã?”, confirme “Confirmo s00” e diga “Obrigado!”. O relógio de demonstração é fixo e a agenda reinicia ao sair. Use `npm run demo -- --baseline` para enviar o histórico inteiro.

Para usar um LLM de verdade, inicie o Ollama local com o modelo Qwen 2.5 3B disponível e rode:

```sh
npm run demo -- --ollama=qwen2.5:3b
npm run eval -- --ollama=qwen2.5:3b --output=eval-ollama.json
```

O LLM emite uma ação estruturada. O código valida a ação, consulta a agenda ou cria a reserva. A demo só confirma quando a agenda devolve o horário reservado. Não há integração real com WhatsApp, dados de pacientes reais, cobrança por API ou envio de mensagens.

## Montagem do contexto

1. Instruções e cadastro fictício da clínica, prefixo estável. Não medimos cache de prompt.
2. Data e dia da semana no fuso da clínica, calculados a partir do relógio recebido.
3. Consultas futuras do paciente e até oito horários da última oferta da sessão, com prioridade para código citado na última mensagem.
4. Última mensagem preservada; o histórico mais antigo é incluído de trás para frente até atingir o orçamento. Uma pausa superior a 24h invalida o contexto da sessão anterior, sem apagar consultas confirmadas.

O orçamento local é conservador: usa os bytes UTF-8 da serialização, com margens, e não equivale ao tokenizador de todos os modelos. Se o bloco obrigatório não couber, o agente para em vez de truncar o pedido. No Ollama, os tokens reportados pelo provedor são guardados separadamente. A agenda é demonstrativa: sem persistência, autenticação, anexos ou áudio reais.

## Avaliação

25 conversas fictícias (nove famílias de casos; alguns cenários variam somente a formulação), duas variantes por conversa, mesmo modelo, mesma agenda inicial e ordem alternada. Acerto significa ação certa e, quando aplicável, data e horários corretos ou reserva efetivamente registrada. Os testes unitários não dependem de um LLM.

Em `eval-reference.json`, o modelo determinístico de referência acertou 25/25 nas duas variantes. A soma das unidades locais caiu de 56.920 para 37.152 (−34,7%). A latência dessa execução é local; não representa latência de LLM. Veja o [relatório de avaliação](REPORT.md) para distinguir o simulador dos resultados do Ollama.

Não há custo de API no Ollama local; energia e hardware não foram medidos. Não extrapolamos a precisão para outros modelos ou pacientes reais.