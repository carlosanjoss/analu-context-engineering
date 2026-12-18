import { createInterface } from 'node:readline/promises';
import { Agenda, ollamaModel, runAgent } from './agent.ts';
import type { Message } from './active-history.ts';
import type { Appointment, Conversation } from './context.ts';
import { clinic, now, slots } from './fixtures.ts';
import { referenceModel } from './eval.ts';

const modelFlag = process.argv.find(a => a.startsWith('--ollama='))?.slice(9);
const model = modelFlag ? ollamaModel(modelFlag) : referenceModel;
const variant = process.argv.includes('--baseline') ? 'baseline' : 'compact';
const messages: Message[] = [];
const appointments: Appointment[] = [];
const toolResults: Array<Conversation['toolResults'][number]> = [];
const patient = 'paciente-ficticio';
const conversation: Conversation = { patient, messages, appointments, toolResults };
const agenda = new Agenda(slots, conversation);
const ui = createInterface({input:process.stdin,output:process.stdout,terminal:!!process.stdin.isTTY});
console.log('Clínica fictícia | data simulada: terça, 05/01/2027 | /sair para encerrar');
console.log('Experimente: Quais são os horários amanhã de manhã? Depois: Confirmo s00');
let turn = 0;
try {
  for await (const line of ui) {
    const text = line.trim();
    if (text === '/sair') break;
    if (!text) continue;
    const clock = new Date(now.getTime() + turn++ * 1000);
    messages.push({role:'patient',text,sentAt:clock});
    try {
      const outcome = await runAgent({clinic,conversation,now:clock,budget:3500,variant,model,agenda});
      let reply: string;
      if (outcome.action==='listar_horarios') {
        const available = outcome.slots ?? [];
        toolResults.push({kind:'availability',at:clock,slots:available});
        reply = available.length ? available.map(s=>s.date+' '+s.time+' ('+s.professional+', '+s.id+')').join('; ') : 'Não encontrei horários nesse período.';
      } else if (outcome.action==='marcar_consulta' && outcome.slot) {
        appointments.push({patient,slot:outcome.slot});
        reply = 'Consulta marcada: '+outcome.slot.date+' às '+outcome.slot.time+' ('+outcome.slot.id+').';
      } else if (outcome.action==='recusado') {
        reply = 'Nenhuma nova consulta foi criada. Peça horários e confirme o código de uma opção disponível.';
      } else {
        reply = 'Posso consultar horários ou confirmar uma opção oferecida. Para dúvidas clínicas, fale com a equipe.';
      }
      messages.push({role:'agent',text:reply,sentAt:clock});
      console.log(reply);
    } catch {
      console.log('Não foi possível processar a mensagem. Nenhuma confirmação foi emitida.');
    }
  }
} finally { ui.close(); }
