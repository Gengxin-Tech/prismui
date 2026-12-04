import {destroy, isAlive} from 'mobx-state-tree';
import {ServiceStore} from '../../src/store/service';
import {FormStore} from '../../src/store/form';
import {CRUDStore} from '../../src/store/crud';

function deferred() {
  let resolve!: (value: any) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<any>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return {promise, resolve, reject};
}

const nodes: Array<any> = [];
function setup(
  model:
    | typeof ServiceStore
    | typeof FormStore
    | typeof CRUDStore = ServiceStore
) {
  const requests: Array<ReturnType<typeof deferred>> = [];
  const canceled = jest.fn();
  const notify = jest.fn();
  let supportsCancel = false;
  const store = model.create(
    {id: 'service-test', storeType: model.name},
    {
      translate: (key: string) => key,
      locale: 'en-US',
      isCancel: (error: any) => error?.canceled,
      notify,
      fetcher: (_: any, __: any, options: any) => {
        if (supportsCancel) options.cancelExecutor?.(canceled);
        const request = deferred();
        requests.push(request);
        return request.promise;
      }
    }
  );
  nodes.push(store);
  return {
    store,
    requests,
    canceled,
    notify,
    enableCancel: () => {
      supportsCancel = true;
    }
  };
}

afterEach(() => {
  nodes.splice(0).forEach(store => {
    if (isAlive(store)) destroy(store);
  });
});

it.each(['fetchInitData', 'fetchData', 'fetchSchema'] as const)(
  '%s keeps the latest result when the fetcher cannot cancel',
  async method => {
    const {store, requests, notify} = setup();
    const success = jest.fn();
    const first = store[method]('/old', {}, {onSuccess: success});
    const latest = store[method]('/new', {});
    expect(requests).toHaveLength(2);
    requests[1].resolve({ok: true, data: {type: 'tpl', request: 'new'}});
    await latest;
    requests[0].resolve({ok: true, data: {type: 'tpl', request: 'old'}});
    await first;
    expect(
      method === 'fetchSchema' ? store.schema.request : store.data.request
    ).toBe('new');
    expect(store.fetching).toBe(false);
    expect(store.initializing).toBe(false);
    expect(success).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  }
);

it.each(['fetchInitData', 'fetchData', 'fetchSchema'] as const)(
  '%s ignores a canceled response and retains current loading state',
  async method => {
    const {store, requests, enableCancel, canceled} = setup();
    enableCancel();
    const first = store[method]('/old', {});
    const latest = store[method]('/new', {});
    expect(canceled).toHaveBeenCalledTimes(1);
    requests[0].resolve({ok: true, data: {type: 'tpl', request: 'old'}});
    await first;
    expect(method === 'fetchSchema' ? store.initializing : store.fetching).toBe(
      true
    );
    requests[1].resolve({ok: true, data: {type: 'tpl', request: 'new'}});
    await latest;
    expect(
      method === 'fetchSchema' ? store.schema.request : store.data.request
    ).toBe('new');
  }
);

it.each([
  'fetchInitData',
  'fetchData',
  'fetchSchema',
  'saveRemote',
  'checkRemote'
] as const)(
  '%s cancels on destruction and ignores late responses',
  async method => {
    const {store, requests, enableCancel, canceled, notify} = setup();
    enableCancel();
    const success = jest.fn();
    const pending = store[method]('/request', {}, {onSuccess: success});
    destroy(store);
    requests[0].resolve({ok: true, data: {type: 'tpl', request: 'late'}});
    await expect(pending).resolves.toBeUndefined();
    expect(canceled).toHaveBeenCalledTimes(1);
    expect(success).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  }
);

it.each([FormStore, CRUDStore])(
  '%s ignores save responses after destruction',
  async model => {
    const {store, requests, enableCancel, canceled, notify} = setup(model);
    enableCancel();
    const success = jest.fn();
    const pending = store.saveRemote('/save', {}, {onSuccess: success});
    destroy(store);
    requests[0].resolve({ok: true, data: {id: 1}});
    await expect(pending).resolves.toBeUndefined();
    expect(canceled).toHaveBeenCalledTimes(1);
    expect(success).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  }
);

it('clears loading on cancellation and permits a retry', async () => {
  const {store, requests} = setup();
  const first = store.fetchData('/request', {});
  requests[0].reject({canceled: true});
  await first;
  expect(store.fetching).toBe(false);
  const second = store.fetchData('/request', {});
  requests[1].resolve({ok: true, data: {request: 'retry'}});
  await second;
  expect(store.data.request).toBe('retry');
});

it('ignores stale CRUD results while maintaining the current page response', async () => {
  const {store, requests} = setup(CRUDStore);
  const first = store.fetchInitData('/old', {});
  const latest = store.fetchInitData('/new', {});
  requests[1].resolve({ok: true, data: {items: [{id: 'new'}], total: 1}});
  await latest;
  requests[0].resolve({ok: true, data: {items: [{id: 'old'}], total: 1}});
  await first;
  expect(store.data.items).toEqual([{id: 'new'}]);
});

it.each(['fetchInitData', 'fetchData', 'saveRemote'] as const)(
  '%s tolerates destruction from a synchronous success callback',
  async method => {
    const {store, requests, notify} = setup();
    const pending = store[method](
      '/request',
      {},
      {
        onSuccess: () => {
          destroy(store);
        },
        successMessage: 'Saved'
      }
    );
    requests[0].resolve({ok: true, data: {id: 1}});
    await expect(pending).resolves.toBeUndefined();
    expect(notify).not.toHaveBeenCalled();
  }
);

it('does not finish a replacement request after an older success callback resolves', async () => {
  const {store, requests} = setup();
  const callback = deferred();
  const first = store.fetchData(
    '/old',
    {},
    {onSuccess: () => callback.promise}
  );
  requests[0].resolve({ok: true, data: {request: 'old'}});
  await Promise.resolve();
  const latest = store.fetchData('/new', {});
  callback.resolve(undefined);
  await first;
  expect(store.fetching).toBe(true);
  requests[1].resolve({ok: true, data: {request: 'new'}});
  await latest;
  expect(store.data.request).toBe('new');
});
