import {destroy} from 'mobx-state-tree';
import {NavigationRenderer} from '../../src/renderers/Nav';

function deferred() {
  let resolve!: (value?: any) => void;
  const promise = new Promise<any>(done => {
    resolve = done;
  });
  return {promise, resolve};
}

function setup() {
  const requests: Array<ReturnType<typeof deferred>> = [];
  const jumpTo = jest.fn();
  const props: any = {
    data: {},
    source: '/nav',
    level: 1,
    dispatchEvent: jest.fn(),
    env: {
      isCurrentUrl: () => false,
      jumpTo,
      fetcher: () => {
        const request = deferred();
        requests.push(request);
        return request.promise;
      }
    }
  };
  const renderer = new NavigationRenderer(props, {
    registerComponent() {}
  } as any);
  const rendered: any = renderer.render();
  const owner = new rendered.type(rendered.props);
  const wrapped = owner.render();
  const remote = new wrapped.type(wrapped.props);
  remote.setConfig([
    {value: 'A', label: 'A', defer: true},
    {value: 'B', label: 'B', children: [{value: 'B0', label: 'B0'}]}
  ]);
  return {props, remote, store: owner.store, requests, jumpTo};
}

it('retains both sibling results when Nav defer callbacks complete together', async () => {
  const {remote, store, requests} = setup();
  const a = remote.deferLoadConfig(store.config[0]);
  const b = remote.deferLoadConfig(store.config[1]);
  requests[0].resolve({ok: true, data: [{value: 'A1'}]});
  requests[1].resolve({ok: true, data: [{value: 'B1'}]});
  await Promise.all([a, b]);
  expect(store.config.map((item: any) => item.children[0].value)).toEqual([
    'A1',
    'B1'
  ]);
  expect(store.config.every((item: any) => item.loading === false)).toBe(true);
  destroy(store);
});

it('preserves a pending node request while toggling a loaded sibling', async () => {
  const {remote, store, requests} = setup();
  const pending = remote.deferLoadConfig(store.config[0]);
  const rendered = remote.render();
  const navigation: any = new rendered.type(rendered.props);
  navigation.toggleLink(store.config[1]);
  requests[0].resolve({ok: true, data: [{value: 'A1'}]});
  await pending;
  expect(store.config[0].children?.[0].value).toBe('A1');
  expect(store.config[0].loading).toBe(false);
  destroy(store);
});

it('suppresses Nav navigation after its loaded action is superseded', async () => {
  const {props, remote, store, requests, jumpTo} = setup();
  const action = deferred();
  props.dispatchEvent.mockReturnValue(action.promise);
  const pending = remote.loadConfig();
  requests[0].resolve({
    ok: true,
    data: {links: [{label: 'Old'}], value: '/old'}
  });
  await Promise.resolve();
  await Promise.resolve();
  remote.setConfig([{label: 'Current', active: true}]);
  action.resolve();
  await pending;
  expect(jumpTo).not.toHaveBeenCalled();
  destroy(store);
});

it('uses the current Nav selection after an awaited loaded action', async () => {
  const {props, remote, store, requests, jumpTo} = setup();
  const action = deferred();
  props.dispatchEvent.mockImplementation((name: string) =>
    name === 'loaded' ? action.promise : undefined
  );
  const pending = remote.loadConfig();
  requests[0].resolve({
    ok: true,
    data: {links: [{label: 'Chosen', to: '/chosen'}], value: '/default'}
  });
  await Promise.resolve();
  await Promise.resolve();
  const rendered = remote.render();
  const navigation: any = new rendered.type(rendered.props);
  await navigation.handleSelect(store.config[0], 1);
  expect(store.config[0].active).toBe(true);
  action.resolve();
  await pending;
  expect(jumpTo).not.toHaveBeenCalled();
  destroy(store);
});
