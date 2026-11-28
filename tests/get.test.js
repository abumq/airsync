import { describe, expect, it } from 'vitest';
import { get, getPath } from '../src/get.js';
import { getResponse } from './helpers.js';

describe('get()', () => {
  it('resolves to the value at the path', async () => {
    expect(await get(getResponse(), 'status')).toBe(200);
  });

  it('propagates rejections', async () => {
    await expect(get(getResponse(true), 'status')).rejects.toThrow('Thrown intentionally');
  });

  it('returns the default when the value is missing', async () => {
    expect(await get(getResponse(), 'non-existant', 500)).toBe(500);
  });

  it('returns falsy values instead of the default', async () => {
    const response = Promise.resolve({ status: 0, ok: false, body: '' });
    expect(await get(response, 'status', 500)).toBe(0);
    expect(await get(response, 'ok', true)).toBe(false);
    expect(await get(response, 'body', 'none')).toBe('');
  });

  it('calls the timer hooks', async () => {
    const timerResult = { start: false, end: false };
    const r = await get(getResponse(), 'status', undefined, {
      startTime: () => { timerResult.start = true; },
      endTime: () => { timerResult.end = true; },
    });
    expect(r).toBe(200);
    expect(timerResult).toEqual({ start: true, end: true });
  });
});

describe('getPath()', () => {
  const data = {
    father: { name: 'Peter' },
    list: [{ id: 1 }, { id: 2, tags: ['a', 'b'] }],
    'dotted.key': 'direct',
    nested: { 'dotted.key': 'quoted' },
    nil: null,
  };

  it.each([
    ['father.name', 'Peter'],
    ['list[1].id', 2],
    ['list.1.id', 2],
    ['list[1].tags[0]', 'a'],
    ['nested["dotted.key"]', 'quoted'],
    ["nested['dotted.key']", 'quoted'],
    ['dotted.key', 'direct'],
    [['nested', 'dotted.key'], 'quoted'],
    [['list', 0, 'id'], 1],
  ])('reads %j', (path, expected) => {
    expect(getPath(data, path)).toBe(expected);
  });

  it.each([
    'mother.name',
    'list[5].id',
    'nil.anything',
    'father.name.first.letter',
  ])('returns undefined for missing %j', (path) => {
    expect(getPath(data, path)).toBeUndefined();
  });

  it('returns undefined for null or undefined objects', () => {
    expect(getPath(null, 'a')).toBeUndefined();
    expect(getPath(undefined, 'a')).toBeUndefined();
  });

  it('returns undefined for an empty path', () => {
    expect(getPath(data, [])).toBeUndefined();
  });

  it('reads numeric paths', () => {
    expect(getPath(['zero', 'one'], 1)).toBe('one');
  });
});
