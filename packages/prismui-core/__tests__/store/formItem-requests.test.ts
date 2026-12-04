import {destroy, isAlive} from 'mobx-state-tree';
import {FormItemStore} from '../../src/store/formItem';

const stores: any[] = [];
function setup() {
  const requests: Array<{api: any; resolve: (value: any) => void}> = [];
  const canceled = jest.fn();
  const store = FormItemStore.create(
    {
      id: 'item',
      storeType: 'FormItemStore',
      name: 'field',
      tmpValue: 'first',
      validateApi: '/validate'
    },
    {
      translate: (key: string) => key,
      notify: jest.fn(),
      isCancel: () => false,
      fetcher: (api: any, _: any, options: any) =>
        new Promise(resolve => {
          requests.push({api, resolve});
          options?.cancelExecutor?.(canceled);
        })
    }
  );
  stores.push(store);
  return {store, requests, canceled};
}
afterEach(() =>
  stores.splice(0).forEach(store => isAlive(store) && destroy(store))
);

it('ignores an older whole-options response', async () => {
  const {store, requests} = setup();
  const old = store.loadOptions('/old', {}),
    current = store.loadOptions('/current', {});
  requests[1].resolve({ok: true, data: {options: [{value: 'current'}]}});
  await current;
  requests[0].resolve({ok: true, data: {options: [{value: 'old'}]}});
  await old;
  expect(store.options).toEqual([{value: 'current'}]);
});

it('ignores remote validation for a superseded value', async () => {
  const {store, requests} = setup();
  const old = store.validate({field: 'first'});
  store.changeTmpValue('second');
  const current = store.validate({field: 'second'});
  requests[1].resolve({ok: true, data: {}});
  await current;
  requests[0].resolve({ok: false, status: 422, errors: 'Old value invalid'});
  await old;
  expect(store.errors).toEqual([]);
  expect(store.validating).toBe(false);
});

it('accepts validation after an equivalent API object is supplied again', async () => {
  const {store, requests} = setup();
  store.config({validateApi: {url: '/validate'}});
  const pending = store.validate({field: 'first'});
  store.config({validateApi: {url: '/validate'}});
  requests[0].resolve({
    ok: false,
    status: 422,
    errors: 'Current value invalid'
  });
  await expect(pending).resolves.toBe(false);
  expect(store.errors).toEqual(['Current value invalid']);
});

it('cancels options on destruction and settles late results', async () => {
  const {store, requests, canceled} = setup();
  const pending = store.loadOptions('/options', {});
  destroy(store);
  expect(canceled).toHaveBeenCalledTimes(1);
  requests[0].resolve({ok: true, data: {options: []}});
  await expect(pending).resolves.toBeNull();
});

it('loads independent tree nodes concurrently', async () => {
  const {store, requests, canceled} = setup();
  store.setOptions([
    {value: 'A', defer: true},
    {value: 'B', defer: true}
  ]);
  const a = store.deferLoadOptions(store.options[0], '/A', {});
  const b = store.deferLoadOptions(store.options[1], '/B', {});
  expect(canceled).not.toHaveBeenCalled();
  requests[1].resolve({ok: true, data: {options: [{value: 'B1'}]}});
  await b;
  requests[0].resolve({ok: true, data: {options: [{value: 'A1'}]}});
  await a;
  expect(store.options.map((node: any) => node.children[0].value)).toEqual([
    'A1',
    'B1'
  ]);
});

it('invalidates pending nodes when root options are replaced', async () => {
  const {store, requests, canceled} = setup();
  store.setOptions([{value: 'same-value', label: 'Old', defer: true}]);
  const pending = store.deferLoadOptions(store.options[0], '/old', {});
  store.setOptions([{value: 'same-value', label: 'New', defer: true}]);
  expect(canceled).toHaveBeenCalledTimes(1);
  requests[0].resolve({ok: true, data: {options: [{value: 'stale-child'}]}});
  await pending;
  expect(store.options).toEqual([
    {value: 'same-value', label: 'New', defer: true}
  ]);
});

it('rejects autofill responses after the source value changes', async () => {
  const {store, requests} = setup();
  const pending = store.loadAutoUpdateData('/autofill', {});
  store.changeTmpValue('second');
  requests[0].resolve({ok: true, data: {name: 'old'}});
  await expect(pending).resolves.toBeUndefined();
});
