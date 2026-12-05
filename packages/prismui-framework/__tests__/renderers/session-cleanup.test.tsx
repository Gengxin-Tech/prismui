import React from 'react';
import {act, cleanup, render} from '@testing-library/react';
import {destroy, isAlive} from 'mobx-state-tree';
import {clearStoresCache, render as renderSchema} from '../../src';
import {getStores, removeStore} from '../../../prismui-core/src/store/manager';
import {stores} from '../../../prismui-core/src/factory';
import {RendererStore, ServiceStore} from 'prismui-core';

let previousIds: Set<string>;

beforeEach(() => {
  previousIds = new Set(Object.keys(getStores()));
  jest.useFakeTimers();
});

afterEach(() => {
  cleanup();
  clearStoresCache();
  act(() => jest.runOnlyPendingTimers());
  Object.entries(getStores()).forEach(([id, store]) => {
    if (!previousIds.has(id) && isAlive(store)) removeStore(store);
  });
  jest.useRealTimers();
});

function addedStores() {
  return Object.entries(getStores())
    .filter(([id]) => !previousIds.has(id))
    .map(([id, store]) => ({id, store}));
}

it.each(['service', 'form'])(
  'releases %s stores after unmount immediately clears the session',
  type => {
    const session = `unmount-clear-${type}`;
    const view = render(
      renderSchema(
        {
          type,
          body: type === 'form' ? [{type: 'input-text', name: 'title'}] : []
        },
        {},
        {session}
      )
    );
    const owned = addedStores();
    expect(owned.length).toBeGreaterThanOrEqual(2);

    view.unmount();
    clearStoresCache(session);
    expect(owned.filter(({store}) => isAlive(store)).map(({id}) => id)).toEqual(
      []
    );
    act(() => jest.runOnlyPendingTimers());

    expect(owned.filter(({store}) => isAlive(store)).map(({id}) => id)).toEqual(
      []
    );
    expect(owned.filter(({id}) => getStores()[id]).map(({id}) => id)).toEqual(
      []
    );
  }
);

it('retains mounted StrictMode stores and releases them after session cleanup', () => {
  const session = 'strict-unmount-clear';
  const view = render(
    <React.StrictMode>
      {renderSchema({type: 'service', body: []}, {}, {session})}
    </React.StrictMode>
  );
  const owned = addedStores();
  act(() => jest.runOnlyPendingTimers());
  expect(owned.every(({store}) => isAlive(store))).toBe(true);

  view.unmount();
  clearStoresCache(session);
  act(() => jest.runOnlyPendingTimers());
  expect(owned.filter(({store}) => isAlive(store)).map(({id}) => id)).toEqual(
    []
  );
});

it('keeps another session and a replacement of the cleared session alive', () => {
  const first = render(
    renderSchema({type: 'service', body: []}, {}, {session: 'cleared-session'})
  );
  const firstOwned = addedStores();
  const other = render(
    renderSchema({type: 'form', body: []}, {}, {session: 'other-session'})
  );
  first.unmount();
  clearStoresCache('cleared-session');
  const replacement = render(
    renderSchema({type: 'service', body: []}, {}, {session: 'cleared-session'})
  );
  const firstIds = new Set(firstOwned.map(({id}) => id));
  const retained = addedStores().filter(({id}) => !firstIds.has(id));

  act(() => jest.runOnlyPendingTimers());
  expect(firstOwned.every(({store}) => !isAlive(store))).toBe(true);
  expect(retained.every(({store}) => isAlive(store))).toBe(true);
  expect(isAlive(stores['other-session'])).toBe(true);
  expect(isAlive(stores['cleared-session'])).toBe(true);
  other.unmount();
  replacement.unmount();
});

it('does not claim an existing registry entry owned by another root', () => {
  const owner = RendererStore.create({});
  const borrower = RendererStore.create({});
  const descriptor = {
    id: 'shared-registry-entry',
    path: 'service',
    storeType: 'ServiceStore'
  };
  const original = owner.addStore(descriptor);
  try {
    expect(borrower.addStore(descriptor)).toBe(original);
    expect(borrower.addStore(original)).toBe(original);
    destroy(borrower);
    expect(isAlive(original)).toBe(true);
  } finally {
    if (isAlive(borrower)) destroy(borrower);
    destroy(owner);
  }
  expect(isAlive(original)).toBe(false);
});

it('preserves a caller-provided model when its id is already registered', () => {
  const owner = RendererStore.create({});
  const borrower = RendererStore.create({});
  const descriptor = {
    id: 'provided-registry-entry',
    path: 'service',
    storeType: 'ServiceStore'
  };
  const original = owner.addStore(descriptor);
  const provided = ServiceStore.create(descriptor);
  try {
    expect(borrower.addStore(provided)).toBe(original);
    expect(isAlive(provided)).toBe(true);
    destroy(borrower);
    expect(isAlive(original)).toBe(true);
    expect(isAlive(provided)).toBe(true);
  } finally {
    if (isAlive(borrower)) destroy(borrower);
    destroy(owner);
    destroy(provided);
  }
});

it('cancels pending work when a session is destroyed and ignores its completion', async () => {
  let resolve!: (value: any) => void;
  const pending = new Promise(done => {
    resolve = done;
  });
  const canceled = jest.fn();
  const completed = jest.fn();
  const session = 'clear-pending-session';
  const view = render(
    renderSchema(
      {
        type: 'service',
        api: '/pending',
        body: [],
        dataProvider: {onApiFetched: completed}
      },
      {},
      {
        session,
        fetcher: ({config}) => {
          config.cancelExecutor(canceled);
          return pending as any;
        }
      }
    )
  );
  await act(async () => {});
  const owned = addedStores();
  view.unmount();
  clearStoresCache(session);
  expect(canceled).toHaveBeenCalledTimes(1);
  await act(async () => resolve({ok: true, data: {value: 'obsolete'}}));
  act(() => jest.runOnlyPendingTimers());
  expect(completed).not.toHaveBeenCalled();
  expect(owned.every(({store}) => !isAlive(store))).toBe(true);
});

it.each([null, undefined])(
  'renders an empty schema %s and accepts a later schema',
  empty => {
    const pageMetaEffect = jest.fn();
    const options = {session: 'nullable-schema', pageMetaEffect};
    const view = render(renderSchema(empty as any, {}, options));
    expect(view.container.textContent).toBe('');
    expect(pageMetaEffect).toHaveBeenCalledWith({});
    view.rerender(renderSchema({type: 'service', body: []}, {}, options));
    view.unmount();
  }
);
