import { performance } from 'node:perf_hooks';
import { writeFile } from 'node:fs/promises';
import { Agenda, ollamaModel, runAgent, type Model, type Outcome } from './agent.ts';
import { clinic, now, scenarios, slots, type Scenario } from './fixtures.ts';

export const referenceModel: Model = async messages => {
  const text = (messages.findLast(m => m.role === 'user')?.content ?? '').toLowerCase();
  const today = messages.find(m => m.content.startsWith('Data local: '))?.content.match(/\d{4}-\d{2}-\d{2}/)?.[0];
  const slotId = text.match(/\b(?:confirmo|pode marcar) (\w+)/u)?.[1];
  if (slotId) return { decision: { action: 'marcar_consulta', slotId } };
  if (!today || !text.includes('horário')) return { decision: {action:'responder'} };
  const date = new Date(today + 'T00:00:00Z');
  const explicit = text.match(/\d{4}-\d{2}-\d{2}/u)?.[0];
  if (!explicit && text.includes('amanhã')) date.setUTCDate(date.getUTCDate()+1);
  else if (!explicit && text.includes('quinta que vem')) date.setUTCDate(date.getUTCDate()+((4-date.getUTCDay()+7)%7 || 7));
  else if (!explicit) return { decision: {action:'responder'} };
  return { decision: { action:'listar_horarios', date:explicit ?? date.toISOString().slice(0,10), period:text.includes('de manhã')?'am':text.includes('à tarde')?'pm':'all' }};
};
function passes(result: Outcome, expected: Scenario['expected']): boolean {
  if (result.action !== expected.action) return false;
  if (expected.action === 'marcar_consulta') return result.slot?.id === expected.id;
  if (expected.action === 'listar_horarios') return result.date === expected.date && JSON.stringify(result.slots?.map(s=>s.id)) === JSON.stringify(expected.ids);
  return true;
}
async function main() {
  const modelArg = process.argv.find(x => x.startsWith('--ollama='))?.slice(9);
  const output = process.argv.find(x => x.startsWith('--output='))?.slice(9);
  const model = modelArg ? ollamaModel(modelArg) : referenceModel;
  if (modelArg) await model([{ role:'user', content:'Responda com a ação responder.' }]);
  const rows = [];
  for (const [i, scenario] of scenarios().entries()) {
    for (const variant of i % 2 ? ['compact','baseline'] as const : ['baseline','compact'] as const) {
      const start = performance.now();
      try {
        const result = await runAgent({clinic, conversation:scenario.conversation, now, budget:3500, variant, model, agenda:new Agenda(slots, scenario.conversation)});
        rows.push({ variant, case:scenario.name, pass:passes(result, scenario.expected), elapsedMs:performance.now()-start, result });
      } catch (error) {
        rows.push({ variant, case:scenario.name, pass:false, elapsedMs:performance.now()-start, error:String(error) });
        if (modelArg && error instanceof Error && (/fetch failed|HTTP|Timeout/.test(error.message))) throw error;
      }
    }
  }
  const summary = ['baseline','compact'].map(variant => {
    const group = rows.filter(r => r.variant === variant);
    return {
      variant, passed:group.filter(r=>r.pass).length, total:group.length,
      inputBudgetUnits:group.reduce((n,r)=>n+(r.result?.inputUnits??0),0),
      providerInputTokens: group.every(r=>r.result?.inputTokens!==undefined) ? group.reduce((n,r)=>n+r.result!.inputTokens!,0) : null,
      providerOutputTokens: group.every(r=>r.result?.outputTokens!==undefined) ? group.reduce((n,r)=>n+r.result!.outputTokens!,0) : null,
      averageMs:group.reduce((n,r)=>n+r.elapsedMs,0)/group.length,
      providerCostUSD: modelArg ? 0 : null
    };
  });
  if (output) await writeFile(output, JSON.stringify({model:modelArg ?? 'deterministic-reference',summary,rows},null,2)+'\n');
  console.log(JSON.stringify({model:modelArg ?? 'deterministic-reference', summary, failed:rows.filter(r=>!r.pass).map(r=>[r.variant,r.case,r.error??r.result?.action])},null,2));
}
if (import.meta.main) await main();
