import {ServiceStore} from './service';
import {types, SnapshotIn, Instance, flow} from 'mobx-state-tree';
import {createObject} from '../utils/helper';
import {createRequestTracker} from './request';

export const ModalStore = ServiceStore.named('ModalStore')
  .props({
    form: types.frozen(),
    entered: false,
    dragging: false,
    resizeCoord: 0,
    schema: types.frozen(),
    schemaLoading: false,
    isFullscreen: false
  })
  .views(self => {
    return {
      get formData() {
        return createObject(self.data, self.form);
      },
      get inDragging() {
        return self.dragging;
      }
    };
  })
  .actions(self => {
    const schemas = createRequestTracker(self, () => {
      self.schemaLoading = false;
    });

    function cancelSchema() {
      schemas.invalidate('schema');
      self.schemaLoading = false;
    }

    const loadSchema = flow(function* (schema: PromiseLike<any>) {
      const request = schemas.start('schema');
      self.schema = undefined;
      self.schemaLoading = true;
      self.clearMessage();
      try {
        const value = yield Promise.resolve(schema);
        if (schemas.isCurrent(request)) {
          self.schema = value;
        }
      } catch (error) {
        if (schemas.isCurrent(request)) {
          self.updateMessage(
            error instanceof Error ? error.message : String(error),
            true
          );
        }
      } finally {
        if (schemas.finish(request)) {
          self.schemaLoading = false;
        }
      }
    });

    return {
      cancelSchema,
      setEntered(value: boolean) {
        if (!value) {
          cancelSchema();
        }
        self.entered = value;
      },
      setDragging(value: boolean) {
        self.dragging = value;
      },
      setFormData(obj: any) {
        self.form = obj;
      },
      reset() {
        cancelSchema();
        self.form = {};
        self.reInitData({}, true);
      },

      setResizeCoord(value: number) {
        self.resizeCoord = value;
      },

      setSchema(schema: any) {
        if (schema && typeof schema.then === 'function') {
          return loadSchema(schema);
        }

        cancelSchema();
        self.clearMessage();
        self.schema = schema;
        return undefined;
      },
      setFullScreen(isFullscreen: boolean = false) {
        self.isFullscreen = isFullscreen;
      }
    };
  });

export type IModalStore = Instance<typeof ModalStore>;
export type SModalStore = SnapshotIn<typeof ModalStore>;
