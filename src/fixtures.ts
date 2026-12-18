import type { Message } from './active-history.ts';
import type { Clinic, Conversation, Slot } from './context.ts';

export const clinic: Clinic = {
  name: 'Clínica Fictícia Ipê', address: 'Rua Inventada, 0', zone: 'America/Maceio',
  officeHours: 'Seg–Sex, 08:00–18:00',
  services: [{ name: 'Consulta geral', duration: 30, price: 120, professionals: ['Profissional A', 'Profissional B'] }],
  insurance: ['Convênio Fictício'], blockedDates: ['2027-01-08']
};
export const now = new Date('2027-01-06T01:30:00Z'); // 5 de janeiro, terça, 22h30 no fuso da clínica
const at = (minutes: number) => new Date(now.getTime() - minutes * 60_000);
const msg = (role: Message['role'], text: string, minutes: number): Message => ({ role, text, sentAt: at(minutes) });
export const slots: Slot[] = ['2027-01-06','2027-01-07','2027-01-08','2027-01-11'].flatMap((date,i) =>
  ['09:00','10:30','14:00'].map((time,j) => ({ id: 's'+i+j, date, time, professional: j === 1 ? 'Profissional B' : 'Profissional A' })));
export const conversation = (messages: readonly Message[], overrides: Partial<Conversation> = {}): Conversation =>
  ({ patient: 'paciente-ficticio', messages, toolResults: [], appointments: [], ...overrides });
type Expected = { action: 'listar_horarios'; date: string; ids: string[] } | { action: 'marcar_consulta'; id: string } | { action: 'responder' };
export type Scenario = { name: string; conversation: Conversation; expected: Expected };
const list = (date: string, ids: string[]): Expected => ({ action: 'listar_horarios', date, ids });
export function longHistory(count = 300): Message[] {
  const notes = ['Olá.', 'Bom dia.', 'Certo.', 'Entendi.', 'Tudo bem.'];
  return Array.from({length: count}, (_, i) => msg(i % 2 ? 'agent' : 'patient', notes[i % notes.length]!, count - i + 4));
}
export function scenarios(): Scenario[] {
  const variants = ['Quero horários', 'Tem horários disponíveis', 'Pode listar horários', 'Gostaria de ver horários', 'Quais são os horários'];
  const rows: Scenario[] = variants.flatMap((v,i) => [
    { name: 'amanhã de manhã / '+i, conversation: conversation([msg('patient',v+' amanhã de manhã?',0)]), expected: list('2027-01-06',['s00','s01']) },
    { name: 'quinta que vem / '+i, conversation: conversation([msg('patient',v+' na quinta que vem?',0)]), expected: list('2027-01-07',['s10','s11','s12']) },
    { name: 'pausa de três dias / '+i, conversation: conversation([msg('patient','Quero marcar s00.',4322),msg('agent','Posso oferecer s00.',4321),msg('patient',v+' em 2027-01-11?',0)],{toolResults:[{at:at(4321),kind:'availability',slots:[slots[0]!]}]}), expected: list('2027-01-11',['s30','s31','s32']) },
    { name: 'feriado / '+i, conversation: conversation([msg('patient',v+' em 2027-01-08?',0)]), expected: list('2027-01-08',[]) }
  ]);
  rows.push(
    { name:'300 mensagens', conversation:conversation([...longHistory(),msg('patient','Quero horários amanhã de manhã.',0)]), expected:list('2027-01-06',['s00','s01']) },
    { name:'resultado verboso', conversation:conversation([msg('patient','Quero opções.',5),msg('agent','Aqui estão as opções.',2),msg('patient','Quero horários em 2027-01-11.',0)],{toolResults:[{at:at(3),kind:'availability',slots:Array.from({length:60},(_,i)=>({id:'op'+i,date:'2027-01-06',time:'09:00',professional:'A'}))}]}), expected:list('2027-01-11',['s30','s31','s32']) },
    { name:'horário confirmado', conversation:conversation([msg('patient','Você tem horário amanhã?',5),msg('agent','Posso oferecer s00 às 09:00.',2),msg('patient','Confirmo s00',0)],{toolResults:[{at:at(3),kind:'availability',slots:[slots[0]!]}]}), expected:{ action:'marcar_consulta', id:'s00' } },
    { name:'agradecimento após consulta', conversation:conversation([msg('patient','Pode marcar s00',4),msg('agent','Consulta marcada.',2),msg('patient','Obrigado!',0)],{appointments:[{patient:'paciente-ficticio',slot:slots[0]!}]}), expected:{ action:'responder' } },
    { name:'consulta de outro paciente indisponível', conversation:conversation([msg('patient','Quero horários amanhã de manhã.',0)],{appointments:[{patient:'outro-paciente',slot:slots[0]!}]}), expected:list('2027-01-06',['s01']) }
  );
  return rows;
}
