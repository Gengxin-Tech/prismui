import React from 'react';
import {act, render, waitFor} from '@testing-library/react';
import {destroy} from 'mobx-state-tree';
import Service from '../../src/renderers/Service';
import {ServiceStore, Schema} from 'prismui-core';
import {render as renderSchema, clearStoresCache} from '../../src';

function deferred() {
  let resolve!: (value?: any) => void;
  const promise = new Promise<any>(done => {
    resolve = done;
  });
  return {promise, resolve};
}

function setup(provider: any, extra: any = {}) {
  const env: any = {
    fetcher: async () => ({ok: true, data: {type: 'tpl'}}),
    translate: (key: string) => key,
    notify: jest.fn(),
    isCancel: () => false
  };
  const store = ServiceStore.create(
    {id: 'provider', storeType: 'ServiceStore'},
    env
  );
  const instance = new Service({
    store,
    env,
    messages: {},
    data: {},
    dispatchEvent: jest.fn(),
    dataProvider: provider,
    ...extra
  } as any);
  instance.mounted = true;
  return {instance, store};
}

afterEach(() => clearStoresCache());

it('keeps only the latest message completion from one WebSocket connection', async () => {
  const gates = [deferred(), deferred()];
  let index = 0,
    receive!: (data: any) => Promise<void>;
  const parent = jest.fn();
  const {instance, store} = setup(
    {onWsFetched: () => gates[index++].promise},
    {formStore: {}, onBulkChange: parent}
  );
  instance.props.env.wsFetcher = (_: any, callback: any) => {
    receive = callback;
    return {close() {}};
  };
  instance.socket = instance.fetchWSData('/ws', {});
  const old = receive({source: 'old'}),
    current = receive({source: 'current'});
  gates[1].resolve();
  await current;
  gates[0].resolve();
  await old;
  expect(parent.mock.calls.map(call => call[0].source)).toEqual(['current']);
  expect(store.data.source).toBe('current');
  instance.componentWillUnmount();
  destroy(store);
});

it.each(['api', 'schemaApi'])(
  'cancels a removed %s and ignores its response',
  async prop => {
    const gate = deferred(),
      canceled = jest.fn();
    const {instance, store} = setup({}, {[prop]: '/old'});
    instance.props.env.fetcher = (_: any, __: any, options: any) => {
      options.cancelExecutor(canceled);
      return gate.promise;
    };
    const pending = instance.reload();
    const previous = instance.props;
    (instance as any).props = {...previous, [prop]: undefined};
    instance.componentDidUpdate(previous);
    expect(canceled).toHaveBeenCalledTimes(1);
    gate.resolve({ok: true, data: {type: 'tpl', source: 'old'}});
    await pending;
    expect(store.data.source).toBeUndefined();
    expect(store.schema?.source).toBeUndefined();
    expect(instance.props.dispatchEvent).not.toHaveBeenCalled();
    instance.componentWillUnmount();
    destroy(store);
  }
);

it('closes a removed WebSocket and ignores its later messages', async () => {
  let receive!: (data: any) => Promise<void>;
  const close = jest.fn();
  const {instance, store} = setup({}, {ws: '/old'});
  instance.props.env.wsFetcher = (_: any, callback: any) => {
    receive = callback;
    return {close};
  };
  instance.socket = instance.fetchWSData('/old', {});
  const previous = instance.props;
  (instance as any).props = {...previous, ws: undefined};
  instance.componentDidUpdate(previous);
  expect(close).toHaveBeenCalledTimes(1);
  await receive({source: 'old'});
  expect(store.data.source).toBeUndefined();
  instance.componentWillUnmount();
  expect(close).toHaveBeenCalledTimes(1);
  destroy(store);
});

