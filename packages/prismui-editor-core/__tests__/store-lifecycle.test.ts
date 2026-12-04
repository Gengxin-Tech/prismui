import {destroy, getSnapshot} from 'mobx-state-tree';
import {EditorManager} from '../src/manager';
import {MainStore} from '../src/store/editor';
import {reaction} from 'mobx';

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
