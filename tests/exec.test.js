import { describe, expect, it } from 'vitest';
import { convertFn } from '../src/index.js';
import { exec } from '../src/fn.js';

const queryUsername = async (title = '') => `${title}john`;

const timer = () => {
  const result = { start: false, end: false };
  return {
    result,
    options: {
      startTime: () => { result.start = true; },
      endTime: () => { result.end = true; },
    },
  };
};

describe('exec()', () => {
  describe('without parameter', () => {
    it('returns the result', async () => {
      expect(await exec(queryUsername)).toBe('john');
    });

    it('calls the timer hooks', async () => {
      const { result, options } = timer();
      expect(await exec(options, queryUsername)).toBe('john');
      expect(result).toEqual({ start: true, end: true });
    });
  });

  describe('with parameter', () => {
    it('returns the result', async () => {
      expect(await exec(queryUsername, 'mr. ')).toBe('mr. john');
    });

    it('calls the timer hooks', async () => {
      const { result, options } = timer();
      expect(await exec(options, queryUsername, 'mr. ')).toBe('mr. john');
      expect(result).toEqual({ start: true, end: true });
    });

    it('resolves a parameter passed as a promise', async () => {
      const queryTitle = async () => 'Mr. ';
      expect(await exec(queryUsername, queryTitle())).toBe('Mr. john');
    });
  });

  it('throws when no function is given', async () => {
    await expect(exec({}, 'not a function')).rejects.toThrow(TypeError);
  });

  it('wraps non-Error rejections and keeps the original value as cause', async () => {
    const reason = { code: 42 };
    await expect(exec(async () => { throw reason; })).rejects.toMatchObject({ cause: reason });
  });

  it('calls endTime exactly once when the function throws', async () => {
    let ends = 0;
    await expect(exec({ endTime: () => { ends += 1; } }, async () => { throw new Error('x'); }))
      .rejects.toThrow('x');
    expect(ends).toBe(1);
  });

  it('calls endTime exactly once when an argument rejects', async () => {
    let ends = 0;
    await expect(exec({ endTime: () => { ends += 1; } }, queryUsername, Promise.reject(new Error('arg'))))
      .rejects.toThrow('arg');
    expect(ends).toBe(1);
  });
});

describe('convertFn()', () => {
  // has options
  const newQueryUsername = convertFn(queryUsername, { name: 'newQueryUsername' });

  // no options
  const rawQueryUsername = convertFn(queryUsername);

  describe('without parameter', () => {
    it('returns the result', async () => {
      expect(await newQueryUsername()).toBe('john');
    });

    it('calls timer hooks set later with setOptions()', async () => {
      const { result, options } = timer();
      newQueryUsername.setOptions(options);
      expect(await newQueryUsername()).toBe('john');
      expect(result).toEqual({ start: true, end: true });
    });

    it('calls timer hooks when the function had no options', async () => {
      const { result, options } = timer();
      rawQueryUsername.setOptions({
        ...options,
        name: 'rawQueryUsername',
        debug: true,
      });
      expect(await rawQueryUsername()).toBe('john');
      expect(result).toEqual({ start: true, end: true });
    });
  });

  describe('with parameter', () => {
    it('returns the result', async () => {
      expect(await newQueryUsername('mr. ')).toBe('mr. john');
    });

    it('resolves a parameter passed as a promise', async () => {
      const queryTitle = async () => 'Mr. ';
      expect(await newQueryUsername(queryTitle())).toBe('Mr. john');
    });
  });
});
