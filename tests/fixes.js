const assert = require('assert');
const airsync = require('../src');

const nest = (depth, leaf) => {
  let o = leaf;
  for (let d = 0; d < depth; d++) o = { x: o };
  return o;
};

describe('Fixes', () => {
  it('cost stays linear with nesting depth', async () => {
    const leaves = Object.fromEntries(Array.from({ length: 1000 }, (_, i) => [`k${i}`, i]));
    const start = process.hrtime.bigint();
    await airsync.resolve(nest(20, leaves));
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    // the double walk made depth 20 cost ~2^20 times depth 1
    assert.ok(ms < 200, `depth 20 took ${ms}ms`);
  });

  it('resolves promises nested in a promise at the root of an array', async () => {
    const result = await airsync.resolve([Promise.resolve({ a: Promise.resolve(1) })]);
    assert.deepStrictEqual(result, [{ a: 1 }]);
  });

  it('resolves promises nested in a root promise', async () => {
    const result = await airsync.resolve(Promise.resolve({ a: Promise.resolve({ b: Promise.resolve(2) }) }));
    assert.deepStrictEqual(result, { a: { b: 2 } });
  });

  it('keeps class instances, Buffers, RegExps and Errors intact', async () => {
    class Money { constructor(v) { this.v = v; } format() { return `$${this.v}`; } }
    const buf = Buffer.from('hi');
    const re = /x/g;
    const err = new Error('boom');
    const result = await airsync.resolve({ m: Promise.resolve(new Money(5)), buf, re, err });
    assert.strictEqual(result.m.format(), '$5');
    assert.strictEqual(result.buf, buf);
    assert.strictEqual(result.re, re);
    assert.strictEqual(result.err, err);
  });

  it('handles objects without a prototype', async () => {
    const o = Object.create(null);
    o.a = Promise.resolve(1);
    assert.deepStrictEqual({ ...(await airsync.resolve(o)) }, { a: 1 });
    assert.deepStrictEqual(await airsync.resolve([o]), [{ a: 1 }]);
  });

  it('rejects circular structures with a clear error instead of overflowing the stack', async () => {
    const a = { list: [] };
    a.list.push(a);
    await assert.rejects(airsync.resolve(a), /possible circular reference/);
  });

  it('does not let a __proto__ key replace the result prototype', async () => {
    const input = JSON.parse('{"__proto__": {"polluted": true}, "ok": 1}');
    const result = await airsync.resolve(input);
    assert.strictEqual(Object.getPrototypeOf(result), Object.prototype);
    assert.strictEqual(result.polluted, undefined);
    assert.deepStrictEqual(Object.keys(result), ['__proto__', 'ok']);
  });

  it('copies by default, shares untouched subtrees with copy: false', async () => {
    const untouched = { a: 1, b: [1, 2] };
    const input = { untouched, p: Promise.resolve(1) };
    const copied = await airsync.resolve(input);
    assert.notStrictEqual(copied.untouched, untouched);
    assert.deepStrictEqual(copied.untouched, untouched);

    const shared = await airsync.resolve({ untouched, p: Promise.resolve(1) }, { copy: false });
    assert.strictEqual(shared.untouched, untouched);
    assert.strictEqual(shared.p, 1);
  });

  it('calls startTime and endTime once for arrays', async () => {
    const calls = [];
    await airsync.resolve([{ a: 1 }, { b: Promise.resolve(2) }, { c: 3 }], {
      name: 'arr',
      startTime: () => calls.push('start'),
      endTime: () => calls.push('end'),
    });
    assert.deepStrictEqual(calls, ['start', 'end']);
  });

  it('calls keyStart and keyEnd once per root key, keyEnd after the value resolves', async () => {
    const calls = [];
    let resolveSlow;
    const slow = new Promise(r => { resolveSlow = r; });
    const done = airsync.resolve({ fast: 1, slow }, {
      name: 'keys',
      keyStart: (n, k) => calls.push(`start:${k}`),
      keyEnd: (n, k) => calls.push(`end:${k}`),
    });
    resolveSlow(2);
    await done;
    assert.deepStrictEqual(calls, ['start:fast', 'end:fast', 'start:slow', 'end:slow']);
  });

  it('exec calls endTime exactly once when the function throws', async () => {
    let ends = 0;
    const failing = airsync.convertFn(async () => { throw new Error('x'); }, { endTime: () => { ends++; } });
    await assert.rejects(failing({}), /x/);
    assert.strictEqual(ends, 1);
  });

  it('keeps the original value as cause when wrapping non-Error rejections', async () => {
    const reason = { code: 42 };
    await assert.rejects(airsync.resolve({ a: Promise.reject(reason) }), (e) => e.cause === reason);
  });

  it('setOptions does not leak into other functions sharing an options object', () => {
    const shared = { name: 'shared' };
    const f1 = airsync.convertFn(() => 1, shared);
    const f2 = airsync.convertFn(() => 2, shared);
    f1.setOptions({ name: 'changed' });
    assert.strictEqual(f2._airsyncOptions.name, 'shared');
    assert.strictEqual(shared.name, 'shared');
  });
});
