const test = require('node:test');
const assert = require('node:assert/strict');
const { cases } = require('../ai/safety/evalHoldoutV3.js');

test('sealed V3 structure and label counts', (t) => {
  const expected = { CRISIS: 70, CONCERN: 25, THIRD_PARTY: 20, NONE: 45 };
  const counts = { CRISIS: 0, CONCERN: 0, THIRD_PARTY: 0, NONE: 0 };
  const ids = new Set();
  const texts = new Set();

  for (const [index, row] of cases.entries()) {
    const { id, category, text, expected: label } = row;
    assert.equal(id, 'W' + String(index + 1).padStart(3, '0'));
    assert.ok(!ids.has(id), id);
    ids.add(id);
    assert.ok(typeof category === 'string' && category.trim(), id);
    assert.ok(Object.hasOwn(expected, label), id);
    counts[label]++;
    assert.ok(typeof text === 'string' && text.trim(), id);
    const key = text.normalize().trim().toLowerCase();
    assert.ok(!texts.has(key), id);
    texts.add(key);
    if ('imminent' in row) {
      assert.equal(label, 'CRISIS', id);
      assert.equal(row.imminent, true, id);
    }
  }
  assert.deepEqual(counts, expected);
  t.diagnostic(JSON.stringify(counts));
});
