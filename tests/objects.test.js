import { beforeAll, describe, expect, it } from 'vitest';
import airsync from '../src/index.js';
import {
  buildPerson, queryCompany, queryDetails, queryPerson, queryProfile, JOHN, JOHN_PROFILE, MIKE,
} from './helpers.js';

describe('Objects resolution', () => {
  let props;

  beforeAll(async () => {
    // no await between the queries: they all run in parallel
    const person = queryPerson();
    const details = queryDetails(person);
    const profile = queryProfile(person);
    const company = queryCompany();

    props = await airsync.resolve({
      bio: person,
      details,
      profile: {
        profileDetails: profile,
      },
      realDeep: {
        level2: {
          level3: {
            profileDepth: profile,
          },
        },
      },
      company,
    });
  });

  it('resolves top-level objects', () => {
    expect(props.bio).toEqual(JOHN);
  });

  it('resolves promises that depend on other promises', () => {
    expect(props.details).toEqual({
      description: 'His name is John (1)',
      ageDescription: 'Age is 85',
    });
  });

  it('resolves second-level objects', () => {
    expect(props.profile.profileDetails).toEqual(JOHN_PROFILE);
  });

  it('resolves very deep objects', () => {
    expect(props.realDeep.level2.level3.profileDepth).toEqual(JOHN_PROFILE);
  });

  it('resolves company', () => {
    expect(props.company).toEqual({ name: 'Amrayn Web Services', department: 'IT' });
  });
});

describe('Array resolution', () => {
  it('resolves a root array of promises in order', async () => {
    const people = await airsync.resolve([buildPerson(MIKE), queryPerson()]);
    expect(people).toEqual([MIKE, JOHN]);
  });
});

describe('Inner array object resolution', () => {
  const p = async (v) => v;

  it('resolves arrays and nested arrays inside objects', async () => {
    const mike = buildPerson(MIKE);
    const john = queryPerson();

    const result = await airsync.resolve({
      timeTaken: 1.2,
      list: [mike, john],
      ageRange: new Array([21, 31]),
      balances: new Array([p(2100), 334]),
      deepPeople: new Array([p(mike), p(john)]),
    });

    expect(result).toEqual({
      timeTaken: 1.2,
      list: [MIKE, JOHN],
      ageRange: [[21, 31]],
      balances: [[2100, 334]],
      deepPeople: [[MIKE, JOHN]],
    });
  });
});
