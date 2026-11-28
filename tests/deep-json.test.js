import { beforeAll, describe, expect, it } from 'vitest';
import { resolve, spread } from '../src/index.js';

describe('JSON with deep promises', () => {
  const item = async () => 1;
  const jsonItem = () => resolve({ result: item() });
  const jsonItemAsync = async () => ({ result: resolve({ result: item() }) });
  const itemAsync = async () => ({ result: { result: item() } });
  const getMe = async () => ({ name: 'John' });
  const getFather = async () => ({ name: 'Paul' });
  const getGrandfather = async () => ({ name: 'Leaf' });

  let result;

  beforeAll(async () => {
    result = await resolve({
      depth1_1: item(),
      depth1_2: {
        result: item(),
      },
      depth1_3: resolve({
        result: item(),
      }),
      depth1_4: jsonItem(),
      depth1_5: jsonItemAsync(),
      depth1_6: itemAsync(),
      data: {
        user: {
          [spread()]: getMe(),
          father: {
            [spread()]: getFather(),
            grandfather: {
              [spread()]: getGrandfather(),
            },
          },
        },
      },
    });
  });

  it('resolves depth 1', () => {
    expect(result.depth1_1).toBe(1);
  });

  it('resolves depth 2', () => {
    expect(result.depth1_2.result).toBe(1);
  });

  it('resolves a nested resolve() call', () => {
    expect(result.depth1_3.result).toBe(1);
  });

  it('resolves a function returning resolve()', () => {
    expect(result.depth1_4.result).toBe(1);
  });

  it('resolves an async function returning resolve()', () => {
    expect(result.depth1_5.result.result).toBe(1);
  });

  it('resolves promises inside the value of an async function', () => {
    expect(result.depth1_6.result.result).toBe(1);
  });

  it('spreads at every level', () => {
    expect(result.data).toEqual({
      user: {
        name: 'John',
        father: {
          name: 'Paul',
          grandfather: { name: 'Leaf' },
        },
      },
    });
  });
});
