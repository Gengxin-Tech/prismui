import {str2rules, validate} from '../../src/utils/validations';

it.each([
  [0, 0, false],
  [false, false, false],
  [0, '0', false],
  [1, 0, true],
  ['', 0, true],
  [null, 0, true],
  [undefined, 0, true]
])('validates notEquals for %s against %s', (value, target, valid) => {
  expect(validate(value, {}, {notEquals: [target]}).length === 0).toBe(valid);
});

it.each([
  [0, '0', false],
  [false, false, false],
  [1, 0, true],
  ['', '', true]
])('validates notEqualsField for %s against %s', (value, target, valid) => {
  expect(
    validate(value, {other: target}, {notEqualsField: 'other'}).length === 0
  ).toBe(valid);
});

it.each([
  [0, [0, false], false],
  [false, [0, false], false],
  ['0', [0, false], true],
  ['admin', 'admin, root', false],
  ['user', 'admin, root', true],
  ['', [''], true],
  [null, [], true],
  ['x', [], true]
])('validates notIn for %s against %s', (value, list, valid) => {
  expect(validate(value, {}, {notIn: [list]}).length === 0).toBe(valid);
});

it('resolves list expressions and supports an explicit separator', () => {
  expect(validate(0, {blocked: [0]}, {notIn: '${blocked}'})).toHaveLength(1);
  expect(validate('admin', {}, {notIn: ['admin|root', '|']})).toHaveLength(1);
});

it('does not mutate global or sticky regular expressions across repeated validation', () => {
  for (const regexp of [/blocked/g, new RegExp('blocked', 'y')]) {
    regexp.lastIndex = 2;
    for (let index = 0; index < 3; index++) {
      expect(validate('blocked', {}, {notMatchRegexp: regexp})).toHaveLength(1);
      expect(regexp.lastIndex).toBe(2);
    }
  }
});

it('accepts regex literals and raw patterns through the public parser', () => {
  const rules = str2rules('notMatchRegexp:/foo,bar/i,isRequired');
  expect(validate('FOO,BAR', {}, rules)).toHaveLength(1);
  expect(validate('safe', {}, rules)).toEqual([]);
  expect(validate('blocked', {}, {notMatchRegexp: '^blocked$'})).toHaveLength(
    1
  );
});

it('reports malformed regex configuration without throwing', () => {
  expect(validate('value', {}, {notMatchRegexp: '//'})).toHaveLength(1);
  expect(validate('value', {}, {notMatchRegexp: '/foo/z'})).toHaveLength(1);
  expect(
    validate('blocked\n', {}, {notMatchRegexp: '/^blocked.$/s'})
  ).toHaveLength(1);
  expect(validate('value', {}, {notMatchRegexp: '['})).toHaveLength(1);
  expect(validate('', {}, {notMatchRegexp: '['})).toEqual([]);
});