it('suppresses stale remote-options completion events', async () => {
  const requests: Array<ReturnType<typeof deferred>> = [];
  const completed = jest.fn();
  const schema = (source: string): Schema => ({
    type: 'form',
    body: [
      {
        type: 'select',
        name: 'choice',
        source,
        onEvent: {
          loadOptionsFinished: {
            actions: [{actionType: 'custom', args: {script: completed}}]
          }
        }
      }
    ]
  });
  const env: any = {
    session: 'options-stale',
    fetcher: () => {
      const gate = deferred();
      requests.push(gate);
      return gate.promise;
    }
  };
  let view!: ReturnType<typeof render>;
  await act(async () => {
    view = render(renderSchema(schema('/old'), {}, env));
  });
  await waitFor(() => expect(requests).toHaveLength(1));
  await act(async () => {
    view.rerender(renderSchema(schema('/current'), {}, env));
  });
  await act(async () => {
    requests[1].resolve({ok: true, data: {options: [{value: 'current'}]}});
  });
  expect(completed).toHaveBeenCalledTimes(1);
  await act(async () => {
    requests[0].resolve({ok: true, data: {options: [{value: 'old'}]}});
  });
  expect(completed).toHaveBeenCalledTimes(1);
  view.unmount();
});

it('suppresses stale form initApi events through the public schema entry', async () => {
  const requests: Array<ReturnType<typeof deferred>> = [];
  const completed = jest.fn();
  const schema = (initApi: string): Schema => ({
    type: 'form',
    initApi,
    body: [],
    onEvent: {
      inited: {actions: [{actionType: 'custom', args: {script: completed}}]}
    }
  });
  const env: any = {
    session: 'form-stale-init',
    fetcher: () => {
      const gate = deferred();
      requests.push(gate);
      return gate.promise;
    }
  };
  let view!: ReturnType<typeof render>;
  await act(async () => {
    view = render(renderSchema(schema('/old'), {}, env));
  });
  await act(async () => {
    view.rerender(renderSchema(schema('/current'), {}, env));
  });
  await act(async () => {
    requests[1].resolve({ok: true, data: {request: 'current'}});
  });
  expect(completed).toHaveBeenCalledTimes(1);
  await act(async () => {
    requests[0].resolve({ok: true, data: {request: 'old'}});
  });
  expect(completed).toHaveBeenCalledTimes(1);
  view.unmount();
});

it('accepts a current schema response with empty data', async () => {
  const fetched = jest.fn();
  const {instance, store} = setup(
    {onSchemaApiFetched: fetched},
    {schemaApi: '/empty'}
  );
  instance.props.env.fetcher = async () => ({ok: true, data: undefined} as any);
  await instance.reload();
  expect(fetched).toHaveBeenCalledTimes(1);
  expect(instance.props.dispatchEvent).toHaveBeenCalledWith(
    'fetchSchemaInited',
    expect.anything()
  );
  instance.componentWillUnmount();
  destroy(store);
});

it('stops completion effects after an awaited provider unmounts the renderer', async () => {
  const gate = deferred();
  const {instance, store} = setup(
    {onApiFetched: () => gate.promise},
    {api: '/data'}
  );
  const pending = instance.reload();
  await Promise.resolve();
  await Promise.resolve();
  instance.componentWillUnmount();
  gate.resolve();
  await pending;
  expect(instance.props.dispatchEvent).not.toHaveBeenCalled();
  destroy(store);
});

it('does not install a provider superseded during synchronous cleanup', async () => {
  const calls: any[] = [];
  const {instance, store} = setup({
    inited: () => {
      calls.push('provider');
    }
  });
  instance.dataProviderUnsubscribe = {
    inited: () => {
      void instance.runDataProvider('inited');
    }
  };
  await instance.runDataProvider('inited');
  expect(calls).toEqual(['provider']);
  instance.componentWillUnmount();
  destroy(store);
});

it('releases a provider cleanup returned after unmount exactly once', async () => {
  const gate = deferred(),
    cleanup = jest.fn();
  const {instance, store} = setup({inited: () => gate.promise});
  const pending = instance.runDataProvider('inited');
  instance.componentWillUnmount();
  gate.resolve(cleanup);
  await pending;
  instance.runDataProviderUnsubscribe();
  expect(cleanup).toHaveBeenCalledTimes(1);
  expect(instance.dataProviderUnsubscribe?.inited).toBeUndefined();
  destroy(store);
});

it('releases superseded async providers without replacing the current cleanup', async () => {
  const gates = [deferred(), deferred()],
    cleanup = [jest.fn(), jest.fn()];
  let index = 0;
  const {instance, store} = setup({inited: () => gates[index++].promise});
  const old = instance.runDataProvider('inited'),
    current = instance.runDataProvider('inited');
  gates[1].resolve(cleanup[1]);
  await current;
  gates[0].resolve(cleanup[0]);
  await old;
  expect(cleanup[0]).toHaveBeenCalledTimes(1);
  expect(cleanup[1]).not.toHaveBeenCalled();
  instance.componentWillUnmount();
  expect(cleanup[1]).toHaveBeenCalledTimes(1);
  destroy(store);
});

