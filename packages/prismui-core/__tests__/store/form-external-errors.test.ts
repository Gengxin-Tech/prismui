import {destroy, isAlive} from 'mobx-state-tree';
import {RendererStore, IFormStore, IFormItemStore} from '../../src/store';

let manager: ReturnType<typeof RendererStore.create>;
let form: IFormStore;
let field: IFormItemStore;

function addField(name: string, id = name) {
  return manager.addStore({
    id,
    path: `form/${id}`,
    parentId: form.id,
    storeType: 'FormItemStore',
    name
  }) as IFormItemStore;
}

beforeEach(() => {
  manager = RendererStore.create(
    {},
    {translate: (key: string) => key, notify: jest.fn(), isCancel: () => false}
  );
  form = manager.addStore({
    id: 'external-form',
    path: 'form',
    storeType: 'FormStore'
  }) as IFormStore;
  form.initData({
    name: 'value',
    other: 'other',
    items: [
      {id: 1, name: 'same'},
      {id: 2, name: 'same'}
    ]
  });
  field = addField('name');
});
afterEach(() => {
  if (isAlive(manager)) destroy(manager);
});

it('replaces only one source and preserves builtin errors during clearing and validation', async () => {
  field.addError('builtin', 'builtin');
  form.setExternalErrors({name: ['remote one']}, 'remote');
  form.setExternalErrors(
    {name: {msg: 'business', rule: 'businessRule'}},
    'business'
  );
  expect(field.errors).toEqual(['builtin', 'remote one', 'business']);
  form.setExternalErrors({name: ['remote two']}, 'remote');
  expect(field.errors).toEqual(['builtin', 'remote two', 'business']);
  form.clearExternalErrors('remote');
  expect(field.errors).toEqual(['builtin', 'business']);
  expect(field.errorData.find(item => item.rule === 'businessRule')?.msg).toBe(
    'business'
  );
  await form.validate(undefined, true, false, '');
  expect(field.errors).toEqual(['business']);
  expect(form.errors.name).toEqual(['business']);
  expect(form.valid).toBe(false);
  form.clearExternalErrors('business');
  expect(form.valid).toBe(true);
});

it('keeps readonly input intact and exposes unmatched errors until the field registers', () => {
  const errors = Object.freeze({
    late: Object.freeze([Object.freeze({msg: 'late error', rule: 'late'})])
  });
  form.setExternalErrors(errors, 'remote');
  expect(form.unmatchedExternalErrors).toEqual(['late error']);
  expect(form.errors.late).toEqual(['late error']);
  expect(form.valid).toBe(false);
  const late = addField('late');
  expect(late.errors).toEqual(['late error']);
  expect(form.unmatchedExternalErrors).toEqual([]);
  destroy(late);
  expect(form.unmatchedExternalErrors).toEqual(['late error']);
  const replacement = addField('late', 'replacement');
  expect(replacement.errors).toEqual(['late error']);
  expect(errors.late[0]).toEqual({msg: 'late error', rule: 'late'});
});

it('clears errors for changed inputs while retaining other fields and sources', () => {
  const other = addField('other');
  form.setExternalErrors({name: 'name error', other: 'other error'}, 'remote');
  form.setValueByName('name', 'new');
  expect(field.errors).toEqual([]);
  expect(other.errors).toEqual(['other error']);
  form.setValues({other: 'changed'});
  expect(other.errors).toEqual([]);
  expect(form.valid).toBe(true);
});

it('clears errors when a record resets or clears, and on record replacement', () => {
  for (const reset of [
    () => form.reset(),
    () => form.clear(),
    () => form.initData({id: 2, name: 'value'})
  ]) {
    form.setExternalErrors({name: 'invalid', late: 'unmatched'}, 'remote');
    reset();
    expect(field.errors).toEqual([]);
    expect(form.unmatchedExternalErrors).toEqual([]);
    expect(form.valid).toBe(true);
  }
});

it('clears indexed errors after array reorder even when the displayed values match', () => {
  const item = addField('items.0.name', 'item-name');
  form.setExternalErrors({'items.0.name': 'wrong row'}, 'remote');
  expect(item.errors).toEqual(['wrong row']);
  form.setValueByName('items', [...form.data.items].reverse());
  expect(item.errors).toEqual([]);
  expect(form.valid).toBe(true);
});

it('retains external errors inserted during asynchronous field validation', async () => {
  let resolve: (value: unknown) => void = () => {};
  field.config({validateApi: '/validate'});
  const pending = field.validate(
    form.data,
    () => new Promise(done => (resolve = done))
  );
  form.setExternalErrors({name: 'server error'}, 'remote');
  resolve(undefined);
  await pending;
  expect(field.errors).toEqual(['server error']);
  expect(field.valid).toBe(false);
});

it('blocks submission for external errors, including a source named remote', async () => {
  form.setExternalErrors({name: 'invalid'}, 'remote');
  const submit = jest.fn(async () => undefined);
  await expect(form.submit(submit, [], '', undefined, false)).rejects.toThrow(
    'Form.validateFailed'
  );
  expect(submit).not.toHaveBeenCalled();
  form.clearExternalErrors();
  await form.submit(submit);
  expect(submit).toHaveBeenCalledTimes(1);
});

it('updates every field sharing a name and supports arbitrary source identifiers', () => {
  const duplicate = addField('name', 'duplicate');
  form.setExternalErrors({name: 'error'}, '__proto__');
  expect(field.errors).toEqual(['error']);
  expect(duplicate.errors).toEqual(['error']);
  form.setExternalErrors({}, '__proto__');
  expect(field.errors).toEqual([]);
  expect(duplicate.errors).toEqual([]);
});

it('rechecks negative rules when another field changes after successful validation', async () => {
  field.config({rules: {notEqualsField: 'other'}});
  field.changeTmpValue('value');
  expect(await form.validate(undefined, true, false, '')).toBe(true);
  form.setValueByName('other', 'value');
  expect(await form.validate(undefined, false, false, '')).toBe(false);
});
