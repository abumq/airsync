import { describe, expect, it } from 'vitest';
import airsync from '../src/index.js';
import { queryPerson, JOHN } from './helpers.js';

const timers = () => ({
  abc: { started: false, ended: false },
  def: { started: false, ended: false },
});

const hooks = (result) => ({
  startTime: (n) => { result[n].started = true; },
  endTime: (n) => { result[n].ended = true; },
});

describe('resolve() options', () => {
  it('calls the timer hooks for an object', async () => {
    const result = timers();
    await airsync.resolve({ person: queryPerson() }, { name: 'abc', ...hooks(result) });
    expect(result).toEqual({
      abc: { started: true, ended: true },
      def: { started: false, ended: false },
    });
  });

  it('calls the timer hooks for an array', async () => {
    const result = timers();
    const people = await airsync.resolve([queryPerson()], { name: 'def', ...hooks(result) });
    expect(people).toEqual([JOHN]);
    expect(result).toEqual({
      def: { started: true, ended: true },
      abc: { started: false, ended: false },
    });
  });

  it('calls the timer hooks for an array inside an object', async () => {
    const result = timers();
    const resolved = await airsync.resolve({
      people: [queryPerson()],
      list: [1, 2, 3],
      simple: 'abcdef',
    }, { name: 'def', ...hooks(result) });

    expect(resolved).toEqual({
      list: [1, 2, 3],
      people: [JOHN],
      simple: 'abcdef',
    });
    expect(result).toEqual({
      def: { started: true, ended: true },
      abc: { started: false, ended: false },
    });
  });

  it('does not call hooks without a name', async () => {
    let calls = 0;
    await airsync.resolve({ a: Promise.resolve(1) }, { startTime: () => { calls += 1; }, endTime: () => { calls += 1; } });
    expect(calls).toBe(0);
  });

  it('calls startTime and endTime once for arrays', async () => {
    const calls = [];
    await airsync.resolve([{ a: 1 }, { b: Promise.resolve(2) }, { c: 3 }], {
      name: 'arr',
      startTime: () => calls.push('start'),
      endTime: () => calls.push('end'),
    });
    expect(calls).toEqual(['start', 'end']);
  });

  it('calls endTime once when resolution fails', async () => {
    const calls = [];
    await expect(airsync.resolve({ a: Promise.reject(new Error('nope')) }, {
      name: 'fail',
      startTime: () => calls.push('start'),
      endTime: () => calls.push('end'),
    })).rejects.toThrow('nope');
    expect(calls).toEqual(['start', 'end']);
  });

  it('calls keyStart and keyEnd once per top-level key, keyEnd after the value resolves', async () => {
    const calls = [];
    let resolveSlow;
    const slow = new Promise((r) => { resolveSlow = r; });
    const done = airsync.resolve({ fast: 1, slow, nested: { deep: Promise.resolve(1) } }, {
      name: 'keys',
      keyStart: (n, k) => calls.push(`start:${k}`),
      keyEnd: (n, k) => calls.push(`end:${k}`),
    });
    expect(calls).toEqual(['start:fast', 'end:fast', 'start:slow', 'start:nested']);
    resolveSlow(2);
    await done;
    expect(calls.slice(4).sort()).toEqual(['end:nested', 'end:slow']);
  });
});

describe('convertFn() options', () => {
  it('uses preset options', async () => {
    const runStatus = { started: false, finished: false };
    const myfunc = airsync.convertFn(async () => 1, {
      startTime: () => { runStatus.started = true; },
      endTime: () => { runStatus.finished = true; },
    });

    expect(runStatus).toEqual({ started: false, finished: false });
    expect(await myfunc()).toBe(1);
    expect(runStatus).toEqual({ started: true, finished: true });
  });

  it('overrides options with setOptions()', async () => {
    const runStatus = { started: false, finished: false };
    const myfunc = airsync.convertFn(async () => 1, {
      name: 'myfunc',
      startTime: () => { runStatus.started = true; },
      endTime: () => { runStatus.finished = true; },
    });

    expect(myfunc._airsyncOptions.name).toBe('myfunc');

    myfunc.setOptions({
      name: 'newname',
      endTime: (name) => { runStatus.finished = `done_${name}`; },
    });

    expect(myfunc._airsyncOptions.name).toBe('newname');
    expect(await myfunc()).toBe(1);
    expect(runStatus).toEqual({ started: true, finished: 'done_newname' });
  });

  it('defaults the name to the function name', async () => {
    let seen;
    const namedFunction = () => 1;
    await airsync.convertFn(namedFunction, { startTime: (name) => { seen = name; } })();
    expect(seen).toBe('namedFunction');
  });

  it('does not leak setOptions() into other functions sharing an options object', () => {
    const shared = { name: 'shared' };
    const f1 = airsync.convertFn(() => 1, shared);
    const f2 = airsync.convertFn(() => 2, shared);
    f1.setOptions({ name: 'changed' });
    expect(f2._airsyncOptions.name).toBe('shared');
    expect(shared.name).toBe('shared');
  });

  it('logs the result with debug: true', async () => {
    const lines = [];
    const previous = global.logger;
    global.logger = { debug: (...args) => lines.push(args) };
    try {
      await airsync.convertFn(() => ({ ok: true }), { name: 'dbg', debug: true })();
    } finally {
      global.logger = previous;
    }
    expect(lines).toHaveLength(1);
    expect(lines[0][1]).toBe('dbg');
  });

  it('logs results that cannot be stringified with debug: true', async () => {
    const lines = [];
    const previous = global.logger;
    global.logger = { debug: (...args) => lines.push(args) };
    const circular = {};
    circular.self = circular;
    try {
      await airsync.convertFn(() => circular, { name: 'circ', debug: true })();
    } finally {
      global.logger = previous;
    }
    expect(lines[0][2]).toBe(circular);
  });
});
