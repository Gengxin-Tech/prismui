import {
  destroy,
  getLivelinessChecking,
  isAlive,
  onPatch,
  setLivelinessChecking
} from 'mobx-state-tree';
import {RendererStore, ServiceStore} from '../../src/store';
import {IRootStore, RootStore} from '../../src/store/root';

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return {promise, resolve, reject};
}

const stores: IRootStore[] = [];
const originalLiveliness = getLivelinessChecking();

function root(id = 'root-init') {
  const store = RootStore.create({id, storeType: RootStore.name});
  stores.push(store);
  return store;
}

beforeAll(() => setLivelinessChecking('error'));
afterAll(() => setLivelinessChecking(originalLiveliness));
afterEach(() => {
  stores.splice(0).forEach(store => {
    if (isAlive(store)) destroy(store);
  });
});

test('init completes immediately for synchronous initialization', async () => {
  const store = root();
  const initialize = jest.fn();
  const pending = store.init(initialize);
  expect(initialize).toHaveBeenCalledTimes(1);
  expect(store.ready).toBe(true);
  await expect(pending).resolves.toBeUndefined();
});

test('init stays unready until asynchronous initialization completes', async () => {
  const store = root();
  const request = deferred();
  const pending = store.init(() => request.promise);
  expect(store.ready).toBe(false);
  request.resolve();
  await expect(pending).resolves.toBeUndefined();
  expect(store.ready).toBe(true);
  expect(store.runtimeError).toBeUndefined();
});

test.each(['synchronous', 'asynchronous'])(
  'init retains the real %s error on a live root',
  async mode => {
    const store = root();
    const error = new Error('renderer initialization failed');
    const pending = store.init(() => {
      if (mode === 'synchronous') throw error;
      return Promise.reject(error);
    });
    await expect(pending).resolves.toBeUndefined();
    expect(store.ready).toBe(true);
    expect(store.runtimeError).toBe(error.message);
    expect(store.runtimeErrorStack).toBe(error.stack);
  }
);

test.each(['resolve', 'reject'] as const)(
  'late init %s settles after root destruction without a dead-node write',
  async outcome => {
    const store = root();
    const patches: string[] = [];
    onPatch(store, patch => patches.push(patch.path));
    const request = deferred();
    const pending = store.init(() => request.promise);
    const completion = expect(pending).resolves.toBeUndefined();
    destroy(store);
    const before = patches.slice();
    expect(isAlive(store)).toBe(false);
    if (outcome === 'resolve') request.resolve();
    else request.reject(new Error('late failure from destroyed root'));
    await completion;
    expect(patches).toEqual(before);
  }
);

test.each(['return', 'throw'])(
  'init tolerates an initializer that destroys its own root then %s',
  async outcome => {
    const store = root();
    const pending = store.init(() => {
      destroy(store);
      if (outcome === 'throw') throw new Error('destroyed during init');
    });
    await expect(pending).resolves.toBeUndefined();
    expect(isAlive(store)).toBe(false);
  }
);

test.each(['resolve', 'reject'] as const)(
  'init ignores late %s while disposal waits for a child',
  async outcome => {
    const owner = RendererStore.create({});
    const store = owner.addStore({
      id: 'disposing-root',
      path: '',
      storeType: RootStore.name
    }) as IRootStore;
    stores.push(store);
    const child = owner.addStore({
      id: 'disposing-root-child',
      path: 'body',
      parentId: store.id,
      storeType: ServiceStore.name
    });
    try {
      const request = deferred();
      const pending = store.init(() => request.promise);
      owner.removeStore(store);
      expect(isAlive(store)).toBe(true);
      expect(store.disposed).toBe(true);
      if (outcome === 'resolve') request.resolve();
      else request.reject(new Error('late failure during disposal'));
      await expect(pending).resolves.toBeUndefined();
      expect(store.ready).toBe(false);
      expect(store.runtimeError).toBeUndefined();
      expect(store.runtimeErrorStack).toBeUndefined();
      const initialize = jest.fn();
      await expect(store.init(initialize)).resolves.toBeUndefined();
      expect(initialize).not.toHaveBeenCalled();
      owner.removeStore(child);
      expect(isAlive(store)).toBe(false);
    } finally {
      if (isAlive(child)) owner.removeStore(child);
      if (isAlive(owner)) destroy(owner);
    }
  }
);

test.each(['resolve', 'reject'] as const)(
  'an old root init %s cannot complete the replacement root with the same id',
  async outcome => {
    const previous = root('reused-root');
    const request = deferred();
    const previousInit = previous.init(() => request.promise);
    const completion = expect(previousInit).resolves.toBeUndefined();
    destroy(previous);
    const current = root('reused-root');
    const currentRequest = deferred();
    const currentInit = current.init(() => currentRequest.promise);
    if (outcome === 'resolve') request.resolve();
    else request.reject(new Error('previous root failed'));
    await completion;
    expect(current.ready).toBe(false);
    expect(current.runtimeError).toBeUndefined();
    currentRequest.resolve();
    await currentInit;
    expect(current.ready).toBe(true);
    expect(current.runtimeError).toBeUndefined();
  }
);
