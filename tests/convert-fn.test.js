import { describe, expect, it } from 'vitest';
import airsync, { convertFn, exportFns } from '../src/index.js';
import { fn } from '../src/fn.js';

describe('convertFn() with an object parameter', () => {
  const myfn = ({ p1, p2 }) => `result => ${p1} & ${p2}`;

  it('works without conversion for plain values', () => {
    expect(myfn({ p1: 'abumq', p2: 'Majid Q.' })).toBe('result => abumq & Majid Q.');
  });

  it('does not resolve promises without conversion', () => {
    expect(myfn({ p1: 'abumq', p2: Promise.resolve('Majid Q.') })).not.toBe('result => abumq & Majid Q.');
  });

  describe('when converted', () => {
    const myfnAsync = convertFn(myfn);

    it('returns the same result without promises', async () => {
      expect(await myfnAsync({ p1: 'abumq', p2: 'Majid Q.' })).toBe('result => abumq & Majid Q.');
    });

    it('returns the same result with promises in the object', async () => {
      expect(await myfnAsync({ p1: 'abumq', p2: Promise.resolve('Majid Q.') })).toBe('result => abumq & Majid Q.');
    });

    it('resolves the object itself passed as a promise', async () => {
      expect(await myfnAsync(Promise.resolve({ p1: 'a', p2: Promise.resolve('b') }))).toBe('result => a & b');
    });
  });

  it('throws for non-functions', () => {
    expect(() => convertFn('nope')).toThrow(TypeError);
    expect(() => fn('nope')).toThrow(TypeError);
  });

  it('is also the default export', async () => {
    expect(airsync).toBe(convertFn);
    expect(airsync.convertFn).toBe(convertFn);
    expect(airsync.fnjson).toBe(convertFn);
  });
});

describe('convertFn() copy option', () => {
  it('passes a copy of the first argument by default', async () => {
    const input = { list: [1, 2] };
    const seen = await convertFn((arg) => arg)(input);
    expect(seen).toEqual(input);
    expect(seen).not.toBe(input);
  });

  it('passes promise-free arguments through with copy: false', async () => {
    const input = { list: [1, 2] };
    const seen = await convertFn((arg) => arg, { copy: false })(input);
    expect(seen).toBe(input);
  });
});

describe('exportFns()', () => {
  it('converts functions and keeps everything else', async () => {
    const already = convertFn(() => 'already');
    const exported = exportFns({
      double: (n) => n * 2,
      already,
      value: 5,
      nothing: null,
    });

    expect(exported._isAirsync).toBeUndefined();
    expect(exported.double._isAirsync).toBe(true);
    expect(await exported.double(Promise.resolve(4))).toBe(8);
    expect(exported.already).toBe(already);
    expect(exported.value).toBe(5);
    expect(exported.nothing).toBeNull();
  });

  it('returns non-objects as is', () => {
    expect(exportFns(null)).toBeNull();
    expect(exportFns(undefined)).toBeUndefined();
  });
});
