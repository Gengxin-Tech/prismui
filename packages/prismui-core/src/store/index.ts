import {
  types,
  getEnv,
  hasEnv,
  detach,
  setLivelinessChecking,
  isAlive,
  addDisposer,
  destroy,
  Instance
} from 'mobx-state-tree';
import type {IAnyModelType} from 'mobx-state-tree';
import {iRendererStore, SIRendererStore} from './iRenderer';
import type {IIRendererStore} from './iRenderer';
import {ServiceStore} from './service';
import type {IServiceStore} from './service';
import {ComboStore} from './combo';
import type {IComboStore} from './combo';
import {FormStore} from './form';
import type {IFormStore} from './form';
import {CRUDStore} from './crud';
import type {ICRUDStore} from './crud';
import {TableStore} from './table';
import type {IColumn, IRow, ITableStore} from './table';
export type {ColumnSetting} from './table';
import {TableStore2} from './table2';
import type {IColumn2, IRow2, ITableStore2} from './table2';
import {ListStore} from './list';
import type {IListStore} from './list';
import {ModalStore} from './modal';
import type {IModalStore} from './modal';
import {TranslateFn} from '../locale';
import find from 'lodash/find';
import {StoreNode} from './node';
import type {IStoreNode} from './node';
import {FormItemStore} from './formItem';
import type {IFormItemStore} from './formItem';
import {addStore, getStoreById, getStores, removeStore} from './manager';
import {PaginationStore} from './pagination';
import type {IPaginationStore} from './pagination';
import {AppStore} from './app';
import type {IAppStore} from './app';
import {RootStore} from './root';

setLivelinessChecking(
  process.env.NODE_ENV === 'production' ? 'ignore' : 'error'
);

const allowedStoreList = [
  ServiceStore,
  FormStore,
  ComboStore,
  CRUDStore,
  TableStore,
  TableStore2,
  ListStore,
  ModalStore,
  FormItemStore,
  PaginationStore,
  AppStore
];

const emptyEnv = {};

function getStoreEnv(store: any) {
  return hasEnv(store) ? getEnv(store) : emptyEnv;
}

export const RendererStore = types
  .model('RendererStore', {
    storeType: 'RendererStore'
  })
  .views(self => ({
    get fetcher() {
      return getStoreEnv(self).fetcher;
    },

    get notify() {
      return getStoreEnv(self).notify;
    },

    get isCancel(): (value: any) => boolean {
      return getStoreEnv(self).isCancel;
    },

    get __(): TranslateFn {
      return getStoreEnv(self).translate;
    },
    getStoreById(id: string) {
      return getStoreById(id);
    },

    get stores() {
      return getStores();
    }
  }))
  .actions(self => {
    const ownedStores = new Set<IStoreNode>();
    return {
      addStore(store: {
        storeType: string;
        id: string;
        path: string;
        parentId?: string;
        [propName: string]: any;
      }): IStoreNode {
        const registered = getStoreById(store.id);
        if (registered) {
          return registered;
        }
        const env = getStoreEnv(self);

        const factory: IAnyModelType =
          store.storeType === RootStore.name
            ? RootStore
            : find(allowedStoreList, item => item.name === store.storeType)!;
        const created = factory.create(store as any, env);
        const instance = addStore(created);
        if (instance === created) {
          ownedStores.add(instance);
          addDisposer(instance, () => ownedStores.delete(instance));
        } else if (created !== store) {
          destroy(created);
        }
        return instance;
      },

      removeStore(store: IStoreNode) {
        // store.dispose();
        removeStore(store);
      },

      beforeDestroy() {
        // Renderer stores are independent MST roots, including abandoned renders.
        Array.from(ownedStores).forEach(store => {
          if (isAlive(store)) removeStore(store);
        });
      }
    };
  });

export type IRendererStore = Instance<typeof RendererStore>;
export {iRendererStore, IIRendererStore};
export const RegisterStore = function (store: any) {
  // 外部注册的 store 优先级更高
  // 方便外部扩充系统 Store
  allowedStoreList.unshift(store as any);
};
export const registerStore = RegisterStore;

export {
  ServiceStore,
  IServiceStore,
  FormStore,
  IFormStore,
  ComboStore,
  IComboStore,
  CRUDStore,
  ICRUDStore,
  TableStore,
  IColumn,
  IRow,
  ITableStore,
  TableStore2,
  ITableStore2,
  IColumn2,
  IRow2,
  ListStore,
  IListStore,
  ModalStore,
  IModalStore,
  FormItemStore,
  IFormItemStore,
  PaginationStore,
  IPaginationStore,
  AppStore,
  IAppStore,
  StoreNode,
  IStoreNode
};
