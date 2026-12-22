import { randomInt } from 'node:crypto';

// No 0, 1, I or O: they are easily mixed up.
const LETTERS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/** A code links a pull request to a reservation. It is not a secret. */
export const newCode = () => `CY-${Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join('')}`;

export const codeLine = (code: string) => `Commonyard: ${code}`;

/** Finds the code in the description of a pull request. Two different codes count as none. */
export function readCode(description: string | null): string | null {
  const found = new Set<string>();
  for (const [, code] of (description ?? '').matchAll(/^[ \t]*Commonyard:[ \t]*(CY-[2-9A-HJ-NP-Z]{8})[ \t]*\r?$/gm)) {
    found.add(code!);
  }
  return found.size === 1 ? [...found][0]! : null;
}
