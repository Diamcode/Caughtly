/** Compare two strings without returning early on the first difference. */
export function timingSafeEqualString(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const left = enc.encode(a);
  const right = enc.encode(b);
  const len = Math.max(left.length, right.length, 1);
  let diff = left.length ^ right.length;
  for (let i = 0; i < len; i++) {
    diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  }
  return diff === 0;
}

/** Empty or missing secrets never match, including empty-to-empty. */
export function secretOk(header: string | null, expected: string | undefined): boolean {
  if (!expected || !header) return false;
  return timingSafeEqualString(header, expected);
}
