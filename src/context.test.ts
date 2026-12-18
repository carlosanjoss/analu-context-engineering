import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildContext, buildBaseline, ContextBudgetError, inputBudgetUnits, localDate, resolveRelativeDate } from './context.ts';
import { clinic, now, scenarios, slots } from './fixtures.ts';
import { Agenda, parseDecision, runAgent } from './agent.ts';
import { referenceModel } from './eval.ts';
const cases = scenarios();
const pick = (name:string) => cases.find(c=>c.name.startsWith(name))!;
test('corta acordo anterior à pausa e preserva prefixo estável', () => {
  const s = pick('pausa');
  const compact = buildContext(clinic, s.conversation, now, 3500);
  const baseline = buildBaseline(clinic, s.conversation, now);
  assert.equal(compact[0]?.content,baseline[0]?.content);
  assert.ok(baseline.some(m=>m.content.includes('Posso oferecer s00')));
  assert.ok(!compact.some(m=>m.content.includes('s00')));
  assert.equal(compact.at(-1)?.role,'user');
});
test('orçamento preserva a última mensagem sem mutar a conversa', () => {
  const s = pick('300');
  const snapshot = JSON.stringify(s.conversation);
  const compact = buildContext(clinic,s.conversation,now,3500);
  assert.ok(inputBudgetUnits(compact)<=3500);
  assert.ok(compact.length<303);
  assert.match(compact.at(-1)!.content,/amanhã/);
  assert.equal(JSON.stringify(s.conversation),snapshot);
  assert.throws(()=>buildContext(clinic,s.conversation,now,1),ContextBudgetError);
});
test('limita os resultados de ferramenta',()=>{
  const s = pick('resultado verboso');
  const compact = buildContext(clinic,s.conversation,now,3500);
  const body = JSON.parse(compact[2]!.content.split(' (dados): ')[1]!);
  assert.equal(body.offered.length,8);
});
test('usa data local da clínica, não a data UTC',()=>assert.equal(localDate(now,clinic.zone),'2027-01-05'));
test('não inclui consultas privadas de outro paciente no prompt',()=>{
  const s=pick('consulta de outro');
  assert.doesNotMatch(JSON.stringify(buildContext(clinic,s.conversation,now,3500)),/outro-paciente|s00/);
});
test('recusa data inválida do modelo',()=>assert.equal(parseDecision({action:'listar_horarios',date:'2027-02-31'}).action,'responder'));
test('oferta confirmada marca uma única vez',async()=>{
  const s=pick('horário confirmado');
  const opts={clinic,conversation:s.conversation,now,budget:3500,variant:'compact' as const,model:referenceModel,agenda:new Agenda(slots,s.conversation)};
  assert.equal((await runAgent(opts)).action,'marcar_consulta');
  assert.equal((await runAgent(opts)).action,'recusado');
});
test('agradecimento não executa uma reserva sugerida pelo modelo',async()=>{
  const s=pick('agradecimento');
  const agenda=new Agenda(slots,s.conversation);
  const o=await runAgent({clinic,conversation:s.conversation,now,budget:3500,variant:'compact',agenda,model:async()=>({decision:{action:'marcar_consulta',slotId:'s01'}})});
  assert.equal(o.action,'responder');
  assert.equal(agenda.taken.size,1);
});

test('datas relativas seguem o calendário local e avançam para a próxima ocorrência',()=>{
  assert.equal(resolveRelativeDate('quinta que vem',now,clinic.zone),'2027-01-07');
  assert.equal(resolveRelativeDate('depois de amanhã?',now,clinic.zone),'2027-01-07');
  assert.equal(resolveRelativeDate('terça que vem',now,clinic.zone),'2027-01-12');
});
test('corrige erro de calendário do modelo nas duas variantes',async()=>{
  const s=pick('quinta');
  for(const variant of ['compact','baseline'] as const){
    const o=await runAgent({clinic,conversation:s.conversation,now,budget:3500,variant,agenda:new Agenda(slots,s.conversation),model:async()=>({decision:{action:'listar_horarios',date:'2027-01-14',period:'all'}})});
    assert.equal(o.date,'2027-01-07');
  }
});