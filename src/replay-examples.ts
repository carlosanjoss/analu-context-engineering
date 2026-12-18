import { writeFile } from 'node:fs/promises';
import { Agenda, ollamaModel, runAgent } from './agent.ts';
import { clinic, now, scenarios, slots } from './fixtures.ts';

const selected = ['amanhã de manhã / 0','quinta que vem / 0','pausa de três dias / 0','300 mensagens','horário confirmado','agradecimento após consulta'];
const modelName = 'qwen2.5:3b';
const base = ollamaModel(modelName);
await base([{role:'user',content:'Responda com a ação responder.'}]);
const rows = [];
for (const name of selected) {
  const fixture = scenarios().find(s=>s.name===name);
  if (!fixture) throw new Error('Unknown fixture: '+name);
  for (const variant of ['baseline','compact'] as const) {
    const outputs: {raw:string}[] = [];
    let action: unknown;
    const model = ollamaModel(modelName,24576,'http://127.0.0.1:11434',raw=>outputs.push({raw}));
    const agenda = new Agenda(slots,fixture.conversation);
    const before = agenda.taken.size;
    const outcome = await runAgent({
      clinic, conversation:fixture.conversation, now, budget:3500, variant, agenda,
      model: async messages => {
        const reply = await model(messages);
        action=reply.decision;
        return reply;
      }
    });
    const latest=fixture.conversation.messages.at(-1)!;
    rows.push({name,variant,message:latest.text,historyItems:fixture.conversation.messages.length,
      rawModelOutput:outputs[0]?.raw,parsedDecision:action,expected:fixture.expected,outcome,
      bookingsBefore:before,bookingsAfter:agenda.taken.size});
    console.log(name+' | '+variant+' | '+outcome.action);
  }
}
await writeFile('eval-ollama-examples.json',JSON.stringify({
  model:modelName, run:'separate qualitative replay, not the timed benchmark', now:now.toISOString(), zone:clinic.zone, rows
},null,2)+'\n');
