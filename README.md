<p align="center">
    <a href="https://github.com/abumq/airsync">
      <img width="190px" src="https://github.com/abumq/airsync/raw/main/assets/logo.png?v2" />
    </a>
</p>

<p align="center">
  <a aria-label="NPM version" href="https://www.npmjs.com/package/airsync">
    <img alt="" src="https://img.shields.io/npm/v/airsync.svg?style=ffor-the-badge&labelColor=000000&">
  </a>
  <a aria-label="Tests" href="https://github.com/abumq/airsync/actions/workflows/run-tests.yml">
    <img alt="" src="https://github.com/abumq/airsync/actions/workflows/run-tests.yml/badge.svg">
  </a>
  <a aria-label="License" href="https://github.com/abumq/airsync/blob/main/LICENSE">
    <img alt="" src="https://img.shields.io/npm/l/airsync?style=ffor-the-badge&labelColor=000000">
  </a>
</p>

# The Problem

Server code often builds one object from many async calls, such as page props or an API response. The natural way to write it is also the slow way:

```javascript
const props = {
  user: await getUser(id),       // waits ~100ms
  posts: await getPosts(id),     // then waits another ~100ms
  comments: await getComments(id), // and another
};                               // ~300ms, though none of these depend on each other
```

Each `await` blocks the next call. `Promise.all` fixes the timing but loses the shape: you juggle array positions, and nesting or calls that depend on another call's result get messy fast.

# What AirSync Does

You write the object you want with promises in it, and `resolve()` gives you the same object with every promise replaced by its value, at any depth, with one `await`:

```javascript
const { resolve, convertFn } = require('airsync');

const props = await resolve({
  user: getUser(id),
  posts: getPosts(id),
  sidebar: { comments: getComments(id) }, // nested promises work too
}); // ~100ms: all three run at the same time
```

For calls that need another call's result, wrap the function with `convertFn()` and pass the promise straight in. It waits only for its own inputs while everything else keeps running:

```javascript
const getRecommendations = convertFn((user) => recommendFor(user.interests));

const user = getUser(id); // not awaited
const props = await resolve({
  user,
  posts: getPosts(id),                   // starts now
  recommendations: getRecommendations(user), // starts as soon as user is ready
});
```

AirSync doesn't make any single call faster. It makes writing code where independent calls run concurrently the easy default, instead of `await` after `await`.

# Getting Started

### Installation

```bash
npm i airsync -S
# or
yarn add airsync
```

Requires Node.js 18 or newer. TypeScript declarations are included.

### Import

You can use any of these methods to use airsync in your application

```javascript
// using modules
import { convertFn, resolve } from "airsync";

// or using package
import airsync from "airsync";

// using require

const { convertFn, resolve } = require("airsync");

const airsync = require("airsync");
```

# 1. JSON
### Problem
```javascript
const calcAge = async () => 65; // note the async

// this will not result in correct `age`
const props = {
  age: calcAge(),
}

// output:
// {age: Promise}
// Promise {<fulfilled>: undefined}
```
### Existing Solution
Either you can write await for each one of the promises, like:
```javascript
const props = {
  age: await calcAge(),
}
```

#### Problems with this solution

 * This is going to blow out very soon, meaning, as you introduce new calls or fields in this JSON, it will become very unreadable
 * The biggest problem with this is performance. This is becoming blocking calls as we are going to await for the results from functions

### AirSync Solution

You can use AirSync to solve this issue
```javascript
const { resolve } = require("airsync");

const props = resolve({
  age: calcAge(),
})
```

## Spread Operator
### Problem
Lets say you have a code

```js
const encodeKey = async () => {
  return { keyId: 123 }
}
```

and you want to create JSON like:
```js
{
  keyId: 123
}
```

the following **WILL NOT** create desired result
```js
const result = await resolve({
  keyId: encodeKey(),
})
```

what about this?

```js
const result = await resolve({
  ...encodeKey(),
})
```
This is also not going to work because `encodeKey()` is an async function.

### Existing Solution
We have a solution
```js
const result = await resolve({
  ...await encodeKey(),
})
```

#### Problems with this solution
All of a sudden, our code has to wait for `encodeKey` to finish, and if the JSON being produced is long with a lot of `await` like this, this is going to be very slow.

### AirSync Solution
Luckily, we have `spread()`

```js
const { spread, resolve } = require('airsync');

const result = await resolve({
  [spread()]: encodeKey(),
})
```

This will result in correct JSON + this code will run asynchronously no matter how many objects are "spreaded".

