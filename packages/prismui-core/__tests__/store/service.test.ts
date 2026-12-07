import {destroy, getEnv, isAlive} from 'mobx-state-tree';
import type {IAnyModelType} from 'mobx-state-tree';
import {ServiceStore} from '../../src/store/service';
import type {IServiceStore} from '../../src/store/service';
import {FormStore, IFormStore} from '../../src/store/form';
import {CRUDStore} from '../../src/store/crud';
import {AppStore} from '../../src/store/app';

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
  const factory: IAnyModelType = model;
  const store: IServiceStore = factory.create(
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
  requests[0].reject(
    Object.assign(new Error('Request canceled'), {canceled: true})
  );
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

it('does not send a request superseded by synchronous cancellation reentry', async () => {
  const {store, requests} = setup();
  let replacement!: Promise<any>;
  const first = store.fetchData('/first', {});
  const env = getEnv(store);
  const original = env.fetcher;
  env.fetcher = (api: any, data: any, options: any) => {
    options.cancelExecutor?.(() => {
      replacement = store.fetchData('/replacement', {});
    });
    return original(api, data, options);
  };
  const middle = store.fetchData('/middle', {});
  const stale = store.fetchData('/stale', {}, {silent: true});
  expect(requests).toHaveLength(3);
  expect(store.fetching).toBe(true);
  requests.forEach(request => request.resolve({ok: true, data: {}}));
  await Promise.all([first, middle, stale, replacement]);
});

it('does not send a save superseded by a synchronous beforeSend callback', async () => {
  const {store, requests} = setup(FormStore);
  let current!: Promise<any>;
  const stale = store.saveRemote(
    '/stale',
    {},
    {
      beforeSend: () => {
        current = store.saveRemote('/current', {});
      }
    }
  );
  expect(requests).toHaveLength(1);
  requests[0].resolve({ok: true, data: {}});
  await Promise.all([stale, current]);
});

it('suppresses an old save failure after synchronous retry', async () => {
  const {store, requests, notify} = setup(FormStore);
  let retry!: Promise<any>;
  const first = store.saveRemote(
    '/old',
    {},
    {
      onFailed: () => {
        retry = store.saveRemote('/retry', {});
      }
    }
  );
  requests[0].resolve({ok: false, msg: 'Old failure', data: {}});
  await expect(first).resolves.toBeUndefined();
  expect(store.saving).toBe(true);
  expect(notify).not.toHaveBeenCalled();
  requests[1].resolve({ok: true, data: {}});
  await retry;
});

it('cancels on logical disposal while waiting for child stores', async () => {
  const {store, requests, canceled, enableCancel} = setup();
  enableCancel();
  store.addChildId('pending-child');
  const pending = store.fetchData('/pending', {});
  store.dispose();
  expect(isAlive(store)).toBe(true);
  expect(store.fetching).toBe(false);
  expect(canceled).toHaveBeenCalledTimes(1);
  requests[0].resolve({ok: true, data: {late: true}});
  await pending;
  expect(store.data.late).toBeUndefined();
});

it('settles a submit destroyed during an awaited validation hook', async () => {
  const store = setup(FormStore).store as IFormStore;
  const gate = deferred();
  const submit = jest.fn();
  const pending = store.submit(submit, [() => gate.promise]);
  destroy(store);
  gate.resolve(undefined);
  await expect(pending).resolves.toBeUndefined();
  expect(submit).not.toHaveBeenCalled();
});

it('tolerates physical destruction from a logical-disposal cancellation callback', async () => {
  const {store, requests, enableCancel, canceled} = setup();
  enableCancel();
  store.addChildId('waiting-child');
  const pending = store.fetchData('/pending', {});
  canceled.mockImplementation(() => destroy(store));
  expect(() => store.dispose()).not.toThrow();
  requests[0].resolve({ok: true, data: {late: true}});
  await expect(pending).resolves.toBeUndefined();
  expect(canceled).toHaveBeenCalledTimes(1);
});

it('retains raw schema and reprojects current locale/device without reinitializing data', async () => {
  const {store, requests} = setup();
  const env = getEnv(store);
  env.isMobile = () => false;
  const response = {
    ok: true,
    data: {
      type: 'wrapper',
      data: {name: 'Initial'},
      body: {
        'type': 'tpl',
        'tpl': 'Base',
        'mobile': {tpl: 'Mobile'},
        'en-US': {tpl: 'English'},
        'zh-CN': {tpl: '中文'}
      }
    }
  };
  const pending = store.fetchSchema('/schema', {});
  requests[0].resolve(response);
  await pending;
  expect(store.schema.body.tpl).toBe('English');
  expect(store.schemaRaw.body.tpl).toBe('Base');
  expect(response.data.body.tpl).toBe('Base');
  store.updateData({name: 'Edited'});
  const key = store.schemaKey;
  env.locale = 'zh-CN';
  env.isMobile = () => true;
  store.reprojectSchema();
  expect(store.schema.body.tpl).toBe('中文');
  expect(store.schemaKey).toBe(key);
  expect(store.data.name).toBe('Edited');
  expect(requests).toHaveLength(1);
  env.locale = 'unmatched';
  store.reprojectSchema();
  expect(store.schema.body.tpl).toBe('Mobile');
  env.isMobile = () => false;
  store.reprojectSchema();
  expect(store.schema.body.tpl).toBe('Base');
});

it('reprojects replaceText from the raw response once per environment change', async () => {
  const {store, requests} = setup();
  const env = getEnv(store);
  env.replaceText = {A: 'AA'};
  env.replaceTextIgnoreKeys = [];
  const pending = store.fetchSchema('/schema', {});
  requests[0].resolve({ok: true, data: {type: 'tpl', tpl: 'A', name: 'A'}});
  await pending;
  expect(store.schema.tpl).toBe('AA');
  const projected = store.schema;
  store.reprojectSchema();
  expect(store.schema).toBe(projected);
  expect(store.schema.tpl).toBe('AA');
  env.replaceTextIgnoreKeys = ['name'];
  store.reprojectSchema();
  expect(store.schema.name).toBe('A');
  expect(store.schema.tpl).toBe('AA');
  env.replaceText = {A: 'AAA'};
  store.reprojectSchema();
  expect(store.schema.tpl).toBe('AAA');
});

it('invalidates a remote page schema when App switches to an inline page', async () => {
  const request = deferred();
  const env = {
    translate: (key: string) => key,
    locale: 'en-US',
    isMobile: () => false,
    isCancel: () => false,
    notify: jest.fn(),
    fetcher: () => request.promise
  };
  const store = AppStore.create(
    {
      id: 'app-schema-test',
      storeType: AppStore.name,
      pages: [],
      activePage: null
    },
    env
  );
  nodes.push(store);
  const pending = store.fetchSchema('/old-page', {});
  store.setActivePage(
    {id: 'inline', schema: {type: 'tpl', tpl: 'Inline'}},
    env as any
  );
  request.resolve({ok: true, data: {type: 'tpl', tpl: 'Late'}});
  await pending;
  store.reprojectSchema();
  expect(store.schema.tpl).toBe('Inline');
  expect(store.schemaRaw).toBeNull();
  expect(store.initializing).toBe(false);
});
