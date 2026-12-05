import {
  types,
  getEnv,
  flow,
  isAlive,
  Instance,
  addDisposer
} from 'mobx-state-tree';
import {reaction} from 'mobx';
import debounce from 'lodash/debounce';
import throttle from 'lodash/throttle';
import toPairs from 'lodash/toPairs';
import pick from 'lodash/pick';
import {ServiceStore} from './service';
import type {IFormItemStore} from './formItem';
import {
  Api,
  ApiObject,
  DataChangeReason,
  fetchOptions,
  Payload,
  FormErrors,
  FormErrorMessage
} from '../types';
import {ServerError} from '../utils/errors';
import {
  getVariable,
  setVariable,
  deleteVariable,
  cloneObject,
  createObject,
  difference,
  isEmpty,
  mapObject,
  keyToPath,
  isObject,
  hasOwnPropertyInPath,
  ValidateError,
  extendObject
} from '../utils/helper';
import isEqual from 'lodash/isEqual';
import flatten from 'lodash/flatten';
import find from 'lodash/find';
import {filter} from '../utils/tpl';
import {isPureVariable} from '../utils/tpl-builtin';
import {normalizeApiResponseData} from '../utils/api';
import {createRequestTracker} from './request';

export interface ExternalErrorSource {
  errors: Record<string, Array<{msg: string; rule?: string}>>;
  values: Record<string, unknown>;
}

