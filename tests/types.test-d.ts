import { describe, expectTypeOf, it } from 'vitest';
import airsync, { convertFn, exportFns, resolve, spread } from '../src/index.js';
import type { AirsyncOptions, Resolved } from '../src/index.js';
import { get } from '../src/get.js';

describe('resolve() types', () => {
  it('awaits promises at any depth', () => {
    const result = resolve({
      a: Promise.resolve(1),
      nested: { b: Promise.resolve('x'), list: [Promise.resolve(true)] },
      date: new Date(),
      fn: (n: number) => n,
    });
    expectTypeOf(result).toEqualTypeOf<Promise<{
      a: number;
      nested: { b: string; list: boolean[] };
      date: Date;
      fn: (n: number) => number;
    }>>();
  });

  it('resolves a root promise', () => {
    expectTypeOf(resolve(Promise.resolve({ a: Promise.resolve(1) }))).toEqualTypeOf<Promise<{ a: number }>>();
  });

  it('returns primitives as they are', () => {
    expectTypeOf(resolve(5)).toEqualTypeOf<number>();
  });

  it('accepts options', () => {
    expectTypeOf(resolve).parameter(1).toEqualTypeOf<AirsyncOptions | undefined>();
    // @ts-expect-error unknown option type
    resolve({}, { copy: 'yes' });
  });

  it('exposes Resolved', () => {
    expectTypeOf<Resolved<{ a: Promise<number[]> }>>().toEqualTypeOf<{ a: number[] }>();
  });

  it('spread() returns a string key', () => {
    expectTypeOf(spread()).toEqualTypeOf<string>();
  });
});

describe('convertFn() types', () => {
  const describePerson = (person: { name: string; age: number }, prefix?: string) => `${prefix}${person.name} ${person.age}`;
  const converted = convertFn(describePerson);

  it('keeps the return type, wrapped in a promise', () => {
    expectTypeOf(converted).returns.toEqualTypeOf<Promise<string>>();
  });

  it('accepts promises inside the first argument and promises for the rest', () => {
    converted({ name: Promise.resolve('John'), age: 3 }, Promise.resolve('Mr. '));
    converted(Promise.resolve({ name: 'John', age: 3 }));
    // @ts-expect-error age must be a number
    converted({ name: 'John', age: 'old' });
  });

  it('keeps optional parameters optional', () => {
    const noArgs = convertFn(async (title = '') => `${title}john`);
    expectTypeOf(noArgs()).toEqualTypeOf<Promise<string>>();
  });

  it('is the default export', () => {
    expectTypeOf(airsync).toEqualTypeOf(convertFn);
  });

  it('has setOptions()', () => {
    converted.setOptions({ name: 'x', startTime: (name) => name.length });
  });
});

describe('exportFns() types', () => {
  it('converts functions and keeps other values', () => {
    const exported = exportFns({ double: (n: number) => n * 2, value: 5 });
    expectTypeOf(exported.double).returns.toEqualTypeOf<Promise<number>>();
    expectTypeOf(exported.value).toEqualTypeOf<number>();
  });
});

describe('get() types', () => {
  it('returns a promise', () => {
    expectTypeOf(get(Promise.resolve({ a: 1 }), 'a')).toEqualTypeOf<Promise<any>>();
  });
});
