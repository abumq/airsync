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

const { fn, fnExport } = require('./fn');
const { json, spread } = require('./json');

/** @typedef {import('./fn').AirsyncOptions} AirsyncOptions */

/**
 * @template T
 * @typedef {import('./json').Resolved<T>} Resolved
 */

/**
 * A value whose plain objects and arrays may hold promises at any depth.
 * @template T
 * @typedef {T | PromiseLike<T> | (T extends Date | RegExp | Error | Map<any, any> | Set<any> | ArrayBuffer | ArrayBufferView | ((...args: any[]) => any) ? never
 *   : T extends ReadonlyArray<infer E> ? Array<Unresolved<E>>
 *   : T extends object ? { [K in keyof T]: Unresolved<T[K]> }
 *   : never)} Unresolved
 */

/**
 * Argument list `P` where the first argument may contain promises at any depth
 * and every other argument may be passed as a promise.
 * @template {any[]} P
 * @typedef {{ [K in keyof P]: K extends '0' ? Unresolved<P[K]> : import('./fn').MaybePromise<P[K]> }} ConvertedArgs
 */

/**
 * Function returned by `convertFn()`: the first argument may contain promises at any depth,
 * every other argument may be passed as a promise.
 * @template {(...args: any[]) => any} F
 * @typedef {((...args: ConvertedArgs<Parameters<F>>) => Promise<Awaited<ReturnType<F>>>) & {
 *   _isAirsync: true,
 *   _airsyncOptions: import('./fn').AirsyncOptions,
 *   setOptions: (options: import('./fn').AirsyncOptions) => void,
 * }} ConvertedFunction
 */

/**
 * Wraps `theSyncFunc` so it receives its arguments resolved: the first argument is
 * resolved deeply with `resolve()`, the rest are awaited.
 * @template {(...args: any[]) => any} F
 * @param {F} theSyncFunc
 * @param {import('./fn').AirsyncOptions} [opts]
 * @returns {ConvertedFunction<F>}
 */
const fnjson = (theSyncFunc, opts = {}) => {
  if (typeof theSyncFunc !== 'function') {
    throw new TypeError(`${theSyncFunc} is not a function`);
  }
  const options = {
    // the wrapper below is anonymous, so default the name to the user's function
    ...(theSyncFunc && theSyncFunc.name ? { name: theSyncFunc.name } : {}),
    ...opts,
  };
  const wrapper = async (/** @type {any} */ obj, /** @type {any[]} */ ...anythingElse) => theSyncFunc(
    await json(obj, { copy: options.copy }),
    ...anythingElse,
  );
  return /** @type {ConvertedFunction<F>} */ (/** @type {unknown} */ (fn(wrapper, options)));
};

// default export
module.exports = fnjson;

// name exports from fn
module.exports.exportFns = fnExport;
module.exports.fnjson = fnjson;

module.exports.convertFn = fnjson;

// name exports from json
module.exports.resolve = json;
module.exports.spread = spread;