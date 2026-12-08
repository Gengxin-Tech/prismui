import {destroy, getSnapshot} from 'mobx-state-tree';
import {EditorManager} from '../src/manager';
import {MainStore} from '../src/store/editor';
import {reaction} from 'mobx';
import {BasePlugin} from '../src/plugin';
import type {PluginInterface} from '../src/plugin';
import {jest as timerJest} from '@jest/globals';

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeAll(() => {
  if (!global.ResizeObserver) {
    global.ResizeObserver = ResizeObserverMock as any;
  }
});

test('subeditor retains live host stores and callbacks outside snapshots', () => {
  const store = MainStore.create({theme: 'cxd'}, {});
  store.setSchema({type: 'page', body: []});
  store.root.addChild({
    id: store.schema.$$id,
    type: 'page',
    label: 'Page',
    path: 'page'
  });
  store.setActiveId(store.schema.$$id);
  const onChange = jest.fn();
  store.openSubEditor({title: 'child', value: {type: 'form'}, onChange});
  expect(store.subEditorContext).toBeDefined();
  expect(store.subEditorContext?.hostNode).toBe(
    store.getNodeById(store.activeId)
  );
  expect(store.subEditorContext?.onChange).toBe(onChange);
  expect(getSnapshot(store)).not.toHaveProperty('subEditorContext');
  store.closeSubEditor();
  expect(store.subEditorContext).toBeUndefined();
  destroy(store);
});

test('disposed editor manager ignores late renderer initialization', async () => {
  const store = MainStore.create(
    {
      theme: 'cxd'
    },
    {}
  );
  const manager = new EditorManager({theme: 'cxd'} as any, store);

  manager.dispose();
  destroy(store);

  await expect(manager.hackRenderers([])).resolves.toBeUndefined();
});

test.each([
  ['openScaffoldForm', 'closeScaffoldForm', 'scaffoldForm'],
  ['openModalForm', 'closeModalForm', 'modalForm'],
  ['openPopOverForm', 'closePopOverForm', 'popOverForm']
])('%s retains transient callbacks outside snapshots', (open, close, field) => {
  const store = MainStore.create({theme: 'cxd'}, {});
  const callback = jest.fn();
  const changed = jest.fn();
  const stop = reaction(() => (store as any)[field], changed);
  try {
    (store as any)[open]({
      body: [],
      value: {},
      callback,
      target: () => document.body
    });
    expect((store as any)[field].callback).toBe(callback);
    expect(getSnapshot(store)).not.toHaveProperty(field);
    (store as any)[close]();
    expect((store as any)[field]).toBeUndefined();
    expect(changed).toHaveBeenCalledTimes(2);
  } finally {
    stop();
    destroy(store);
  }
});

test('node popover editing retains its active node without freezing it', () => {
  const store = MainStore.create({theme: 'cxd'}, {});
  const manager = new EditorManager({theme: 'cxd'} as any, store);
  store.setSchema({type: 'page', body: []});
  const node = store.root.addChild({
    id: store.schema.$$id,
    type: 'page',
    label: 'Page',
    path: 'page'
  });
  node.setInfo({
    plugin: {popOverBody: [{type: 'input-text', name: 'tpl'}]}
  } as any);
  try {
    manager.openNodePopOverForm(node);
    expect(store.popOverForm?.node).toBe(node);
    expect(getSnapshot(store)).not.toHaveProperty('popOverForm');
    store.closePopOverForm();
  } finally {
    manager.dispose();
    destroy(store);
  }
});

