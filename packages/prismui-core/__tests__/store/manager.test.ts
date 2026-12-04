import {destroy, isAlive, addDisposer} from 'mobx-state-tree';
import {StoreNode, IStoreNode} from '../../src/store/node';
import {
  addStore,
  getStoreById,
  getStores,
  removeStore
} from '../../src/store/manager';

const nodes: IStoreNode[] = [];
function node(id: string, parentId = '', registered = true) {
  const instance = StoreNode.create({id, parentId, storeType: 'test'});
  nodes.push(instance);
  if (registered) addStore(instance);
  return instance;
}

afterEach(() => {
  nodes.reverse().forEach(instance => {
    if (isAlive(instance)) removeStore(instance);
  });
  nodes.length = 0;
});

it.each(['duplicate-parent', 'unregistered'])(
  'does not revisit a cleared %s entry during later registrations',
  scenario => {
    const id = `queue-${scenario}`;
    const parent = node(id, '', scenario !== 'unregistered');
    if (scenario === 'duplicate-parent') {
      const child = node(`${id}-child`, id);
      removeStore(parent);
      removeStore(parent);
      expect(isAlive(parent)).toBe(true);
      removeStore(child);
    } else removeStore(parent);
    expect(getStoreById(id)).toBeUndefined();
    const readRemovedEntry = jest.fn();
    Object.defineProperty(getStores(), id, {
      get: readRemovedEntry,
      configurable: true
    });
    try {
      node(`${id}-next`);
      expect(readRemovedEntry).not.toHaveBeenCalled();
    } finally {
      delete getStores()[id];
    }
  }
);

it('allows repeated disposal after destruction', () => {
  const instance = node('already-destroyed');
  const disposed = jest.fn();
  addDisposer(instance, disposed);
  removeStore(instance);

  expect(() => removeStore(instance)).not.toThrow();
  expect(disposed).toHaveBeenCalledTimes(1);
  expect(getStoreById('already-destroyed')).toBeUndefined();
});

it('clears disposed entries while retaining a parent with live children', () => {
  const parent = node('waiting-parent');
  const child = node('waiting-child', parent.id);
  removeStore(parent);
  const unrelated = node('unrelated');
  removeStore(unrelated);

  expect(getStoreById('waiting-parent')).toBe(parent);
  expect(isAlive(parent)).toBe(true);
  expect(Array.from(parent.childrenIds)).toEqual(['waiting-child']);
  removeStore(child);
  expect(getStoreById('waiting-parent')).toBeUndefined();
  expect(getStoreById('waiting-child')).toBeUndefined();
});

it('cleans a registered node destroyed outside the manager', () => {
  const instance = node('external-destruction');
  destroy(instance);
  removeStore(instance);
  expect(getStoreById('external-destruction')).toBeUndefined();
});

it.each(['parent-first', 'child-first'])(
  'finishes parent disposal after external child destruction with %s',
  order => {
    const parent = node('external-child-parent');
    const child = node('external-child', parent.id);
    if (order === 'parent-first') removeStore(parent);
    destroy(child);
    removeStore(child);
    if (order === 'child-first') removeStore(parent);
    expect(isAlive(parent)).toBe(false);
    expect(getStoreById('external-child-parent')).toBeUndefined();
    expect(getStoreById('external-child')).toBeUndefined();
  }
);
