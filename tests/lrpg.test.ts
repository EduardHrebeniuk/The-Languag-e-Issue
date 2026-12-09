import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFile, toBase64 } from '../src/logic/lrpg.ts';

test('файл для Life RPG: усі блоки, за часом, старим — полудень', () => {
  const f = buildFile(
    [
      { id: 'b', date: '2026-12-09', block: 1, type: 'srs', minutes: 15, at: '2026-12-09T06:41:00.000Z', source: '' },
      { id: 'a', date: '2026-12-01', block: 'bonus', type: 'listening', minutes: 20, source: 'VOA' },
    ],
    'phone',
    new Date('2026-12-09T07:00:00Z'),
  );
  assert.equal(f.device, 'phone');
  assert.deepEqual(f.blocks.map((b) => b.id), ['a', 'b']);
  assert.equal(f.blocks[0].at, '2026-12-01T12:00:00');
  assert.equal(f.blocks[0].source, 'VOA');
  assert.equal('source' in f.blocks[1], false);
});

test('base64 з українськими літерами', () => {
  assert.equal(new TextDecoder().decode(Uint8Array.from(atob(toBase64('Блок ✓')), (c) => c.charCodeAt(0))), 'Блок ✓');
});
