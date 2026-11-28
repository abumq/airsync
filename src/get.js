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

const { fn } = require('./fn');

// Matches `a`, `[0]`, `["a.b"]` and `['a.b']` segments of a lodash style path.
const PATH_SEGMENT = /[^.[\]]+|\[(?:(\d+)|(["'])(.*?)\2)\]/g;

const toPath = (path) => {
  if (Array.isArray(path)) {
    return path.map(String);
  }
  const segments = [];
  for (const match of String(path).matchAll(PATH_SEGMENT)) {
    const [whole, index, quote, quoted] = match;
    segments.push(index !== undefined ? index : quote ? quoted : whole);
  }
  return segments;
};

/**
 * Reads `path` from `obj` using lodash style paths (`a.b[0].c`, `a["b.c"]` or `['a', 'b']`).
 * An own or inherited key equal to the whole path string wins over splitting it.
 * @param {*} obj
 * @param {string | number | Array<string | number>} path
 * @returns {*} the value, or `undefined` if any segment is missing
 */
const getPath = (obj, path) => {
  if (obj === null || obj === undefined) {
    return undefined;
  }
  if (typeof path === 'string' && path in Object(obj)) {
    return obj[path];
  }
  const segments = toPath(path);
  if (segments.length === 0) {
    return undefined;
  }
  let current = obj;
  for (const segment of segments) {
    if (current === null || current === undefined) {
      return undefined;
    }
    current = current[segment];
  }
  return current;
};

/**
 * Resolves `objOrPromise` and reads a value from it.
 *
 * @param {*} objOrPromise Object or a promise of one
 * @param {string | number | Array<string | number>} path lodash style path, e.g. `father.name` or `list[0].id`
 * @param {*} [defaultVal] Returned when the value at `path` is `undefined`
 * @param {import('./fn').AirsyncOptions} [options] AirSync options
 * @returns {Promise<*>}
 */
const get = (objOrPromise, path, defaultVal, options = {}) => fn((o) => {
  const value = getPath(o, path);
  return value === undefined ? defaultVal : value;
}, options)(objOrPromise);

module.exports.get = get;
module.exports.getPath = getPath;
