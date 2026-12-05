import {types, flow, getEnv, isAlive, Instance} from 'mobx-state-tree';
import {iRendererStore} from './iRenderer';
import {Api, ApiObject, Payload, fetchOptions} from '../types';
import {extendObject, isEmpty, isObject} from '../utils/helper';
import {ServerError} from '../utils/errors';
import {normalizeApiResponseData} from '../utils/api';
import {concatData} from '../utils/concatData';
import {projectSchema, SchemaProjectionOptions} from '../envOverwrite';
import cloneDeep from 'lodash/cloneDeep';
import {filter} from '../utils';
import {createRequestTracker} from './request';

export const ServiceStore = iRendererStore
  .named('ServiceStore')
  .props({
    msg: '',
    error: false,
    fetching: false,
    saving: false,
    busying: false,
    checking: false,
    initializing: false,
    schema: types.optional(types.frozen(), null),
    schemaKey: ''
  })
  .volatile(() => ({schemaRaw: null as any}))
  .views(self => ({
    get loading() {
      return self.fetching || self.saving || self.busying || self.initializing;
    }
  }))
  .actions(self => {
    const requests = createRequestTracker(self, () => {
      self.fetching = self.saving = self.checking = self.initializing = false;
    });

    function markFetching(fetching = true) {
      self.fetching = fetching;
    }

    function markSaving(saving = true) {
      self.saving = saving;
    }

    function markBusying(busying = true) {
      self.busying = busying;
    }

    function reInitData(
      data: object | undefined,
      replace: boolean = false,
      concatFields?: string | string[]
    ) {
      if (concatFields) {
        data = concatData(data, self.data, concatFields);
      }
      const newData = extendObject(self.data, data, !replace);
      self.data = self.pristine = newData;
    }

    function updateMessage(msg?: string, error: boolean = false) {
      self.msg = (msg && filter(msg, self.data)) || '';
      self.error = error;
    }

    function clearMessage() {
      updateMessage('');
    }

    const fetchInitData: (
      api: Api,
      data?: object,
      options?: fetchOptions
    ) => Promise<any> = flow(function* getInitData(
      api: Api,
      data: object,
      options?: fetchOptions
    ) {
      if (!isAlive(self) || self.disposed) return;
      const request = requests.start('data');
      if (!requests.isCurrent(request)) return;
      try {
        markFetching(!options?.silent);
        const json: Payload = yield getEnv(self).fetcher(
          api,
          data,
          requests.options(request, options)
        );
        if (!requests.isCurrent(request)) return;

        if (!json.ok) {
          updateMessage(
            (api as ApiObject)?.messages?.failed ??
              json.msg ??
              (options && options.errorMessage),
            true
          );
          !(api as ApiObject).silent &&
            getEnv(self).notify(
              'error',
              self.msg,
              json.msgTimeout !== undefined
                ? {
                    closeButton: true,
                    timeout: json.msgTimeout
                  }
                : undefined
            );
        } else {
          self.updatedAt = Date.now();
          let replace = !!(api as ApiObject).replaceData;
          let data = {
            ...(replace ? {} : self.data),
            ...normalizeApiResponseData(json.data)
          };
          reInitData(data, replace, (api as ApiObject).concatDataFields);
          self.hasRemoteData = true;
          if (options && options.onSuccess) {
            const ret = options.onSuccess(json, data);

            if (ret && ret.then) {
              yield ret;
              if (!requests.isCurrent(request)) return;
            }
          }

          if (!requests.isCurrent(request)) return;

          updateMessage(
            (api as ApiObject)?.messages?.success ??
              json.msg ??
              (options && options.successMessage) ??
              json.defaultMsg
          );

          // 配置了获取成功提示后提示，默认是空不会提示。
          options &&
            options.successMessage &&
            getEnv(self).notify('success', self.msg);
        }

        return json;
      } catch (e) {
        if (!requests.isCurrent(request)) return;
        const env = getEnv(self);

        if (env.isCancel(e)) {
          return;
        }

        console.error(e);
        let message = e.message || e;
        if (e && e.message === 'Network Error') {
          message = self.__('networkError');
        }
        !(api as ApiObject).silent && env.notify('error', message);
        return;
      } finally {
        if (requests.finish(request)) markFetching(false);
      }
    });

    const setHasRemoteData = () => {
      self.hasRemoteData = true;
    };

    const fetchData: (
      api: Api,
      data?: object,
      options?: fetchOptions
    ) => Promise<any> = flow(function* getInitData(
      api: Api,
      data: object,
      options?: fetchOptions
    ) {
      if (!isAlive(self) || self.disposed) return;
      const request = requests.start('data');
      if (!requests.isCurrent(request)) return;
      try {
        markFetching(!options?.silent);
        const json: Payload = yield getEnv(self).fetcher(
          api,
          data,
          requests.options(request, options)
        );
        if (!requests.isCurrent(request)) return;

        if (!isEmpty(json.data) || json.ok) {
          self.updatedAt = Date.now();

          json.data &&
            self.updateData(
              normalizeApiResponseData(json.data),
              undefined,
              !!(api as ApiObject).replaceData,
              (api as ApiObject).concatDataFields,
              {
                type: 'api'
              }
            );

          self.hasRemoteData = true;
        }

        if (!json.ok) {
          updateMessage(
            (api as ApiObject)?.messages?.failed ??
              json.msg ??
              (options && options.errorMessage),
            true
          );
          !(api as ApiObject).silent &&
            getEnv(self).notify(
              'error',
              self.msg,
              json.msgTimeout !== undefined
                ? {
                    closeButton: true,
                    timeout: json.msgTimeout
                  }
                : undefined
            );
        } else {
          if (options && options.onSuccess) {
            const ret = options.onSuccess(json, json.data);

            if (ret && ret.then) {
              yield ret;
              if (!requests.isCurrent(request)) return;
            }
          }

          if (!requests.isCurrent(request)) return;

          updateMessage(
            (api as ApiObject)?.messages?.success ??
              json.msg ??
              (options && options.successMessage)
          );

          // 配置了获取成功提示后提示，默认是空不会提示。
          options &&
            options.successMessage &&
            getEnv(self).notify('success', self.msg);
        }

        return json;
      } catch (e) {
        if (!requests.isCurrent(request)) return;
        const env = getEnv(self);

        if (env.isCancel(e)) {
          return;
        }

        console.error(e);
        let message = e.message || e;
        if (e && e.message === 'Network Error') {
          message = self.__('networkError');
        }
        !(api as ApiObject).silent && env.notify('error', message);
        return;
      } finally {
        if (requests.finish(request)) markFetching(false);
      }
    });

    const saveRemote: (
      api: Api,
      data?: object,
      options?: fetchOptions
    ) => Promise<any> = flow(function* saveRemote(
      api: Api,
      data: object,
      options: fetchOptions = {}
    ) {
      if (!isAlive(self) || self.disposed || self.saving) return;
      const request = requests.start('save');
      if (!requests.isCurrent(request)) return;
      try {
        options = {
          method: 'post', // 默认走 post
          ...options
        };

        markSaving(true);

        const json: Payload = yield getEnv(self).fetcher(
          api,
          data,
          requests.options(request, options)
        );
        if (!requests.isCurrent(request)) return;

        if (!isEmpty(json.data) || json.ok) {
          self.updatedAt = Date.now();

          json.data &&
            self.updateData(
              normalizeApiResponseData(json.data),
              undefined,
              !!(api as ApiObject).replaceData,
              (api as ApiObject).concatDataFields,
              {
                type: 'api'
              }
            );
        }

        if (!json.ok) {
          if (options && options.onFailed) {
            const ret = options.onFailed(json);

            if (ret && ret.then) {
              yield ret;
              if (!requests.isCurrent(request)) return;
            }
          }

          if (!requests.isCurrent(request)) return;

          updateMessage(
            (api as ApiObject)?.messages?.failed ??
              json.msg ??
              (options && options.errorMessage) ??
              self.__('saveFailed'),
            true
          );
          throw new ServerError(self.msg, json);
        } else {
          if (options && options.onSuccess) {
            const ret = options.onSuccess(json, json.data);

            if (ret && ret.then) {
              yield ret;
              if (!requests.isCurrent(request)) return;
            }
          }

          if (!requests.isCurrent(request)) return;

          updateMessage(
            (api as ApiObject)?.messages?.success ??
              json.msg ??
              (options && options.successMessage)
          );
          self.msg &&
            getEnv(self).notify(
              'success',
              self.msg,
              json.msgTimeout !== undefined
                ? {
                    closeButton: true,
                    timeout: json.msgTimeout
                  }
                : undefined
            );
        }

        return json.data;
      } catch (e) {
        if (!requests.isCurrent(request)) return;

        console.error(e);

        if (!(api as ApiObject).silent) {
          if (e.type === 'ServerError') {
            const result = (e as ServerError).response;
            getEnv(self).notify(
              'error',
              e.message,
              result.msgTimeout !== undefined
                ? {
                    closeButton: true,
                    timeout: result.msgTimeout
                  }
                : undefined
            );
          } else {
            getEnv(self).notify('error', e.message);
          }
        }

        throw e;
      } finally {
        if (requests.finish(request)) markSaving(false);
      }
    });

    let projectionInputs: any[] = [];
    let projectedSchema: any;

    function reprojectSchema() {
      if (!self.schemaRaw) return self.schema;
      const env = getEnv(self);
      const options: SchemaProjectionOptions = {
        locale: env.locale,
        device:
          typeof env.isMobile === 'function'
            ? env.isMobile()
              ? 'mobile'
              : 'pc'
            : undefined,
        replaceText: env.replaceText,
        replaceTextIgnoreKeys: env.replaceTextIgnoreKeys
      };
      const inputs = [
        self.schemaRaw,
        options.locale,
        options.device,
        options.replaceText,
        options.replaceTextIgnoreKeys
      ];
      if (inputs.every((value, index) => value === projectionInputs[index]))
        return projectedSchema;
      projectedSchema = projectSchema(self.schemaRaw, options);
      projectionInputs = inputs;
      self.schema = Array.isArray(projectedSchema)
        ? projectedSchema
        : Object.assign(
            projectedSchema?.type ? {} : {type: 'wrapper', wrap: false},
            normalizeApiResponseData(projectedSchema)
          );
      return projectedSchema;
    }

    const fetchSchema: (
      api: Api,
      data?: object,
      options?: fetchOptions
    ) => Promise<any> = flow(function* fetchSchema(
      api: Api,
      data: object,
      options: fetchOptions = {}
    ) {
      if (!isAlive(self) || self.disposed) return;
      const request = requests.start('schema');
      if (!requests.isCurrent(request)) return;
      try {
        options = {
          method: 'post', // 默认走 post
          ...options
        };

        self.initializing = true;

        if (typeof api === 'string') {
          api += (~api.indexOf('?') ? '&' : '?') + '_replace=1';
        } else {
          api = {
            ...(api as any),
            url:
              (api as ApiObject).url +
              (~(api as ApiObject).url.indexOf('?') ? '&' : '?') +
              '_replace=1'
          };
        }

        const json: Payload = yield getEnv(self).fetcher(
          api,
          data,
          requests.options(request, options)
        );
        if (!requests.isCurrent(request)) return;

        if (!json.ok) {
          updateMessage(
            (api as ApiObject)?.messages?.failed ??
              json.msg ??
              (options && options.errorMessage) ??
              self.__('fetchFailed'),
            true
          );
          !(api as ApiObject)?.silent &&
            getEnv(self).notify(
              'error',
              self.msg,
              json.msgTimeout !== undefined
                ? {
                    closeButton: true,
                    timeout: json.msgTimeout
                  }
                : undefined
            );
        } else {
          if (json.data) {
            self.schemaRaw = cloneDeep(json.data);
            const schema = reprojectSchema();
            self.schemaKey = '' + Date.now();
            isObject(schema.data) &&
              self.updateData(
                schema.data,
                undefined,
                !!(api as ApiObject).replaceData,
                (api as ApiObject).concatDataFields,
                {
                  type: 'api'
                }
              );
          }

          updateMessage(
            (api as ApiObject)?.messages?.success ??
              json.msg ??
              (options && options.successMessage)
          );

          // 配置了获取成功提示后提示，默认是空不会提示。
          options &&
            options.successMessage &&
            getEnv(self).notify('success', self.msg);
        }

        return json.ok && json.data ? reprojectSchema() : json.data;
      } catch (e) {
        if (!requests.isCurrent(request)) return;
        const env = getEnv(self);

        if (env.isCancel(e)) {
          return;
        }

        console.error(e);
        let message = e.message || e;
        if (e && e.message === 'Network Error') {
          message = self.__('networkError');
        }
        !(api as ApiObject)?.silent && env.notify('error', message);
      } finally {
        if (requests.finish(request)) self.initializing = false;
      }
    });

    const checkRemote: (
      api: Api,
      data?: object,
      options?: fetchOptions
    ) => Promise<any> = flow(function* checkRemote(
      api: Api,
      data: object,
      options?: fetchOptions
    ) {
      if (!isAlive(self) || self.disposed || self.checking) {
        return;
      }
      const request = requests.start('check');
      if (!requests.isCurrent(request)) return;
      try {
        self.checking = true;
        const json: Payload = yield getEnv(self).fetcher(
          api,
          data,
          requests.options(request, options)
        );
        if (!requests.isCurrent(request)) return;
        json.ok &&
          self.updateData(
            json.data,
            undefined,
            !!(api as ApiObject).replaceData,
            (api as ApiObject).concatDataFields
          );

        if (!json.ok) {
          throw new Error(json.msg);
        }

        return json.data;
      } finally {
        if (requests.finish(request)) self.checking = false;
      }
    });

    return {
      markFetching,
      markSaving,
      markBusying,
      fetchInitData,
      fetchData,
      reInitData,
      updateMessage,
      clearMessage,
      setHasRemoteData,
      saveRemote,
      fetchSchema,
      reprojectSchema,
      checkRemote,
      cancelFetch(channel: 'data' | 'schema') {
        if (channel === 'data') self.fetching = false;
        else self.initializing = false;
        requests.invalidate(channel);
      }
    };
  });

export type IServiceStore = Instance<typeof ServiceStore>;
