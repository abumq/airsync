import { describe, expect, it } from 'vitest';
import airsync from '../src/index.js';

describe('Non-object values', () => {
  it('returns primitives as is', async () => {
    expect(airsync.resolve(123)).toBe(123);
    expect(airsync.resolve('abc')).toBe('abc');
    expect(airsync.resolve(null)).toBeNull();
    expect(airsync.resolve(undefined)).toBeUndefined();
  });

  it('returns functions as is', () => {
    const f = () => 1;
    expect(airsync.resolve(f)).toBe(f);
  });

  it('resolves a root promise', async () => {
    expect(await airsync.resolve(Promise.resolve(123))).toBe(123);
  });

  it('resolves a root thenable', async () => {
    const thenable = { then: (onResolve) => onResolve({ a: Promise.resolve(1) }) };
    expect(await airsync.resolve(thenable)).toEqual({ a: 1 });
  });
});

describe('Simple values', () => {
  it('resolves primitives inside an object', async () => {
    const result = await airsync.resolve({
      num: 123,
      str: 'simple',
      fl: 1.2,
      bool: true,
    });
    expect(result).toEqual({
      num: 123,
      str: 'simple',
      fl: 1.2,
      bool: true,
    });
  });

  it('resolves arrays, objects, dates, null and undefined', async () => {
    const theDate = new Date();
    const getTypedNumb = async () => Uint8Array.from([33])[0];

    const result = await airsync.resolve({
      arr: [1, 2, 3, getTypedNumb()],
      arr2: new Array(1, 2, 3),
      obj: new Object({ 1: 'one' }),
      date: theDate,
      theUndefined: undefined,
      theNull: null,
    });

    expect(result.arr).toEqual([1, 2, 3, 33]);
    expect(result.arr2).toEqual([1, 2, 3]);
    expect(result.obj).toEqual({ 1: 'one' });
    expect(result.date).toBe(theDate);
    expect(result.theNull).toBeNull();
    expect('theUndefined' in result).toBe(true);
    expect(result.theUndefined).toBeUndefined();
  });

  it('returns Map and Set as is', async () => {
    const contacts = new Map([
      ['Jessie', { phone: '213-555-1234', address: '123 N 1st Ave' }],
      ['Hilary', { phone: '213-555-1235', address: '124 N 1st Ave' }],
    ]);
    const set = new Set([3, 1, 2, 3]);

    const result = await airsync.resolve({ set, map: contacts });

    expect(result.set).toBe(set);
    expect(result.set).toEqual(new Set([3, 1, 2]));
    expect(result.map).toBe(contacts);
  });
});

describe('Typed arrays', () => {
  it('keeps Uint8Array type and content', async () => {
    const uint8ArrayItem = new Uint8Array([21, 31]);
    const result = await airsync.resolve({
      uint8ArrayItem,
      promiseBasedUint8Array: (async () => new Uint8Array([21, 31]))(),
    });

    expect(result.uint8ArrayItem).toBeInstanceOf(Uint8Array);
    expect(result.uint8ArrayItem).toEqual(new Uint8Array([21, 31]));
    expect(result.promiseBasedUint8Array).toBeInstanceOf(Uint8Array);
    expect(result.promiseBasedUint8Array).toEqual(new Uint8Array([21, 31]));
  });

  it.each([
    Int8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array,
  ])('keeps %o', async (TypedArray) => {
    const typed = new TypedArray([1, 2]);
    expect((await airsync.resolve({ typed })).typed).toBe(typed);
  });

  it('keeps BigInt arrays', async () => {
    const typed = new BigInt64Array([1n, 2n]);
    expect((await airsync.resolve([typed]))[0]).toBe(typed);
  });
});
