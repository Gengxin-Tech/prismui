import {observe} from 'mobx';
import {addDisposer, destroy, isAlive, onPatch} from 'mobx-state-tree';
import {StoreNode, IStoreNode} from '../../src/store/node';
import {addStore, getStoreById, removeStore} from '../../src/store/manager';

const nodes: IStoreNode[] = [];
const registered: IStoreNode[] = [];

function createNode(id: string, childrenIds: string[] = []) {
  const node = StoreNode.create({id, storeType: 'test', childrenIds});
  nodes.push(node);
  return node;
}

function registerNode(id: string, parentId = '', path = '') {
  const node = StoreNode.create({id, parentId, path, storeType: 'test'});
  registered.push(node);
  addStore(node);
  return node;
}

afterEach(() => {
  registered.reverse().forEach(node => {
    if (isAlive(node)) removeStore(node);
  });
  registered.length = 0;
  nodes.splice(0).forEach(node => {
    if (isAlive(node)) destroy(node);
  });
});

it.each([0, 1, 2])('removes child %i while preserving sibling order', index => {
  const ids = ['first', 'middle', 'last'];
  const parent = createNode('parent', ids);
  const children = parent.childrenIds;
  const patches = jest.fn();
  const stop = onPatch(parent, patches);

  parent.removeChildId(ids[index]);

  expect(parent.childrenIds).toBe(children);
  expect(Array.from(children)).toEqual(
    ids.filter((_, position) => position !== index)
  );
  expect(patches.mock.calls.map(([patch]) => patch)).toEqual([
    {op: 'remove', path: `/childrenIds/${index}`}
  ]);
  stop();
});

it('removes every occurrence of a duplicated child id', () => {
  const parent = createNode('duplicates', [
    'same',
    'left',
    'same',
    'middle',
    'right',
    'same'
  ]);

  parent.removeChildId('same');
  parent.removeChildId('same');

  expect(Array.from(parent.childrenIds)).toEqual(['left', 'middle', 'right']);
});

it.each([{ids: []}, {ids: ['first', 'second']}])(
  'keeps missing removals silent for $ids',
  ({ids}) => {
    const parent = createNode('missing', ids);
    const changed = jest.fn();
    const stop = observe(parent.childrenIds, changed);

    parent.removeChildId('missing-child');

    expect(Array.from(parent.childrenIds)).toEqual(ids);
    expect(changed).not.toHaveBeenCalled();
    expect(isAlive(parent)).toBe(true);
    stop();
  }
);

it('finishes deferred disposal when a missing child is removed from an empty parent', () => {
  const parent = StoreNode.create({
    id: 'disposed',
    storeType: 'test',
    disposed: true
  });

  parent.removeChildId('missing-child');

  expect(isAlive(parent)).toBe(false);
});

it.each(['parent-first', 'children-first'])(
  'disposes the parent after its last child with %s removal',
  order => {
    const ancestor = registerNode('ancestor');
    const parent = registerNode('nested-parent', ancestor.id);
    const first = registerNode('first-child', parent.id);
    const last = registerNode('last-child', parent.id);
    const ids = [ancestor.id, parent.id, first.id, last.id];
    const parentDestroyed = jest.fn();
    addDisposer(parent, parentDestroyed);

    if (order === 'parent-first') removeStore(parent);
    removeStore(first);

    expect(isAlive(first)).toBe(false);
    expect(isAlive(parent)).toBe(true);
    expect(Array.from(parent.childrenIds)).toEqual([last.id]);
    expect(last.parentStore).toBe(parent);

    removeStore(last);
    if (order === 'children-first') removeStore(parent);

    expect(isAlive(parent)).toBe(false);
    expect(parentDestroyed).toHaveBeenCalledTimes(1);
    expect(Array.from(ancestor.childrenIds)).toEqual([]);
    expect(ids.slice(1).map(getStoreById)).toEqual([
      undefined,
      undefined,
      undefined
    ]);
    expect(isAlive(ancestor)).toBe(true);
  }
);

it.each(['dialog', 'drawer'])('preserves immediate %s disposal', path => {
  const parent = registerNode('modal-parent');
  const modal = registerNode('modal', parent.id, path);
  registerNode('modal-child', modal.id);

  expect(Array.from(parent.childrenIds)).toEqual([]);
  removeStore(modal);

  expect(isAlive(modal)).toBe(false);
  expect(isAlive(parent)).toBe(true);
  expect(getStoreById('modal')).toBeUndefined();
});

it('removes only the disposed entries during a batch', () => {
  const ids = Array.from({length: 256}, (_, index) => `child-${index}`);
  const parent = createNode('batch', ids);
  let removed = 0;
  let added = 0;
  const stop = observe(parent.childrenIds, change => {
    if (change.type === 'splice') {
      removed += change.removedCount;
      added += change.addedCount;
    }
  });

  ids.forEach(id => parent.removeChildId(id));

  expect(Array.from(parent.childrenIds)).toEqual([]);
  expect({removed, added}).toEqual({removed: ids.length, added: 0});
  stop();
});

it('cleans registered children and their deferred parent during a batch', () => {
  const parent = registerNode('batch-parent');
  const children = Array.from({length: 128}, (_, index) =>
    registerNode(`registered-child-${index}`, parent.id)
  );
  const ids = [parent.id, ...children.map(child => child.id)];
  let removed = 0;
  let added = 0;
  const stop = observe(parent.childrenIds, change => {
    if (change.type === 'splice') {
      removed += change.removedCount;
      added += change.addedCount;
    }
  });

  removeStore(parent);
  children.forEach(removeStore);

  expect(isAlive(parent)).toBe(false);
  expect(children.every(child => !isAlive(child))).toBe(true);
  expect(ids.map(getStoreById)).toEqual(ids.map(() => undefined));
  expect({removed, added}).toEqual({removed: children.length, added: 0});
  stop();
});
