const { get } = require('../src/get');

const getProfile = async (uid) => ({
  name: 'John_' + uid,
  age: 45,
  father: {
    name: 'Peter_' + uid,
  },
  children: [{ name: 'Sam_' + uid }],
});

(async () => {
  console.log(await get(getProfile(123), 'father.name')) // output: Peter_123
  console.log(await get(getProfile(123), 'children[0].name')) // output: Sam_123
  console.log(await get(getProfile(123), 'mother.name', 'Steph')) // output: Steph
  console.log(await get(getProfile(123), 'brother.name')) // output: undefined
})();

/*
output:
-----------------------------------

Peter_123
Sam_123
Steph
undefined
*/
