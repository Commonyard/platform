// The life of a reservation. See "La vie d'une réservation" in docs/03-conception.md.

export type Status = 'reserved' | 'checking' | 'correction' | 'review';
export type EndReason = 'accepted' | 'refused' | 'expired' | 'cancelled' | 'stopped';
export type Event =
  | 'pull_received' | 'checks_passed' | 'checks_failed' | 'code_changed'
  | 'correction_asked' | 'accepted' | 'refused' | 'expired' | 'cancelled' | 'stopped';

const HOUR = 60 * 60 * 1000;
export const TIME_TO_START = 4 * HOUR;
export const TIME_TO_CORRECT = 48 * HOUR;
export const MAX_IN_PROGRESS = 3;

export type Active = { status: Status; expiresAt: Date | null };
export type Next =
  | { active: true; status: Status; expiresAt: Date | null }
  | { active: false; reason: EndReason };

/** What happens to a reservation, or null if this event is not possible now. */
export function next(current: Active, event: Event, now: Date): Next | null {
  const { status } = current;
  const goTo = (to: Status): Next =>
    ({ active: true, status: to, expiresAt: to === 'correction' ? new Date(now.getTime() + TIME_TO_CORRECT) : null });
  const end = (reason: EndReason): Next => ({ active: false, reason });

  switch (event) {
    case 'pull_received': return status === 'reserved' ? goTo('checking') : null;
    case 'checks_passed': return status === 'checking' ? goTo('review') : null;
    case 'checks_failed': return status === 'checking' ? goTo('correction') : null;
    case 'code_changed': return status === 'reserved' ? null : goTo('checking');
    case 'correction_asked': return status === 'review' ? goTo('correction') : null;
    case 'accepted':
    case 'refused': return status === 'review' ? end(event) : null;
    case 'expired': return current.expiresAt && now >= current.expiresAt ? end('expired') : null;
    case 'cancelled':
    case 'stopped': return end(event);
  }
}