Try it on [RunKit](https://npm.runkit.com/airsync)

## What gets resolved

`resolve()` walks plain objects and arrays and awaits every promise (or thenable) it finds, including promises inside the value of another promise. Everything else is returned as is: `Date`, `Map`, `Set`, typed arrays, `Buffer`, `RegExp`, `Error`, functions and instances of your own classes. Promises inside a `Map`, a `Set` or a class instance are not resolved.

The result is a new object; the input is never changed. Pass `{ copy: false }` to get back the original objects and arrays for parts of the input that contain no promises, which saves copying large data:

```js
const result = await resolve({ user: getUser(), settings: bigSettingsObject }, { copy: false });
result.settings === bigSettingsObject; // true
```

## Max depth

Default object depth supported by airsync is `64`. Deeper input, including circular structures, is rejected with an error naming the path where the limit was reached.

## TypeScript

The types follow the values: `resolve()` returns `Promise<Resolved<T>>`, where every promise in `T` is replaced by its value, and functions from `convertFn()` keep their parameter and return types while accepting promises.

```ts
import { resolve, convertFn, type Resolved, type AirsyncOptions } from 'airsync';

const props = await resolve({ age: Promise.resolve(65), name: 'John' });
// props: { age: number; name: string }
```

# 2. Async Function
## Problem
```javascript
const getAge = async () => 123;
const getDetail = async (age) => `The age is ${age}`;
```

```javascript
await getDetail(getAge());

// output:
// The age is [object Promise]
// Promise {<fulfilled>: undefined}
```

## Existing Solution
Either you can wait for the `getAge()` to be resolved first and then pass it to `getDetail()` like this:
```javascript
await getDetail(await getAge());
```

or you can extract out it to variable.

### Problems with this solution

 * This is going to blow out very soon, meaning, as you introduce new calls, it will become very unreadable
 * The biggest problem with this is performance. This is becoming blocking calls as we are going to await for the results from functions

## AirSync Solution

```javascript
const { convertFn } = require("airsync");
// or you can import using 
// const airsync = require('airsync') 
// and use airsync.convertFn(...)

const getAge = async () => 123;
const getDetail = convertFn(async (age) => `The age is ${age}`); // notice the wrap around "convertFn"

const result = await getDetail(getAge());
```

Try it on [RunKit](https://npm.runkit.com/airsync)

# Misc Features

## Options

If the first parameter is an object for the `convertFn()`, that object is used for setting up the options.

For example:

```javascript
const getNumb = convertFn(() => 123, {
  startTime: res.startTime,
  endTime: res.endTime,
});
```

You can also override the options for a crafted function later.

```javascript
getNumb.setOptions({
  // hint: server-timing
  startTime: res.startTime,
  endTime: res.endTime,

  name: "getNumb",
  description: "Get number",

  debug: false, // to enable airsync debugging
});
```

Following are the possible options

| **Option**    | **Description**                                                                                                                                                             |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`        | An identity for the function. Defaults to `<function>.name` - **IT MUST NOT CONTAIN SPACE**. `resolve()` only calls the hooks when a `name` is set                            |
| `description` | A description for the function                                                                                                                                              |
| `startTime`   | Function for [server timing](https://www.w3.org/TR/server-timing/) - `(name, description) => {}` - the `name` and `description` is passed back to this function             |
| `endTime`     | Function for [server timing](https://www.w3.org/TR/server-timing/) - `(name) => {}` - called once, whether the work succeeds or fails                                       |
| `keyStart`    | `resolve()` only - `(name, key) => {}` - called when a top-level key starts resolving                                                                                       |
| `keyEnd`      | `resolve()` only - `(name, key) => {}` - called when the value of a top-level key has resolved                                                                              |
| `copy`        | `resolve()` and `convertFn()` - set to `false` to return promise-free parts of the input as is instead of copying them. Default `true`                                      |
| `debug`       | Boolean value to tell airsync whether debug logging is enabled or not. It will use a global `logger.debug()` object. If no such object exists, it will use `console.debug()` |

`resolve()` takes the same options as its second argument:

```javascript
const props = await resolve({ user: getUser() }, {
  name: 'props',
  startTime: res.startTime,
  endTime: res.endTime,
});
```

## Bulk Export (Advanced)

Converting existing exports to crafted functions is easy, either using `convertFn` for each function which can be cumbersome depending on number of functions; or you can simply convert the whole object using a helper function `exportFns`.

Let's say you have:

```javascript
const function1 = () => {};
const function2 = () => {};

module.exports = {
  function1,
  function2,
};
```

Just use `exportFns` when exporting

```javascript
const { exportFns } = require("airsync");

const function1 = () => {};
const function2 = () => {};

module.exports = exportFns({
  function1,
  function2,
});
```

Alternatively, you can do it when importing like in example of `/examples/resolve.js`. Doing it multiple times does not harm.

## Get Object Value

If you have a function that returns an object, and you want to grab just one specific value from the object, you can use following `get` function to do that.

```js
const { get } = require('airsync/get');
// or
import { get } from 'airsync/get';
```

Paths use the lodash style: `father.name`, `children[0].name`, `settings["dotted.key"]` or an array such as `['settings', 'dotted.key']`. The default value is returned only when the value at the path is `undefined`, so `0`, `false` and `''` come back as they are.

```javascript

const getProfile = async (uid) => ({
  name: "John",
  age: 45,
  father: {
    name: "Peter",
  },
  children: [{ name: "Sam" }],
});

(async () => {
  console.log(await get(getProfile(), "father.name")); // output: Peter
  console.log(await get(getProfile(), "children[0].name")); // output: Sam
  console.log(await get(getProfile(), "mother.name", "Steph")); // output: Steph
  console.log(await get(getProfile(), "brother.name")); // output: undefined
})();
```

# Development

```bash
yarn install
yarn test            # run the tests once (Vitest), including the type tests
yarn test:watch      # re-run tests on change
yarn test:coverage   # tests with a coverage report in coverage/
yarn build           # emit dist/ (JavaScript and .d.ts)
yarn test:smoke      # check the built package through its public entry points
```

Development needs Node.js 22.12 or newer (for Vitest); the published package runs on Node.js 18 and newer.

To release, create a GitHub release with a semver tag such as `v3.0.0`. The publish workflow runs the tests, publishes that version to npm with provenance, and commits the version and change log to `main`.

# License

```
Copyright (c) 2020-present @abumq (Majid Q.)
Copyright (c) 2020-present Firewebkit

https://github.com/abumq/airsync

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```