describe('deferred editor initialization', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  test('disposing an editor cancels its pending panel initialization', async () => {
    const store = MainStore.create({theme: 'cxd'}, {});
    store.setSchema({type: 'page', body: []});
    const manager = new EditorManager({theme: 'cxd'}, store);
    manager.buildRenderersAndPanels();

    manager.dispose();
    destroy(store);

    expect(jest.getTimerCount()).toBe(0);
    await timerJest.runOnlyPendingTimersAsync();
    manager.buildRenderersAndPanels();
    expect(jest.getTimerCount()).toBe(0);
  });

  test('a live editor still initializes its renderers after the delay', async () => {
    const store = MainStore.create({theme: 'cxd'}, {});
    store.setSchema({type: 'page', body: []});
    store.root.addChild({
      id: store.schema.$$id,
      type: 'page',
      label: 'Page',
      path: 'page'
    });
    const buildSubRenderers = jest.fn().mockResolvedValue([{name: 'child'}]);
    class LifecyclePlugin extends BasePlugin {
      buildSubRenderers = buildSubRenderers;
    }
    const manager = new EditorManager(
      {theme: 'cxd', disableBultinPlugin: true, plugins: [LifecyclePlugin]},
      store
    );
    try {
      manager.buildRenderersAndPanels();
      await timerJest.advanceTimersByTimeAsync(200);

      expect(store.subRenderers).toEqual([
        expect.objectContaining({name: 'child'})
      ]);
    } finally {
      manager.dispose();
      destroy(store);
    }
  });

  test('renderer collection that finishes after disposal cannot write to the destroyed store', async () => {
    const store = MainStore.create({theme: 'cxd'}, {});
    store.setSchema({type: 'page', body: []});
    store.root.addChild({
      id: store.schema.$$id,
      type: 'page',
      label: 'Page',
      path: 'page'
    });
    let finishCollection!: () => void;
    const collected = new Promise<void>(resolve => {
      finishCollection = resolve;
    });
    class LifecyclePlugin implements PluginInterface {
      constructor(readonly manager: EditorManager) {}

      async buildSubRenderers() {
        await collected;
        return [];
      }
    }
    const manager = new EditorManager(
      {theme: 'cxd', disableBultinPlugin: true, plugins: [LifecyclePlugin]},
      store
    );
    const pending = manager.buildRenderers();

    manager.dispose();
    destroy(store);
    finishCollection();

    await expect(pending).resolves.toBeUndefined();
  });

  test('panel initialization already awaiting a plugin stops when the editor is disposed', async () => {
    const store = MainStore.create({theme: 'cxd'}, {});
    store.setSchema({type: 'page', body: []});
    store.root.addChild({
      id: store.schema.$$id,
      type: 'page',
      label: 'Page',
      path: 'page'
    });
    let finishCollection!: () => void;
    const collected = new Promise<void>(resolve => {
      finishCollection = resolve;
    });
    const buildPanels = jest.fn();
    class LifecyclePlugin implements PluginInterface {
      constructor(readonly manager: EditorManager) {}

      async buildSubRenderers() {
        await collected;
        return [];
      }
      buildEditorPanel = buildPanels;
    }
    const manager = new EditorManager(
      {theme: 'cxd', disableBultinPlugin: true, plugins: [LifecyclePlugin]},
      store
    );
    manager.buildRenderersAndPanels();
    jest.advanceTimersByTime(200);

    manager.dispose();
    destroy(store);
    finishCollection();
    await timerJest.advanceTimersByTimeAsync(0);

    expect(buildPanels).not.toHaveBeenCalled();
  });

  test('disposing during renderer collection stops the remaining plugins', async () => {
    const store = MainStore.create({theme: 'cxd'}, {});
    store.setSchema({type: 'page', body: []});
    store.root.addChild({
      id: store.schema.$$id,
      type: 'page',
      label: 'Page',
      path: 'page'
    });
    let finishCollection!: () => void;
    const collected = new Promise<void>(resolve => {
      finishCollection = resolve;
    });
    class PendingPlugin implements PluginInterface {
      constructor(readonly manager: EditorManager) {}

      async buildSubRenderers() {
        await collected;
        return [];
      }
    }
    const buildNext = jest.fn().mockResolvedValue([]);
    class NextPlugin extends BasePlugin {
      buildSubRenderers = buildNext;
    }
    const manager = new EditorManager(
      {
        theme: 'cxd',
        disableBultinPlugin: true,
        plugins: [PendingPlugin, NextPlugin]
      },
      store
    );
    const pending = manager.buildRenderers();
    manager.dispose();
    destroy(store);
    finishCollection();

    await expect(pending).resolves.toBeUndefined();
    expect(buildNext).not.toHaveBeenCalled();
  });
});
