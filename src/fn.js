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

/**
 * Executes specified function in first argument passing in the `args`
 * to that function. Before executing the function, this function ensures 
 * the `args` are resolved if they are async functions or promises.
 * 
 * @param {*} optOrFn Function or options. If this first argument is options
 * the second param must be a function. If the first argument is a function
 * the rest of the arguments must be arguments that function expects.
 * 
 * For example we have function `async function queryName(uid) { ... }`
 * and uid is fetch from async a function `async function getUid(req)`
 * we use this function as `exec(queryName, getUid(req))`
 * 
 * In the above example, `queryName()` is guaranteed to have `uid` instead of
 * pending promise.
 * 
 * @param  {...any} args Function parameters/arguments
 * @returns Result from the function
 */
const exec = async (optOrFn, ...args) => {

  // The options can hold various AirSync specific
  // options. 
  let options = {};

  const func = typeof optOrFn === 'function' ? optOrFn : args[0];

  if (typeof func !== 'function') {
    throw new TypeError(`${func} is not a function`);
  }

  if (typeof optOrFn === 'object') {
    // we need shift args by one as first paramter is "options"
    // second is function
    // and rest are arguments
    args.shift();
    // options may be overridden
    options = {
      ...(optOrFn || {}),
      ...(func._airsyncOptions || {}),
    };
  } else {
    // options may be overridden
    options = {
      ...(optOrFn._airsyncOptions || {}),
    };
  }
  if (!options.name && func.name !== '') {
    options.name = func.name;
  }
  if (typeof options.startTime === 'function') {
    options.startTime(options.name, options.description);
  }
  try {
    const results = await Promise.all(args);
    const finalResult = await func(...results);
    if (options.debug) {
      const _logger = global.logger || console;
      try {
        _logger.debug('airsync: Resolving %s: %s', options.name || '<unnamed>', JSON.stringify(finalResult, null, 2));
      } catch (err) {
        _logger.debug('airsync: Resolving %s: %s', options.name || '<unnamed>', finalResult);
      }
    }
    return finalResult;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error(String(error), { cause: error });
  } finally {
    // runs exactly once whether the args, the function, or neither failed
    if (typeof options.endTime === 'function') {
      options.endTime(options.name);
    }
  }
};

/**
 * Creates a function that you can execute. The parameters that function
 * receive are guaranteed to have resolved parameters instead of pending promises.
 * 
 * @see {@link exec()}
 * 
 * @param {*} func The function to run
 * @param {*} opt Any AirSync specific [options](https://github.com/abumq/airsync#options)
 * @returns 
 */
const fn = (func, opt = {}) => {
  if (typeof func !== 'function') {
    throw new TypeError(`${func} is not a function`);
  }
  // own copy: setOptions() must not leak into other functions sharing the same options object
  const ownOptions = { ...(opt || {}) };
  const finalFunc = (...args) => exec(ownOptions, func, ...args);
  finalFunc._isAirsync = true;
  finalFunc._airsyncOptions = ownOptions;
  finalFunc.setOptions = ({ startTime, endTime, debug, name, description }) => {
    // we use destructured option instead of Object.keys in params for performance
    finalFunc._airsyncOptions.endTime = endTime || finalFunc._airsyncOptions.endTime;
    finalFunc._airsyncOptions.startTime = startTime || finalFunc._airsyncOptions.startTime;
    finalFunc._airsyncOptions.debug = debug || finalFunc._airsyncOptions.debug;
    finalFunc._airsyncOptions.name = name || finalFunc._airsyncOptions.name;
    finalFunc._airsyncOptions.description = description || finalFunc._airsyncOptions.description;
  }
  return finalFunc;
};

const fnExport = (obj) => {
  if (!obj || typeof obj !== 'object') {
    return obj;
  }
  const result = {};
  for (const key of Object.keys(obj)) {
    const value = obj[key];
    result[key] = (!value || value._isAirsync || typeof value !== 'function') ? value : fn(value);
  }
  return result;
};

module.exports.fn = fn;
module.exports.fnExport = fnExport;
module.exports.exec = exec;
