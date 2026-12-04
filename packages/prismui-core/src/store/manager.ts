import {addDisposer, getIdentifier, isAlive} from 'mobx-state-tree';
import {IIRendererStore} from './iRenderer';
import {IStoreNode} from './node';

const stores: {
  [propName: string]: IStoreNode;
} = {};

export function addStore(store: IStoreNode) {
  if (stores[store.id]) {
    return stores[store.id];
  }

  stores[store.id] = store;
  const id = store.id;
  const parentId = store.parentId;

  // drawer dialog 不加进去，否则有些容器就不会自我销毁 store 了。
  if (store.parentId && !/(?:dialog|drawer)$/.test(store.path)) {
    const parent = stores[store.parentId] as IIRendererStore;
    parent.addChildId(store.id);
  }

  addDisposer(store, () => {
    const parent = stores[parentId] as IIRendererStore | undefined;
    if (parent && isAlive(parent) && parent.childrenIds.includes(id)) {
      parent.onChildStoreDispose(store);
    }
    if (stores[id] === store) delete stores[id];
    toDelete.delete(id);
  });

  cleanUp();
  return store;
}

const toDelete = new Set<string>();

export function removeStore(store: IStoreNode) {
  const id = getIdentifier(store)!;
  toDelete.add(id);
  if (isAlive(store)) {
    store.dispose(cleanUp);
  } else {
    cleanUp();
  }
}

function cleanUp() {
  for (const id of toDelete) {
    const store = stores[id];

    if (!store || !isAlive(store)) {
      delete stores[id];
      toDelete.delete(id);
    }
  }
}

export function getStoreById(id: string) {
  return stores[id];
}

export function getStores() {
  return stores;
}
