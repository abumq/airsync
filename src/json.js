// Copyright (c) 2020-present @abumq (Majid Q.)
//
// https://github.com/abumq/airsync
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

const MAX_DEPTH = 64;

const SPREAD_KEY_NAME = '__airsync_spread_key';

/**
 * `T` with every promise awaited, at any depth inside plain objects and arrays.
 * @template T
 * @typedef {T extends PromiseLike<infer U> ? Resolved<U>
 *   : T extends Date | RegExp | Error | Map<any, any> | Set<any> | ArrayBuffer | ArrayBufferView | ((...args: any[]) => any) ? T
 *   : T extends ReadonlyArray<infer E> ? Array<Resolved<E>>
 *   : T extends object ? { [K in keyof T]: Resolved<T[K]> }
 *   : T} Resolved
 */

const isThenable = v => typeof v.then === 'function';

// Only plain objects and arrays are walked. Everything else (Date, Map, Set,
// typed arrays, Buffer, RegExp, Error, class instances) is returned as is, so
// prototypes and identity survive resolution.
const isPlainObject = (v) => {
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
};

const toError = (error) => (error instanceof Error
  ? error
  : new Error(String(error), { cause: error }));

const setKey = (target, key, value) => {
  if (key === '__proto__') {
    // plain assignment would replace the result's prototype
    Object.defineProperty(target, key, {
      value, enumerable: true, writable: true, configurable: true,
    });
  } else {
    target[key] = value;
  }
};

// If a sibling throws synchronously, promises already started for earlier
// siblings would never be awaited; silence them so they cannot surface as
// unhandled rejections after the caller has already received the error.
const walkOrAbandon = (pending, fn) => {
  try {
    return fn();
  } catch (error) {
    if (pending) pending.forEach(p => p.catch(() => {}));
    throw error;
  }
};

// Each walk returns either the final value synchronously or a Promise of it.
// A Promise is only created where a thenable actually exists, and each value
// is visited once, so cost is linear in the size of the input.
const walk = (value, depth, ctx, path) => {
  if (value === null || typeof value !== 'object') {
    return value;
  }

  if (depth > MAX_DEPTH) {
    throw new Error(`Exceeded depth supported by airsync (${MAX_DEPTH}) at ${path} - possible circular reference`);
  }

  if (isThenable(value)) {
    // resolved values may themselves contain promises
    return Promise.resolve(value).then(resolved => walk(resolved, depth + 1, ctx, path));
  }

  if (Array.isArray(value)) {
    return walkArray(value, depth, ctx, path);
  }

  if (!isPlainObject(value)) {
    return value;
  }

  return walkObject(value, depth, ctx, path);
};

const walkArray = (arr, depth, ctx, path) => {
  const out = new Array(arr.length);
  let pending = null;
  let changed = false;

  for (let i = 0; i < arr.length; i++) {
    const item = arr[i];
    const result = walkOrAbandon(pending, () => walk(item, depth + 1, ctx, `${path}[${i}]`));
    if (result instanceof Promise) {
      changed = true;
      (pending || (pending = [])).push(result.then((v) => { out[i] = v; }));
    } else {
      changed = changed || result !== item;
      out[i] = result;
    }
  }

  if (pending) {
    return Promise.all(pending).then(() => out);
  }
  return changed || ctx.copy ? out : arr;
};

const walkObject = (obj, depth, ctx, path) => {
  const keys = Object.keys(obj);
  const values = new Array(keys.length);
  const isRoot = depth === 0;
  let pending = null;
  let changed = false;
  let hasSpread = false;

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const original = obj[key];

    if (isRoot) ctx.keyStart(key);

    const result = walkOrAbandon(pending, () => walk(original, depth + 1, ctx, path ? `${path}.${key}` : key));

    if (key.indexOf(SPREAD_KEY_NAME) === 0) {
      hasSpread = true;
    }

    if (result instanceof Promise) {
      changed = true;
      (pending || (pending = [])).push(result.then((v) => {
        values[i] = v;
        if (isRoot) ctx.keyEnd(key);
      }));
    } else {
      changed = changed || result !== original;
      values[i] = result;
      if (isRoot) ctx.keyEnd(key);
    }
  }

  const build = () => {
    if (!changed && !hasSpread && !ctx.copy) {
      return obj;
    }
    const out = {};
    for (let i = 0; i < keys.length; i++) {
      if (keys[i].indexOf(SPREAD_KEY_NAME) === 0) {
        Object.assign(out, values[i]);
      } else {
        setKey(out, keys[i], values[i]);
      }
    }
    return out;
  };

  return pending ? Promise.all(pending).then(build) : build();
};

const createContext = (opts) => {
  const named = Boolean(opts.name);
  const call = (hook, ...args) => {
    if (named && typeof opts[hook] === 'function') opts[hook](opts.name, ...args);
  };
  return {
    // copy: true (default) keeps the historic "always returns a fresh copy" contract.
    // copy: false returns the original object/array for any subtree that has no promises.
    copy: opts.copy !== false,
    keyStart: key => call('keyStart', key),
    keyEnd: key => call('keyEnd', key),
    start: () => call('startTime', opts.description),
    end: () => call('endTime'),
  };
};

/**
 * Create JSON from promises without extracting functions or multiple await
 *
 * This can also create special JSON with spreaded values instead of keyed values.
 * (see [spread operator](https://github.com/abumq/airsync#spread-operator))
 * @template T
 * @param {T} val Object, array or promise. Any other value is returned as is.
 * @param {import('./fn').AirsyncOptions} [opts] AirSync options. See [options](https://github.com/abumq/airsync#options)
 * @returns {T extends object ? Promise<Resolved<T>> : T} Resulting JSON
 */
const json = (val, opts = {}) => {
  if (val === null || typeof val !== 'object') {
    return val;
  }

  const ctx = createContext(opts || {});
  ctx.start();

  let result;
  try {
    result = walk(val, 0, ctx, '');
  } catch (error) {
    ctx.end();
    return Promise.reject(toError(error));
  }

  if (result instanceof Promise) {
    return result.then(
      (v) => { ctx.end(); return v; },
      (error) => { ctx.end(); throw toError(error); },
    );
  }

  ctx.end();
  return Promise.resolve(result);
};

/**
 * Flags the field to be spreaded in resulting JSON.
 * @param {string} [uid] Optional readable part of the key
 * @param {() => number} [rnd] Random source, used to keep keys unique
 * @returns {string}
 */
const spread = (uid = '', rnd = Math.random) => `${SPREAD_KEY_NAME}::${uid}::${rnd()}`;

module.exports.json = json;
module.exports.spread = spread;
