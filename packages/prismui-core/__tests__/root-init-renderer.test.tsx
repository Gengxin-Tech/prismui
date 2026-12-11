import React, {createRef} from 'react';
import {act, cleanup, render, waitFor} from '@testing-library/react';
import {destroy, isAlive} from 'mobx-state-tree';
import {RootRenderer} from '../src/RootRenderer';
import {RendererStore, IRendererStore} from '../src/store';
import {registerRenderer, unRegisterRenderer} from '../src/factory';
import {getTheme} from '../src/theme';
import './helper';

const owners: IRendererStore[] = [];
const rendererType = 'root-init-disposal-test';

function setup() {
  let resolve!: (value: {default: React.ComponentType}) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<{default: React.ComponentType}>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  const load = jest.fn(() => promise);
  registerRenderer({
    type: rendererType,
    name: rendererType,
    getComponent: load
  });
  const owner = RendererStore.create({});
  owners.push(owner);
  const ref = createRef<RootRenderer>();
  const view = render(
    <RootRenderer
      ref={ref}
      schema={{type: rendererType} as any}
      rootStore={owner}
      statusStore={{} as any}
      env={{theme: getTheme('cxd')} as any}
      theme="cxd"
      render={(region, _, props) =>
        region === 'error' ? (
          <div role="alert">{props.body}</div>
        ) : !region ? (
          <div>initialized content</div>
        ) : null
      }
    />
  );
  return {
    owner,
    store: ref.current!.store,
    load,
    resolve,
    reject,
    promise,
    view
  };
}

afterEach(() => {
  cleanup();
  owners.splice(0).forEach(owner => {
    if (isAlive(owner)) destroy(owner);
  });
  unRegisterRenderer(rendererType);
});

test('RootRenderer displays content after the real async loader succeeds', async () => {
  const {store, load, resolve, view} = setup();
  expect(load).toHaveBeenCalledTimes(1);
  expect(store.ready).toBe(false);
  expect(view.queryByText('initialized content')).not.toBeInTheDocument();
  await act(async () => resolve({default: () => null}));
  await waitFor(() =>
    expect(view.getByText('initialized content')).toBeInTheDocument()
  );
  expect(store.ready).toBe(true);
});

test('RootRenderer presents a genuine async loading error while mounted', async () => {
  const {store, reject, view} = setup();
  const error = new Error('controlled renderer loading failure');
  await act(async () => reject(error));
  await waitFor(() =>
    expect(view.getByRole('alert')).toHaveTextContent(error.message)
  );
  expect(store.runtimeError).toBe(error.message);
  expect(store.runtimeErrorStack).toBe(error.stack);
});

test.each(['resolve', 'reject'])(
  'RootRenderer releases the root before its pending loader can %s',
  async outcome => {
    const {store, owner, resolve, reject, view} = setup();
    expect(store.ready).toBe(false);
    view.unmount();
    destroy(owner);
    expect(isAlive(store)).toBe(false);
    await act(async () => {
      if (outcome === 'resolve') resolve({default: () => null});
      else reject(new Error('loader settled after the renderer was removed'));
    });
    expect(view.container.childNodes).toHaveLength(0);
  }
);
