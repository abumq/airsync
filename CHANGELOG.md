## Unreleased

Intended for `3.0.0`: create the release with tag `v3.0.0`.

### Breaking changes
- `resolve()` only walks plain objects and arrays. Class instances, `Buffer`, `RegExp`, `Error` and similar objects are returned as is instead of being converted to plain objects (which dropped their prototype and methods)
- Typed arrays are returned as is instead of being copied
- `get()` returns `defaultVal` only when the value is `undefined` (was any falsy value, so `0`, `false` and `''` were replaced)
- `lodash.get` is no longer a peer dependency; `get()` has its own lodash style path support (`a.b[0].c`, `a["b.c"]`, `['a', 'b']`)
- The package has an `exports` map: only `airsync` and `airsync/get` can be imported. Deep imports such as `airsync/dist/fn` no longer resolve
- Requires Node 18 or newer

### Performance
- `resolve()` (and the first argument of `convertFn()` functions) visits each value once. 2.x walked every object twice at each nesting level, so time doubled with every level of depth: 100 to 2800 times faster on nested data
- Promises are only created where the input has one, so promise-free data is resolved synchronously

### Fixes
- Promises inside a promise's value are always resolved, including at the root and in root arrays (they were left as pending promises)
- Circular structures fail with a clear "possible circular reference" error naming the path, instead of overflowing the stack
- `endTime` is called once: it was called per element for arrays, and twice when a `convertFn()` function threw
- `keyEnd` is called when the key's value has resolved
- `setOptions()` no longer changes the options object passed to `convertFn()`, which leaked into other functions sharing it
- `convertFn()` defaults `name` to the function name, as documented (hooks received `undefined`)
- `convertFn()` throws a `TypeError` for non-functions right away instead of on first call
- Objects created with `Object.create(null)` no longer crash `resolve()`
- A `__proto__` key in the input (for example from `JSON.parse`) no longer replaces the prototype of the result
- Non-`Error` rejections are wrapped in an `Error` that keeps the original value in `cause`

### Added
- `copy: false` option for `resolve()` and `convertFn()`: promise-free parts of the input are returned as is instead of copied
- TypeScript declarations describe the real API (`resolve()` returns `Promise<Resolved<T>>`, `convertFn()` keeps the parameter and return types); `AirsyncOptions` and `Resolved` types are exported
- `airsync/get` import path works (it was documented but did not resolve)

### Tooling
- Tests moved from mocha to Vitest, with coverage thresholds and type tests
- Published code is no longer minified
- CI tests Node 22, 24 and 26 with Vitest, and Node 18 and 20 with a smoke test of the built package
- Releases publish the version from the release tag, with npm provenance

## 2.0.2
- Added `keyEnd` and `keyStart` in options for more debugging

## 2.0.0
- `json()` is now `resolve()`
- `fn()` is now `convertFn()`
- `fnExport` is now `exportFn()`
- Removed `exec()` in favour of encourging use of `convertFn()` instead
- `get` added back using `lodash.get` as peer dependency

## 1.0.11
- Add custom key for `spread()`

## 1.0.10
- 

## 1.0.9
- Control collision and race-condition for spread keys
- Merged `fnjson` and `fn` functionalities

## 1.0.8
- Fix: Typed arrays are no longer going to return `Array`

## 1.0.7
- Merged `jjson` and `json` functions

## 1.0.6
- Introduced `jjson` and `spread` for producing spreaded JSON objects

## 1.0.5
- Logo update no API change

## 1.0.4
- Removed `get()` and added it to README to remove dependency from `lodash.get`

## 1.0.3
- Simplified README to understand the features

## 1.0.2
- Initial release
- Package rename from craftx
