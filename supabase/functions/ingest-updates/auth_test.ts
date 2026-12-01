import { assertEquals } from 'jsr:@std/assert@1.0.19';

import { secretOk, timingSafeEqualString } from './auth.ts';

Deno.test('secret compare rejects missing, empty, and mismatched values', () => {
  assertEquals(timingSafeEqualString('abc', 'abc'), true);
  assertEquals(timingSafeEqualString('abc', 'abd'), false);
  assertEquals(timingSafeEqualString('abc', 'abcd'), false);
  assertEquals(secretOk(null, 'secret'), false);
  assertEquals(secretOk('', 'secret'), false);
  assertEquals(secretOk('secret', ''), false);
  assertEquals(secretOk('secret', undefined), false);
  assertEquals(secretOk('secret', 'secret'), true);
});
