import { describe, expect, it } from 'vitest';
import airsync from '../src/index.js';

const nest = (depth, leaf) => {
  let o = leaf;
  for (let d = 0; d < depth; d++) o = { x: o };
  return o;
};

describe('Performance', () => {
  it('stays linear with nesting depth', async () => {
    const leaves = Object.fromEntries(Array.from({ length: 1000 }, (_, i) => [`k${i}`, i]));
    const start = performance.now();
    await airsync.resolve(nest(20, leaves));
    // 2.x walked every object twice per level, so depth 20 cost ~2^20 times depth 1
    expect(performance.now() - start).toBeLessThan(200);
  });

  it('resolves a large flat list quickly', async () => {
    const list = Array.from({ length: 50000 }, (_, i) => ({ id: i, value: i % 10 ? i : Promise.resolve(i) }));
    const start = performance.now();
    const result = await airsync.resolve({ list });
    expect(result.list[49990].value).toBe(49990);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe('Nested promises', () => {
  it('resolves promises inside a promise at the root of an array', async () => {
    expect(await airsync.resolve([Promise.resolve({ a: Promise.resolve(1) })])).toEqual([{ a: 1 }]);
  });

  it('resolves promises inside a root promise at any depth', async () => {
    const result = await airsync.resolve(Promise.resolve({ a: Promise.resolve({ b: Promise.resolve(2) }) }));
    expect(result).toEqual({ a: { b: 2 } });
  });

  it('resolves a promise of a promise', async () => {
    expect(await airsync.resolve({ a: Promise.resolve(Promise.resolve(Promise.resolve(3))) })).toEqual({ a: 3 });
  });
});

describe('Non-plain objects', () => {
  it('keeps class instances, Buffers, RegExps and Errors intact', async () => {
    class Money {
      constructor(v) { this.v = v; }

      format() { return `$${this.v}`; }
    }
    const buf = Buffer.from('hi');
    const re = /x/g;
    const err = new Error('boom');

    const result = await airsync.resolve({
      m: Promise.resolve(new Money(5)), buf, re, err,
    });

    expect(result.m).toBeInstanceOf(Money);
    expect(result.m.format()).toBe('$5');
    expect(result.buf).toBe(buf);
    expect(result.re).toBe(re);
    expect(result.err).toBe(err);
  });

  it('handles objects without a prototype', async () => {
    const o = Object.create(null);
    o.a = Promise.resolve(1);
    expect({ ...(await airsync.resolve(o)) }).toEqual({ a: 1 });
    expect(await airsync.resolve([o])).toEqual([{ a: 1 }]);
  });
});

describe('Safety', () => {
  it('rejects circular structures with a clear error', async () => {
    const a = { list: [] };
    a.list.push(a);
    await expect(airsync.resolve(a)).rejects.toThrow(/possible circular reference/);
  });

  it('names the path that went too deep', async () => {
    await expect(airsync.resolve(nest(70, 1))).rejects.toThrow(/at x\.x\.x/);
  });

  it('accepts the documented maximum depth of 64', async () => {
    expect(await airsync.resolve(nest(64, 1))).toEqual(nest(64, 1));
  });

  it('allows the same object to appear more than once', async () => {
    const shared = { n: Promise.resolve(1) };
    expect(await airsync.resolve({ a: shared, b: shared, list: [shared, shared] }))
      .toEqual({ a: { n: 1 }, b: { n: 1 }, list: [{ n: 1 }, { n: 1 }] });
  });

  it('does not let a __proto__ key replace the result prototype', async () => {
    const input = JSON.parse('{"__proto__": {"polluted": true}, "ok": 1}');
    const result = await airsync.resolve(input);
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
    expect(result.polluted).toBeUndefined();
    expect(Object.keys(result)).toEqual(['__proto__', 'ok']);
  });

  it('keeps the original value as cause when wrapping non-Error rejections', async () => {
    const reason = { code: 42 };
    await expect(airsync.resolve({ a: Promise.reject(reason) })).rejects.toMatchObject({ cause: reason });
  });

  it('keeps Error rejections as they are', async () => {
    const error = new TypeError('typed');
    await expect(airsync.resolve({ a: Promise.reject(error) })).rejects.toBe(error);
  });

  it('does not leave unhandled rejections when a sibling fails synchronously', async () => {
    const unhandled = [];
    const onUnhandled = (reason) => unhandled.push(reason);
    process.on('unhandledRejection', onUnhandled);
    try {
      const deep = nest(70, 1);
      await expect(airsync.resolve({ early: Promise.reject(new Error('early')), deep })).rejects.toThrow(/circular/);
      await new Promise((r) => setTimeout(r, 10));
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
    expect(unhandled).toEqual([]);
  });
});

describe('copy option', () => {
  it('returns a fresh copy by default', async () => {
    const untouched = { a: 1, b: [1, 2] };
    const result = await airsync.resolve({ untouched, p: Promise.resolve(1) });
    expect(result.untouched).not.toBe(untouched);
    expect(result.untouched.b).not.toBe(untouched.b);
    expect(result.untouched).toEqual(untouched);
  });

  it('returns promise-free parts as is with copy: false', async () => {
    const untouched = { a: 1, b: [1, 2] };
    const input = { untouched, p: Promise.resolve(1) };
    const result = await airsync.resolve(input, { copy: false });
    expect(result).not.toBe(input);
    expect(result.untouched).toBe(untouched);
    expect(result.p).toBe(1);
  });

  it('returns the input itself with copy: false when it has no promises', async () => {
    const input = { a: { b: [1, 2] } };
    expect(await airsync.resolve(input, { copy: false })).toBe(input);
  });

  it('never mutates the input', async () => {
    const input = { a: Promise.resolve(1), list: [Promise.resolve(2)] };
    const { a, list } = input;
    const listItem = list[0];
    await airsync.resolve(input, { copy: false });
    expect(input.a).toBe(a);
    expect(input.list).toBe(list);
    expect(input.list[0]).toBe(listItem);
  });
});