export const FormStore = ServiceStore.named('FormStore')
  .props({
    inited: false,
    validated: false,
    submited: false,
    submiting: false,
    savedData: types.frozen(),
    // items: types.optional(types.array(types.late(() => FormItemStore)), []),
    canAccessSuperData: true,
    persistData: types.optional(types.union(types.string, types.boolean), ''),
    restError: types.optional(types.array(types.string), []) // 没有映射到表达项上的 errors
  })
  .volatile(() => ({
    resetVersion: 0,
    externalErrorSources: {} as Record<string, ExternalErrorSource>
  }))
  .views(self => {
    function getItems() {
      const formItems: Array<IFormItemStore> = [];

      // 查找孩子节点中是 formItem 的表单项
      const pool = self.children.concat();
      while (pool.length) {
        const current = pool.shift()!;

        if (current.storeType === 'FormItemStore' && !current.isControlled) {
          formItems.push(current);
        } else if (
          !['ComboStore', 'TableStore', 'FormStore'].includes(current.storeType)
        ) {
          pool.push(...current.children);
        }
      }

      return formItems;
    }

    return {
      get items() {
        return getItems();
      }
    };
  })
  .views(self => {
    return {
      get loading() {
        return self.saving || self.fetching;
      },

      /** 获取InputGroup的子元素 */
      get inputGroupItems() {
        const formItems: Record<string, IFormItemStore[]> = {};
        const children: Array<any> = self.items.concat();

        while (children.length) {
          const current = children.shift();

          if (current.inputGroupControl && current.inputGroupControl?.name) {
            const controlName = current.inputGroupControl?.name as string;

            if (formItems.hasOwnProperty(controlName)) {
              formItems[controlName].push(current);
            } else {
              formItems[controlName] = [current];
            }
          }
        }

        return formItems;
      },

      get errors() {
        let errors: {
          [propName: string]: Array<string>;
        } = Object.create(null);

        self.items.forEach(item => {
          if (!item.valid) {
            errors[item.name] = Array.isArray(errors[item.name])
              ? errors[item.name].concat(item.errors)
              : item.errors.concat();
          }
        });

        for (const source of Object.values(self.externalErrorSources)) {
          for (const [name, messages] of Object.entries(source.errors)) {
            if (
              !self.items.some(
                item => item.name === name || item.itemId === name
              )
            ) {
              errors[name] = (errors[name] || []).concat(
                messages.map(message => message.msg)
              );
            }
          }
        }

        return errors;
      },

      getValueByName(
        name: string,
        canAccessSuperData = self.canAccessSuperData
      ) {
        return getVariable(self.data, name, canAccessSuperData);
      },

      getPristineValueByName(name: string) {
        return getVariable(self.pristine, name);
      },

      getItemById(id: string) {
        return self.items.find(item => item.itemId === id);
      },

      getItemByName(name: string) {
        return self.items.find(item => item.name === name);
      },

      getItemsByName(name: string) {
        return self.items.filter(item => item.name === name);
      },

      get valid() {
        return (
          self.items.every(item => item.valid) &&
          (!self.restError || !self.restError.length) &&
          !Object.keys(self.externalErrorSources).length
        );
      },

      get validating() {
        return self.items.some(item => item.validating);
      },

      get isPristine() {
        return isEqual(self.pristine, self.data);
      },

      get modified() {
        if (self.savedData) {
          return self.savedData !== self.data;
        }

        return !this.isPristine;
      },

      get persistKey() {
        return `${location.pathname}/${self.path}/${
          typeof self.persistData === 'string'
            ? filter(self.persistData, self.data)
            : self.persistData
        }`;
      }
    };
  })
  .actions(self => {
    let externalPristine = self.pristine;
    let externalFields = new Set<IFormItemStore>();
    const externalTag = `external:${JSON.stringify(self.id)}:`;

    function getErrorItems(key: string): IFormItemStore[] {
      const item = self.getItemById(key);
      if (item) {
        return [item];
      }
      const named = self.getItemsByName(key);
      return named.length ? named : getItemsByPath(key) || [];
    }

    function getErrorInput(key: string) {
      const item = self.getItemById(key);
      const name = item?.name || key;
      const paths = keyToPath(name);
      const arrays = paths.flatMap((part, index) =>
        /^\d+$/.test(String(part))
          ? [getVariable(self.data, paths.slice(0, index).join('.'))]
          : []
      );
      return {value: getVariable(self.data, name), arrays};
    }

    function syncExternalErrors() {
      const byItem = new Map<
        IFormItemStore,
        Array<{msg: string; rule?: string; tag: string}>
      >();
      for (const [source, record] of Object.entries(
        self.externalErrorSources
      )) {
        for (const [key, messages] of Object.entries(record.errors)) {
          for (const item of getErrorItems(key)) {
            byItem.set(
              item,
              (byItem.get(item) || []).concat(
                messages.map(message => ({
                  ...message,
                  tag: `${externalTag}${source}`
                }))
              )
            );
          }
        }
      }
      const fields = new Set([...externalFields, ...byItem.keys()]);
      fields.forEach(item => {
        if (isAlive(item) && !item.disposed) {
          item.syncExternalErrors(externalTag, byItem.get(item) || []);
        }
      });
      externalFields = new Set(byItem.keys());
    }

    function setExternalErrors(errors: FormErrors, source = 'external') {
      const fields = Object.fromEntries(
        Object.entries(errors)
          .map(([key, value]) => [
            key,
            (Array.isArray(value) ? value : [value]).map(message =>
              typeof message === 'string' ? {msg: message} : {...message}
            )
          ])
          .filter(([, messages]) => messages.length)
      );
      const next = Object.assign(
        Object.create(null),
        self.externalErrorSources
      );
      if (Object.keys(fields).length) {
        next[source] = {
          errors: fields,
          values: Object.fromEntries(
            Object.keys(fields).map(key => [key, getErrorInput(key)])
          )
        };
      } else {
        delete next[source];
      }
      externalPristine = self.pristine;
      self.externalErrorSources = next;
      syncExternalErrors();
    }

    function clearExternalErrors(source?: string) {
      const next = Object.assign(
        Object.create(null),
        self.externalErrorSources
      );
      source === undefined
        ? Object.keys(next).forEach(key => delete next[key])
        : delete next[source];
      self.externalErrorSources = next;
      syncExternalErrors();
    }

    function reconcileExternalErrors() {
      if (!Object.keys(self.externalErrorSources).length) {
        externalPristine = self.pristine;
        return;
      }
      if (!isEqual(externalPristine, self.pristine)) {
        externalPristine = self.pristine;
        clearExternalErrors();
        return;
      }
      const next: Record<string, ExternalErrorSource> = Object.create(null);
      for (const [source, record] of Object.entries(
        self.externalErrorSources
      )) {
        const errors = Object.fromEntries(
          Object.entries(record.errors).filter(([key]) =>
            isEqual(record.values[key], getErrorInput(key))
          )
        );
        if (Object.keys(errors).length) {
          next[source] = {...record, errors};
        }
      }
      self.externalErrorSources = next;
      syncExternalErrors();
    }
    const requests = createRequestTracker(self, () => {
      self.submiting = false;
    });
    function setValues(
      values: object,
      tag?: object,
      replace?: boolean,
      concatFields?: string | string[],
      changeReason?: DataChangeReason
    ) {
      self.updateData(values, tag, replace, concatFields, changeReason);

      // 如果数据域中有数据变化，就都reset一下，去掉之前残留的验证消息
      self.items.forEach(item => {
        if (item.extraName) {
          const value = [
            getVariable(values, item.name, false),
            getVariable(values, item.extraName, false)
          ];
          if (
            value.some(item => item !== undefined) &&
            !isEqual(value, item.tmpValue)
          ) {
            const origin = item.splitExtraValue(item.tmpValue);
            item.changeTmpValue(
              value.map((item, idx) => item ?? origin[idx]),
              'dataChanged'
            );
            item.changeEmitedValue(undefined);
          }
        } else {
          const value = getVariable(values, item.name, false);
          if (
            (value !== undefined ||
              Object.prototype.hasOwnProperty.call(values, item.name) ||
              hasOwnPropertyInPath(values, item.name)) &&
            value !== item.tmpValue
          ) {
            item.changeTmpValue(value, 'dataChanged');
            item.changeEmitedValue(undefined);
          }
        }
        item.reset();
        self.inited && item.validateOnChange && item.validate(self.data);
      });

      // 同步 options
      syncOptions();
    }

    function setValueByName(
      name: string,
      value: any,
      isPristine: boolean = false,
      force: boolean = false,
      changeReason?: DataChangeReason
    ) {
      // 没有变化就不跑了。
      const origin = getVariable(self.data, name, false);

      const prev = self.data;
      const data = cloneObject(self.data);

      if (value !== origin) {
        if (prev.hasOwnProperty('__prev')) {
          // 基于之前的 __prev 改
          const prevData = cloneObject(prev.__prev);
          setVariable(prevData, name, origin);
          Object.defineProperty(data, '__prev', {
            value: prevData,
            enumerable: false,
            configurable: false,
            writable: false
          });
        } else {
          Object.defineProperty(data, '__prev', {
            value: {...prev},
            enumerable: false,
            configurable: false,
            writable: false
          });
        }
      } else if (!force) {
        return;
      }

      setVariable(data, name, value);

      if (isPristine) {
        const pristine = cloneObject(self.pristine);
        setVariable(pristine, name, value);
        self.pristine = pristine;
      }

      if (!data.__pristine) {
        Object.defineProperty(data, '__pristine', {
          value: self.pristine,
          enumerable: false,
          configurable: false,
          writable: false
        });
      }

      changeReason &&
        Object.isExtensible(data) &&
        !data.__changeReason &&
        Object.defineProperty(data, '__changeReason', {
          value: changeReason,
          enumerable: false,
          configurable: false,
          writable: false
        });

      self.data = data;

      // 同步 options
      syncOptions();
    }

    function deleteValueByName(name: string, changeReason?: DataChangeReason) {
      const prev = self.data;
      const data = cloneObject(self.data);

      if (prev.hasOwnProperty('__prev')) {
        // 基于之前的 __prev 改
        const prevData = cloneObject(prev.__prev);
        setVariable(prevData, name, getVariable(prev, name));
        Object.defineProperty(data, '__prev', {
          value: prevData,
          enumerable: false,
          configurable: false,
          writable: false
        });
      } else {
        Object.defineProperty(data, '__prev', {
          value: {...prev},
          enumerable: false,
          configurable: false,
          writable: false
        });
      }

      deleteVariable(data, name);

      changeReason &&
        Object.isExtensible(data) &&
        !data.__changeReason &&
        Object.defineProperty(data, '__changeReason', {
          value: changeReason,
          enumerable: false,
          configurable: false,
          writable: false
        });
      self.data = data;
    }

    function trimValues() {
      let data = mapObject(self.data, (item: any) =>
        typeof item === 'string' ? item.trim() : item
      );
      self.updateData(data);
    }

    const syncOptions = debounce(
      () => self.items.forEach(item => item.syncOptions(undefined, self.data)),
      250,
      {
        trailing: true,
        leading: false
      }
    );

    function setRestError(errors: string[]) {
      self.restError.replace(errors);
    }

    function addRestError(msg: string, name?: string | Array<string>) {
      const names = name
        ? Array.isArray(name)
          ? name.concat()
          : [name]
        : null;

      if (Array.isArray(names)) {
        const errors: any = {};
        names.forEach(name => (errors[name] = msg));
        const previous = self.restError.slice();
        setFormItemErrors(errors, 'rules');
        setRestError(previous.concat(self.restError));
      } else {
        self.restError.push(msg);
      }
    }

    function clearRestError() {
      setRestError([]);
    }

    const saveRemote: (
      api: Api,
      data?: object,
      options?: fetchOptions
    ) => Promise<any> = flow(function* saveRemote(
      api: Api,
      data: object,
      options: fetchOptions = {}
    ) {
      if (!isAlive(self) || self.disposed) return;
      const request = requests.start('save');
      if (!requests.isCurrent(request)) return;
      clearRestError();

      try {
        options = {
          method: 'post', // 默认走 post
          ...options
        };

        if (options && options.beforeSend) {
          let ret = options.beforeSend(data);

          if (ret && ret.then) {
            ret = yield ret;
            if (!requests.isCurrent(request)) return;
          }

          if (!requests.isCurrent(request)) return;
          if (ret === false) {
            return;
          }
        }

        self.markSaving(true);
        const json: Payload = yield getEnv(self).fetcher(
          api,
          data,
          requests.options(request, options)
        );
        if (!requests.isCurrent(request)) return;

        // 失败也同样修改数据，如果有数据的话。
        if (!isEmpty(json.data) || json.ok) {
          self.updatedAt = Date.now();

          setValues(
            normalizeApiResponseData(json.data),
            json.ok
              ? {
                  __saved: Date.now()
                }
              : undefined,
            !!(api as ApiObject).replaceData,
            (api as ApiObject).concatDataFields,
            {
              type: 'api'
            }
          );
        }

        if (!json.ok) {
          if (json.status === 422 && json.errors) {
            setFormItemErrors(json.errors);

            self.updateMessage(
              (api as ApiObject)?.messages?.failed ??
                json.msg ??
                self.__(options && options.errorMessage) ??
                self.__('Form.validateFailed'),
              true
            );
          } else {
            self.updateMessage(
              (api as ApiObject)?.messages?.failed ??
                json.msg ??
                self.__(options && options.errorMessage),
              true
            );
          }

          throw new ServerError(self.msg, json);
        } else {
          updateSavedData();
          let ret = options?.onSuccess?.(json, json.data);
          if (ret?.then) {
            ret = yield ret;
            if (!requests.isCurrent(request)) return;
          }
          if (!requests.isCurrent(request)) return;
          if (ret?.cbResult?.then) {
            yield ret.cbResult;
            if (!requests.isCurrent(request)) return;
          }
          if (!requests.isCurrent(request)) return;
          self.markSaving(false);
          self.updateMessage(
            (api as ApiObject)?.messages?.success ??
              json.msg ??
              (options.successMessage === 'saveSuccess'
                ? json.defaultMsg
                : self.__(options && options.successMessage)) ??
              json.defaultMsg
          );
          if (!ret?.dispatcher?.prevented) {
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
        }
      } catch (e) {
        if (!requests.isCurrent(request)) return;
        self.markSaving(false);
        let ret =
          options && options.onFailed && options.onFailed(e.response || {});
        if (ret?.then) {
          ret = yield ret;
          if (!requests.isCurrent(request)) return;
        }
        if (!requests.isCurrent(request)) return;
        if (!isAlive(self) || self.disposed) {
          return;
        }
        if (ret?.dispatcher?.prevented) {
          return;
        }
        if (!(api as ApiObject)?.silent) {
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
        if (requests.finish(request)) self.markSaving(false);
      }
    });

    function setFormItemErrors(
      errors: FormErrors | string | ReadonlyArray<string>,
      tag = 'remote'
    ) {
      if (typeof errors === 'string') {
        setRestError([errors]);
        return;
      }
      if (Array.isArray(errors)) {
        setRestError(errors.slice());
        return;
      }
      // Array.isArray does not exclude readonly arrays from the remaining type.
      const fieldErrors = errors as FormErrors;
      const unmatched: string[] = [];
      Object.keys(fieldErrors).forEach((key: string) => {
        const messages = fieldErrors[key];
        const item = self.getItemById(key);
        const items = self.getItemsByName(key);

        if (item) {
          item.setError(messages, tag);
        } else if (items.length) {
          // 通过 name 直接找到的
          items.forEach(item => item.setError(messages, tag));
        } else {
          // 尝试通过path寻找
          const items = getItemsByPath(key);

          if (Array.isArray(items) && items.length) {
            items.forEach(item => item.setError(messages, tag));
          } else {
            const values: ReadonlyArray<FormErrorMessage> = Array.isArray(
              messages
            )
              ? messages
              : [messages as FormErrorMessage];
            unmatched.push(
              ...values.map(message =>
                typeof message === 'string' ? message : message.msg
              )
            );
          }
        }
      });

      // 没有映射上的error信息加在msg后显示出来
      setRestError(unmatched);
    }

    const getItemsByPath = (key: string) => {
      const paths: Array<string> = keyToPath(key);
      const len = paths.length;

      return paths.reduce(
        (stores: any[], path, idx) => {
          if (Array.isArray(stores) && stores.every(s => s.getItemsByName)) {
            const items = flatten(
              stores.map(s => s.getItemsByName(path))
            ).filter(i => i);
            const subStores = items
              .map(item => item?.getSubStore?.())
              .filter(i => i);
            return subStores.length && idx < len - 1 ? subStores : items;
          }
          return null;
        },
        [self]
      );
    };

    // 5s 内不要重复弹同一个错误
    const toastValidateError = throttle(
      (msg, validateError?: ValidateError) => {
        const env = getEnv(self);
        env.notify('error', msg, {
          validateError
        });
      },
      5000,
      {
        trailing: false,
        leading: true
      }
    );

    const submit: (
      fn?: (values: object) => Promise<any>,
      hooks?: Array<() => Promise<any>>,
      failedMessage?: string,
      validateErrCb?: () => void,
      throwErrors?: boolean
    ) => Promise<any> = flow(function* submit(
      fn: any,
      hooks?: Array<() => Promise<any>>,
      failedMessage?: string,
      validateErrCb?: () => void,
      throwErrors?: boolean
    ) {
      if (!isAlive(self) || self.disposed) return;
      const request = requests.start('submit');
      if (!requests.isCurrent(request)) return;
      self.submited = true;
      self.submiting = true;
      const data = self.data;

      try {
        const valid = yield validate(
          hooks,
          true,
          true,
          failedMessage,
          validateErrCb
        );
        if (!requests.isCurrent(request)) return;
        if (!valid || data !== self.data) return false;

        if (fn) {
          const diff = difference(self.data, self.pristine);
          const result: any = yield fn(
            createObject(
              createObject(self.data.__super, {
                diff: diff,
                __diff: diff,
                pristine: self.pristine
              }),
              self.data
            )
          );
          if (!requests.isCurrent(request)) return;
          return result ?? self.data;
        }

        return self.data;
      } finally {
        if (requests.finish(request)) self.submiting = false;
      }
    });

    const validate: (
      hooks?: Array<() => Promise<any>>,
      forceValidate?: boolean,
      throwErrors?: boolean,
      failedMessage?: string,
      validateErrCb?: () => void
    ) => Promise<boolean> = flow(function* validate(
      hooks?: Array<(data: any) => Promise<any>>,
      forceValidate?: boolean,
      throwErrors?: boolean,
      failedMessage?: string,
      validateErrCb?: () => void
    ) {
      if (!isAlive(self) || self.disposed) return false;
      const request = requests.start('validate');
      if (!requests.isCurrent(request)) return false;
      try {
        self.validated = true;
        const data = self.data;
        const items = self.items.concat();
        let fieldsValid = true;
        for (let i = 0, len = items.length; i < len; i++) {
          let item = items[i] as IFormItemStore;
          if (!requests.isCurrent(request)) return false;
          if (!isAlive(item) || item.disposed) continue;

          // 先清除组合校验的错误
          item.clearError('rules');

          /* 日期类校验存在表单项联动的情况，需要在提交前重置校验状态，避免变量更新后联动校验结果未更新 */
          if (
            item.validated &&
            isObject(item.rules) &&
            toPairs(item.rules)
              .filter(([key, value]) => /^is(Date)?Time/.test(key))
              .some(([key, value]) =>
                Array.isArray(value)
                  ? value.some(item => isPureVariable(item))
                  : isPureVariable(value)
              )
          ) {
            item.resetValidationStatus();
          }

          /**
           * 1. 验证过，或者是 unique 的表单项，或者强制验证，或者有远端校验api
           * 2. 如果Schema的默认值为表达式，则需要基于联动计算结果重新校验
           */
          if (
            !item.validated ||
            item.rules.equals ||
            item.rules.equalsField ||
            item.rules.notEquals ||
            item.rules.notEqualsField ||
            item.rules.notIn ||
            item.rules.notMatchRegexp ||
            item.unique ||
            forceValidate ||
            !!item.validateApi ||
            item.isValueSchemaExp
          ) {
            const valid = yield item.validate(data);
            fieldsValid = fieldsValid && valid;
            if (!requests.isCurrent(request)) return false;
            if (data !== self.data) return false;
          }
        }

        try {
          if (hooks && hooks.length) {
            for (let i = 0, len = hooks.length; i < len; i++) {
              const msg = yield hooks[i](self.data);
              if (!requests.isCurrent(request)) return false;
              if (data !== self.data) return false;

              if (typeof msg == 'string' && msg) {
                throw new Error(msg);
              } else if (msg === false) {
                // 不提示直接不通过校验
                throw new ValidateError(
                  failedMessage || self.__('Form.validateFailed'),
                  self.errors
                );
              }
            }
          }
        } catch (e) {
          if (!requests.isCurrent(request)) return false;
          if (throwErrors) {
            throw e;
          } else {
            toastValidateError(e.message);
          }

          return false;
        }

        if (!self.valid) {
          // 如果不是valid，而且有包含不是remote的报错的表单项时，不可提交
          if (
            self.items.some(item =>
              item.errorData.some(e => e.tag !== 'remote')
            ) ||
            self.restError.length ||
            Object.keys(self.externalErrorSources).length
          ) {
            let msg = failedMessage ?? self.__('Form.validateFailed');
            let dispatcher: any = validateErrCb && validateErrCb();
            if (dispatcher?.then) {
              dispatcher = yield dispatcher;
            }
            if (!requests.isCurrent(request)) return false;
            if (!dispatcher?.prevented) {
              const validateError = new ValidateError(
                failedMessage || self.__('Form.validateFailed'),
                self.errors,
                {
                  items: self.items,
                  msg: {
                    customMsg: failedMessage,
                    defaultMsg: self.__('Form.validateFailed')
                  }
                }
              );
              msg && toastValidateError(msg, validateError);
            }
          }

          if (throwErrors) {
            throw new ValidateError(
              failedMessage || self.__('Form.validateFailed'),
              self.errors
            );
          }
        }

        const currentItems = self.items;
        return (
          fieldsValid &&
          self.valid &&
          data === self.data &&
          currentItems.length === items.length &&
          currentItems.every(
            (item, index) => item === items[index] && item.validated
          )
        );
      } finally {
        requests.finish(request);
      }
    });

    const validateFields: (
      fields: Array<string | {name: string; rules: {[propName: string]: any}}>
    ) => Promise<boolean> = flow(function* validateFields(
      fields: Array<string | {name: string; rules: {[propName: string]: any}}>
    ) {
      if (!isAlive(self) || self.disposed) return false;
      const items = self.items.concat();
      const normalizedfields = fields.map(field =>
        typeof field === 'string' ? {name: field, rules: {}} : field
      );
      let result: Array<boolean> = [];

      for (let i = 0, len = items.length; i < len; i++) {
        let item = items[i] as IFormItemStore;
        if (!isAlive(self) || self.disposed) return false;
        if (!isAlive(item) || item.disposed) continue;
        const field = find(normalizedfields, field => field.name === item.name);

        if (field) {
          result.push(yield item.validate(self.data, undefined, field.rules));
        }
      }
      return result.every(item => item);
    });

    function clearErrors() {
      const items = self.items.concat();
      items.forEach(item => item.reset());
      clearRestError();
    }

    function setPristine(data: object) {
      self.pristine = data;
    }

    function reset(cb?: (data: any) => void, resetData: boolean = true) {
      if (resetData) {
        clearExternalErrors();
        // 父级的数据可能已经被修改，__super不应该被修改
        self.data = createObject(self.data.__super, self.pristine);
        self.resetVersion++;
      }

      // 值可能变了，重新验证一次。
      self.validated = false;
      self.submited = false;
      self.items.forEach(item => {
        if (resetData) {
          const value = getVariable(self.data, item.name);
          item.changeTmpValue(
            item.extraName
              ? [value, getVariable(self.data, item.extraName)]
              : value,
            'dataChanged'
          );
          item.changeEmitedValue(undefined);
        }
        item.reset();
      });
      clearRestError();
      cb && cb(self.data);
    }

    function clear(cb?: (data: any) => void) {
      clearExternalErrors();
      const toClear: any = {};
      self.items.forEach(item => {
        if (item.name && item.type !== 'hidden') {
          setVariable(toClear, item.name, item.getResetValue());
        }
        if (item.extraName && typeof item.extraName === 'string') {
          setVariable(toClear, item.extraName, item.getResetValue());
        }
      });
      setValues(toClear);
      self.resetVersion++;
      self.validated = false;
      self.submited = false;
      self.items.forEach(item => item.reset());
      clearRestError();
      cb && cb(self.data);
    }

    function setCanAccessSuperData(value: boolean = true) {
      self.canAccessSuperData = value;
    }

    function setInited(value: boolean) {
      self.inited = value;
    }

    function setPersistData(value = '') {
      self.persistData = value;
    }

    /**
     * 将表单数据存入本地
     * @param keys 指定只存储某些 key
     */
    const setLocalPersistData = (keys?: string[]) => {
      let data = self.data;
      if (keys && keys.length) {
        data = pick(data, keys);
      }
      localStorage.setItem(self.persistKey, JSON.stringify(data));
    };

    function getLocalPersistData() {
      let data = localStorage.getItem(self.persistKey);
      if (data) {
        self.updateData(JSON.parse(data));
      }
    }

    function clearLocalPersistData() {
      localStorage.removeItem(self.persistKey);
    }

    function updateSavedData() {
      self.savedData = self.data;
    }

    return {
      setExternalErrors,
      clearExternalErrors,
      reconcileExternalErrors,
      setInited,
      setValues,
      setValueByName,
      trimValues,
      submit,
      validate,
      validateFields,
      clearErrors,
      saveRemote,
      reset,
      syncOptions,
      setCanAccessSuperData,
      deleteValueByName,
      getLocalPersistData,
      setLocalPersistData,
      clearLocalPersistData,
      setPristine,
      setPersistData,
      clear,
      updateSavedData,
      setFormItemErrors,
      getItemsByPath,
      setRestError,
      addRestError,
      clearRestError,
      beforeDestroy() {
        syncOptions.cancel();
        toastValidateError.cancel();
      }
    };
  })
  .views(self => ({
    get unmatchedExternalErrors() {
      return Object.values(self.externalErrorSources).flatMap(source =>
        Object.entries(source.errors).flatMap(([key, messages]) => {
          const matched =
            self.getItemById(key) ||
            self.getItemsByName(key).length ||
            self.getItemsByPath(key)?.length;
          return matched ? [] : messages.map(message => message.msg);
        })
      );
    }
  }))
  .actions(self => ({
    afterCreate() {
      const dispose = reaction(
        () => [self.data, self.pristine, self.items],
        () => self.reconcileExternalErrors()
      );
      addDisposer(self, dispose);
      addDisposer(self, self.addDisposeListener(dispose));
    }
  }));

export type IFormStore = Instance<typeof FormStore>;
export {IFormItemStore};