it('invalidates setData retained by an obsolete provider', async () => {
  const setters: any[] = [];
  const {instance, store} = setup({
    inited: (_: any, setData: any) => {
      setters.push(setData);
    }
  });
  await instance.runDataProvider('inited');
  await instance.runDataProvider('inited');
  setters[1]({source: 'current'});
  setters[0]({source: 'old'});
  expect(store.data.source).toBe('current');
  instance.componentWillUnmount();
  destroy(store);
});

it('retains the socket cleanup and ignores callbacks from replaced connections', async () => {
  const callbacks: any[] = [];
  const closed = jest.fn();
  const {instance, store} = setup({});
  instance.props.env.wsFetcher = (_: any, receive: any) => {
    callbacks.push(receive);
    return {close: closed};
  };
  instance.socket = instance.fetchWSData('/old', {});
  instance.socket = instance.fetchWSData('/current', {});
  await callbacks[1]({source: 'current'});
  await callbacks[0]({source: 'old'});
  expect(store.data.source).toBe('current');
  instance.componentWillUnmount();
  expect(closed).toHaveBeenCalledTimes(1);
  await callbacks[1]({source: 'after-unmount'});
  expect(store.data.source).toBe('current');
  destroy(store);
});

it.each(['api', 'schemaApi'])(
  'dispatches the corresponding provider on %s reload',
  async prop => {
    const data = jest.fn(),
      schema = jest.fn();
    const {instance, store} = setup(
      {onApiFetched: data, onSchemaApiFetched: schema},
      {[prop]: '/load'}
    );
    await instance.reload();
    expect(data).toHaveBeenCalledTimes(prop === 'api' ? 1 : 0);
    expect(schema).toHaveBeenCalledTimes(prop === 'schemaApi' ? 1 : 0);
    instance.componentWillUnmount();
    destroy(store);
  }
);

it.each(['api', 'schemaApi'])(
  'suppresses stale %s completion through the public schema entry',
  async prop => {
    const requests: Array<ReturnType<typeof deferred>> = [];
    const provider = jest.fn(),
      completed = jest.fn();
    const event = prop === 'api' ? 'fetchInited' : 'fetchSchemaInited';
    const schema = (api: string): Schema => ({
      type: 'service',
      [prop]: api,
      body: [],
      dataProvider: {
        [prop === 'api' ? 'onApiFetched' : 'onSchemaApiFetched']: provider
      },
      onEvent: {
        [event]: {actions: [{actionType: 'custom', args: {script: completed}}]}
      }
    });
    const env: any = {
      session: `lifecycle-${prop}`,
      fetcher: () => {
        const gate = deferred();
        requests.push(gate);
        return gate.promise;
      }
    };
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(renderSchema(schema('/old'), {}, env));
    });
    await act(async () => {
      view.rerender(renderSchema(schema('/current'), {}, env));
    });
    await act(async () => {
      requests[1].resolve({ok: true, data: {type: 'tpl', request: 'current'}});
    });
    expect(provider).toHaveBeenCalledTimes(1);
    expect(completed).toHaveBeenCalledTimes(1);
    await act(async () => {
      requests[0].resolve({ok: true, data: {type: 'tpl', request: 'old'}});
    });
    expect(provider).toHaveBeenCalledTimes(1);
    expect(completed).toHaveBeenCalledTimes(1);
    view.unmount();
  }
);

it.each(['service', 'form'])(
  'suppresses %s initialization after schema unmount',
  async type => {
    const gate = deferred(),
      provider = jest.fn(),
      onInit = jest.fn();
    const schema = {
      type,
      body: [],
      [type === 'service' ? 'schemaApi' : 'initApi']: '/late',
      onInit,
      dataProvider: {onSchemaApiFetched: provider}
    };
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(
        renderSchema(
          schema,
          {},
          {session: `unmount-${type}`, fetcher: () => gate.promise}
        )
      );
    });
    view.unmount();
    await act(async () => {
      gate.resolve({ok: true, data: {type: 'tpl'}});
    });
    expect(provider).not.toHaveBeenCalled();
    expect(onInit).not.toHaveBeenCalled();
  }
);
