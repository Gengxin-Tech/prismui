import {destroy} from 'mobx-state-tree';
import {ModalStore, IModalStore} from '../../src/store/modal';

let store: IModalStore;
beforeEach(() => {
  store = ModalStore.create(
    {id: 'modal-schema', storeType: 'ModalStore'},
    {translate: (key: string) => key}
  );
});
afterEach(() => destroy(store));

function deferred() {
  let resolve: (value: object) => void = () => {};
  let reject: (reason: Error) => void = () => {};
  const promise = new Promise<object>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return {promise, resolve, reject};
}

it('accepts synchronous schemas immediately and ignores an older asynchronous result', async () => {
  const old = deferred();
  const pending = store.setSchema(old.promise);
  store.setSchema({type: 'tpl', tpl: 'new'});
  expect(store.schema).toEqual({type: 'tpl', tpl: 'new'});
  old.resolve({type: 'tpl', tpl: 'old'});
  await pending;
  expect(store.schema.tpl).toBe('new');
});

it('settles a newer asynchronous schema before an older response', async () => {
  const old = deferred();
  const latest = deferred();
  const first = store.setSchema(old.promise);
  const second = store.setSchema(latest.promise);
  latest.resolve({type: 'tpl', tpl: 'latest'});
  await second;
  old.resolve({type: 'tpl', tpl: 'old'});
  await first;
  expect(store.schema.tpl).toBe('latest');
  expect(store.loading).toBe(false);
});

it('invalidates late completions when closing or resetting a modal', async () => {
  for (const close of [() => store.setEntered(false), () => store.reset()]) {
    const response = deferred();
    store.setEntered(true);
    const pending = store.setSchema(response.promise);
    close();
    store.setSchema({tpl: 'reopened'});
    response.resolve({tpl: 'closed'});
    await pending;
    expect(store.schema.tpl).toBe('reopened');
  }
});

it('surfaces the current rejection and clears loading without an unhandled promise', async () => {
  const response = deferred();
  const pending = store.setSchema(response.promise);
  expect(store.schemaLoading).toBe(true);
  expect(store.loading).toBe(false);
  response.reject(new Error('schema failed'));
  await pending;
  expect(store.schemaLoading).toBe(false);
  expect(store.error).toBe(true);
  expect(store.msg).toBe('schema failed');
  store.setSchema({tpl: 'retry'});
  expect(store.error).toBe(false);
});

it('ignores stale rejections and releases asynchronous work when disposed', async () => {
  const response = deferred();
  const pending = store.setSchema(response.promise);
  store.setSchema({tpl: 'current'});
  response.reject(new Error('stale error'));
  await pending;
  expect(store.error).toBe(false);
  const late = deferred();
  const disposed = store.setSchema(late.promise);
  store.dispose();
  late.resolve({tpl: 'disposed'});
  await disposed;
});
