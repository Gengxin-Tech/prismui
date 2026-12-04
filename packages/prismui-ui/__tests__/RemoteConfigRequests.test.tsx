import {destroy} from 'mobx-state-tree';
import {Store} from '../src/components/WithRemoteConfig';

it.each([false, true])(
  'retains the latest remote config with cancellation=%s',
  async cancel => {
    const store = Store.create();
    store.setComponent({props: {}});
    const requests: Array<(value: any) => void> = [];
    const afterLoad = jest.fn();
    const env: any = {
      fetcher: (_: any, __: any, options: any) =>
        new Promise(resolve => {
          requests.push(resolve);
          if (cancel) options.cancelExecutor(() => {});
        })
    };
    const old = store.load(env, '/old', {}, {afterLoad});
    const current = store.load(env, '/current', {}, {afterLoad});
    expect(requests).toHaveLength(2);
    requests[1]({ok: true, data: {value: 'current'}});
    await current;
    requests[0]({ok: true, data: {value: 'old'}});
    await old;
    expect(store.config).toEqual({value: 'current'});
    expect(afterLoad).toHaveBeenCalledTimes(1);
    destroy(store);
  }
);

it('does not apply config after adaptor reentry', async () => {
  const store = Store.create();
  store.setComponent({props: {}});
  let resolve!: (value: any) => void;
  const env: any = {
    fetcher: () =>
      new Promise(done => {
        resolve = done;
      })
  };
  const afterLoad = jest.fn();
  const pending = store.load(
    env,
    '/old',
    {},
    {
      adaptor: () => {
        store.setConfig({value: 'current'}, {});
        return {value: 'old'};
      },
      afterLoad
    }
  );
  resolve({ok: true, data: {}});
  await pending;
  expect(store.config).toEqual({value: 'current'});
  expect(afterLoad).not.toHaveBeenCalled();
  destroy(store);
});

it('retains a request started during root replacement cancellation', async () => {
  const store = Store.create();
  store.setComponent({props: {}});
  const requests: Array<(value: any) => void> = [];
  let nested!: Promise<any>;
  const env: any = {fetcher: (api: string, _: any, options: any) => new Promise(resolve => {
    requests.push(resolve);
    if (api === '/old') options.cancelExecutor(() => {nested = store.load(env, '/current', {});});
  })};
  const old = store.load(env, '/old', {});
  store.setConfig({value: 'stale'}, {});
  expect(store.fetching).toBe(true);
  expect(store.config).toBeUndefined();
  requests[1]({ok: true, data: {value: 'current'}});
  await nested;
  requests[0]({ok: true, data: {value: 'old'}});
  await old;
  expect(store.config).toEqual({value: 'current'});
  destroy(store);
});
