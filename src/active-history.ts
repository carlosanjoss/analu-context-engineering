export type Message = Readonly<{
  role: 'patient' | 'agent' | 'staff';
  text: string;
  sentAt: Date;
}>;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Returns messages after the last gap strictly greater than 24 elapsed hours.
 * Messages must be chronological. Appointments are independent of this history.
 */
export function getActiveHistory<T extends Message>(messages: readonly T[]): T[] {
  let start = 0;
  let previous: number | undefined;
  for (const [index, message] of messages.entries()) {
    const timestamp = message.sentAt.getTime();
    if (!Number.isFinite(timestamp)) throw new RangeError('Invalid message timestamp');
    if (previous !== undefined) {
      if (timestamp < previous) throw new RangeError('Messages must be chronological');
      if (timestamp - previous > DAY_MS) start = index;
    }
    previous = timestamp;
  }
  return messages.slice(start);
}
