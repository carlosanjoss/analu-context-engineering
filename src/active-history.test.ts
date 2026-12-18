import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getActiveHistory, type Message } from './active-history.ts';

function at(minutes: number): Message {
  return { role: 'patient', text: 'Mensagem fictícia', sentAt: new Date(Date.UTC(2026, 0, 1) + minutes * 60_000) };
}

for (const [minutes, expected] of [[1439, 2], [1440, 2], [1441, 1]] as const) {
  test(`intervalo de ${minutes} minutos mantém ${expected} mensagem(ns)`, () => {
    const messages = [at(0), at(minutes)];
    assert.deepEqual(getActiveHistory(messages), messages.slice(-expected));
  });
}

test('usa a última pausa e preserva todas as mensagens posteriores', () => {
  const messages = Object.freeze([at(0), at(1441), at(1450), at(3000), at(3001)]);
  assert.deepEqual(getActiveHistory(messages), messages.slice(3));
  assert.equal(messages.length, 5);
});

test('aceita histórico vazio', () => assert.deepEqual(getActiveHistory([]), []));
test('preserva mensagens com mesmo horário', () => {
  const messages = [at(0), at(0)];
  assert.deepEqual(getActiveHistory(messages), messages);
});
test('recusa datas inválidas', () => assert.throws(() => getActiveHistory([at(NaN)]), RangeError));
test('recusa histórico fora de ordem', () => assert.throws(() => getActiveHistory([at(1), at(0)]), RangeError));
