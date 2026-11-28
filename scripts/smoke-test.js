// Checks the built package (dist/) through its public entry points without any
// test framework, so it can run on every Node version the package supports.
// Run `yarn build` first.

const assert = require('node:assert/strict');

const main = async () => {
  // resolved through package.json "exports", like a consumer would
  const airsync = require('airsync');
  const { get } = require('airsync/get');
  const esm = await import('airsync');

  assert.equal(typeof airsync, 'function');
  assert.equal(esm.default, airsync);
  assert.equal(esm.resolve, airsync.resolve);
  assert.equal(esm.convertFn, airsync.convertFn);

  const { resolve, spread, convertFn, exportFns } = airsync;

  const props = await resolve({
    a: Promise.resolve(1),
    nested: { list: [Promise.resolve({ b: Promise.resolve(2) })] },
    [spread()]: Promise.resolve({ c: 3 }),
  });
  assert.deepEqual(props, { a: 1, nested: { list: [{ b: 2 }] }, c: 3 });

  const describe = convertFn(({ name }, title) => `${title}${name}`);
  assert.equal(await describe({ name: Promise.resolve('John') }, Promise.resolve('Mr. ')), 'Mr. John');

  const { double } = exportFns({ double: (n) => n * 2 });
  assert.equal(await double(Promise.resolve(2)), 4);

  assert.equal(await get(Promise.resolve({ a: { b: [0, 5] } }), 'a.b[1]'), 5);

  let deep = { leaf: Promise.resolve(1) };
  for (let i = 0; i < 30; i++) deep = { x: deep };
  const start = Date.now();
  await resolve(deep);
  assert.ok(Date.now() - start < 500, 'depth 30 should resolve quickly');

  console.log(`airsync smoke test passed on Node ${process.version}`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
