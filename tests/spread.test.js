import { beforeAll, describe, expect, it } from 'vitest';
import airsync from '../src/index.js';
import { queryPerson, queryProfile, JOHN, JOHN_PROFILE } from './helpers.js';

const RACE_NUMBERS = 10;

describe('resolve() with spread()', () => {
  let props;

  beforeAll(async () => {
    const person = queryPerson();
    const profile = queryProfile(person);

    const raceTest = () => {
      const obj = {};
      for (let i = 0; i <= RACE_NUMBERS; ++i) {
        obj[`item-${i}`] = airsync.resolve({
          [airsync.spread()]: queryPerson(),
        });
      }
      return obj;
    };

    props = await airsync.resolve({
      [airsync.spread()]: person,
      profile: {
        profileDetails: profile,
      },
      [airsync.spread()]: raceTest(),
    });
  });

  it('spreads the properties of a promise', () => {
    expect(props).toMatchObject(JOHN);
    expect(props.profile.profileDetails).toEqual(JOHN_PROFILE);
  });

  it('spreads many promises without mixing them up', () => {
    for (let i = 0; i <= RACE_NUMBERS; ++i) {
      expect(props[`item-${i}`], `item ${i}`).toEqual(JOHN);
    }
  });

  it('does not leave spread keys in the result', () => {
    expect(Object.keys(props).some((k) => k.startsWith('__airsync_spread_key'))).toBe(false);
  });

  it('later keys win over earlier spread keys', async () => {
    const result = await airsync.resolve({
      [airsync.spread()]: Promise.resolve({ a: 1, b: 1 }),
      b: 2,
    });
    expect(result).toEqual({ a: 1, b: 2 });
  });

  it('accepts a readable uid in the key', () => {
    expect(airsync.spread('user', () => 0.5)).toBe('__airsync_spread_key::user::0.5');
  });
});

describe('spread() key collisions', () => {
  it('produces 10000 unique keys', () => {
    const keys = new Set();
    for (let i = 0; i < 10000; ++i) {
      keys.add(airsync.spread());
    }
    expect(keys.size).toBe(10000);
  });
});
