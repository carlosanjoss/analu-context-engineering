import { activeOffers, buildBaseline, buildContext, inputBudgetUnits, localDate, resolveRelativeDate, type ChatMessage, type Clinic, type Conversation, type Slot } from './context.ts';
export type Period = 'am' | 'pm' | 'all';
export type Decision = { action: 'responder' } | { action: 'listar_horarios'; date: string; period: Period } | { action: 'marcar_consulta'; slotId: string };
export type ModelResult = { decision: Decision; inputTokens?: number; outputTokens?: number };
export type Model = (messages: readonly ChatMessage[]) => Promise<ModelResult>;
export type Outcome = { action: Decision['action'] | 'recusado'; slots?: Slot[]; slot?: Slot; date?: string; inputUnits: number; inputTokens?: number; outputTokens?: number };
const answer: Decision = { action: 'responder' };
const schema = {
  type: 'object', properties: {
    action: { enum: ['responder', 'listar_horarios', 'marcar_consulta'] },
    date: { type: 'string' }, period: { enum: ['am','pm','all'] }, slotId: { type: 'string' }
  }, required: ['action'], additionalProperties: false
};
export function parseDecision(value: unknown): Decision {
  if (!value || typeof value !== 'object') return answer;
  const v = value as Record<string, unknown>;
  if (v.action === 'marcar_consulta' && typeof v.slotId === 'string' && v.slotId.length <= 100) return { action: v.action, slotId: v.slotId };
  if (v.action === 'listar_horarios' && typeof v.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.date)) {
    const d = new Date(v.date + 'T00:00:00.000Z');
    if (Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === v.date) {
      return { action: v.action, date: v.date, period: v.period === 'am' || v.period === 'pm' ? v.period : 'all' };
    }
  }
  return answer;
}
export function ollamaModel(model: string, numCtx = 24576, endpoint = 'http://127.0.0.1:11434', onResponse?: (raw: string) => void): Model {
  return async messages => {
    if (inputBudgetUnits(messages) + 256 > numCtx) throw new Error('Input exceeds Ollama context safety limit');
    const response = await fetch(new URL('/api/chat', endpoint), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, stream: false, format: schema, options: { temperature: 0, num_ctx: numCtx, num_predict: 128 } }),
      signal: AbortSignal.timeout(120_000)
    });
    if (!response.ok) throw new Error('Ollama HTTP ' + response.status);
    const data = await response.json() as { message?: { content?: string }; prompt_eval_count?: number; eval_count?: number };
    onResponse?.(data.message?.content ?? '');
    let raw: unknown;
    try { raw = JSON.parse(data.message?.content ?? ''); } catch { raw = null; }
    return { decision: parseDecision(raw), inputTokens: data.prompt_eval_count, outputTokens: data.eval_count };
  };
}
export class Agenda {
  readonly slots: Slot[];
  readonly taken = new Map<string, string>();
  constructor(slots: readonly Slot[], c: Conversation) {
    this.slots = [...slots];
    for (const a of c.appointments) this.taken.set(a.slot.id, a.patient);
  }
  list(date: string, period: Period, clinic: Clinic): Slot[] {
    if (clinic.blockedDates.includes(date)) return [];
    return this.slots.filter(s => s.date === date && !this.taken.has(s.id) &&
      (period === 'all' || (period === 'am' ? s.time < '12:00' : s.time >= '12:00')));
  }
  book(id: string, patient: string): Slot | undefined {
    const slot = this.slots.find(s => s.id === id);
    if (!slot || this.taken.has(id)) return undefined;
    this.taken.set(id, patient);
    return slot;
  }
}
export async function runAgent(o: { clinic: Clinic; conversation: Conversation; now: Date; budget: number; variant: 'baseline' | 'compact'; model: Model; agenda: Agenda }): Promise<Outcome> {
  const { clinic, conversation: c, now, agenda } = o;
  const messages = o.variant === 'compact' ? buildContext(clinic, c, now, o.budget) : buildBaseline(clinic, c, now);
  const { decision: d, inputTokens, outputTokens } = await o.model(messages);
  const metrics = { inputUnits: inputBudgetUnits(messages), inputTokens, outputTokens };
  const latest = c.messages.at(-1);
  if (latest?.role !== 'patient' || now.getTime() - latest.sentAt.getTime() > 86_400_000) return { action: 'responder', ...metrics };
  const text = latest.text.trim();
  if (/^(obrigad[oa]|valeu|oi|olá)[!. ]*$/iu.test(text)) return { action: 'responder', ...metrics };
  const today = localDate(now, clinic.zone);
  if (d.action === 'listar_horarios') {
    // Calendar arithmetic is deterministic in both variants; preserve explicit dates.
    const date = /\d{4}-\d{2}-\d{2}/u.test(text) ? d.date : resolveRelativeDate(text, now, clinic.zone) ?? d.date;
    if (date >= today) return { action: d.action, date, slots: agenda.list(date, d.period, clinic), ...metrics };
  }
  if (d.action === 'marcar_consulta') {
    const offered = activeOffers(c, now).find(s => s.id === d.slotId);
    const confirms = /^(?:confirmo|pode marcar|quero reservar)(?:[!. ]|$)/iu.test(text);
    const matched = offered && (offered.time && text.includes(offered.time) || text.split(/\s+/u).includes(offered.id));
    const slot = confirms && matched && offered.date >= today && !clinic.blockedDates.includes(offered.date) ? agenda.book(d.slotId, c.patient) : undefined;
    return slot ? { action: d.action, slot, ...metrics } : { action: 'recusado', ...metrics };
  }
  return { action: 'responder', ...metrics };
}
