import { convertFn } from '../src/index.js';

const buildPerson_ = (details) => Promise.resolve(details);

const queryPerson_ = () => buildPerson_({
  id: 1,
  name: 'John',
  age: 85,
  height: 173,
  weight: 70,
});

const queryDetails_ = (person) => Promise.resolve({
  description: `His name is ${person.name} (${person.id})`,
  ageDescription: `Age is ${person.age}`,
});

const queryProfile_ = (person) => Promise.resolve({
  height: `This person is ${person.height} cm tall`,
  weight: `This person is ${person.weight} kg in weight`,
});

const queryCompany_ = () => Promise.resolve({
  name: 'Amrayn Web Services',
  department: 'IT',
});

const getResponse_ = (doThrow = false) => (doThrow
  ? Promise.reject('Thrown intentionally')
  : Promise.resolve({ status: 200 }));

export const buildPerson = convertFn(buildPerson_);
export const queryPerson = convertFn(queryPerson_);
export const queryProfile = convertFn(queryProfile_);
export const queryDetails = convertFn(queryDetails_);
export const queryCompany = convertFn(queryCompany_);
export const getResponse = convertFn(getResponse_);

export const JOHN = {
  id: 1,
  name: 'John',
  age: 85,
  height: 173,
  weight: 70,
};

export const MIKE = {
  id: 2,
  name: 'Mike',
  age: 43,
  height: 180,
  weight: 63,
};

export const JOHN_PROFILE = {
  height: 'This person is 173 cm tall',
  weight: 'This person is 70 kg in weight',
};
