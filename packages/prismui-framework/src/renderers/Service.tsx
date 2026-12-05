import React from 'react';
import extend from 'lodash/extend';
import cloneDeep from 'lodash/cloneDeep';
import {Renderer, RendererProps, filterTarget} from 'prismui-core';
import {ServiceStore, IServiceStore} from 'prismui-core';
import {
  Api,
  RendererData,
  ActionObject,
  fetchOptions,
  trackRequest
} from 'prismui-core';
import {filter, evalExpression} from 'prismui-core';
import {ScopedContext, IScopedContext} from 'prismui-core';
import {
  buildApi,
  isApiOutdated,
  isEffectiveApi,
  str2AsyncFunction
} from 'prismui-core';
import {Spinner, SpinnerExtraProps, Alert2 as Alert} from 'prismui-ui';
import {
  autobind,
  isObject,
  isEmpty,
  isObjectShallowModified,
  isVisible,
  qsstringify,
  createObject,
  extendObject,
  TestIdBuilder
} from 'prismui-core';
import {
  BaseSchema,
  SchemaApi,
  SchemaExpression,
  SchemaMessage,
  SchemaName
} from '../Schema';
import {IIRendererStore} from 'prismui-core';

import type {
  AMISSchemaCollection,
  AMISExpression,
  ListenerAction
} from 'prismui-core';
import type {ScopedComponentType} from 'prismui-core';
import isPlainObject from 'lodash/isPlainObject';
import {isAlive} from 'mobx-state-tree';

export const eventTypes = [
  /* 初始化时执行，默认 */
  'inited',
  /* API请求调用成功之后执行 */
  'onApiFetched',
  /* Schema API请求调用成功之后执行 */
  'onSchemaApiFetched',
  /* WebSocket调用成功后执行 */
  'onWsFetched'
] as const;

export type ProviderEventType = (typeof eventTypes)[number];

export type DataProviderCollection = Partial<
  Record<ProviderEventType, DataProvider>
>;

export type DataProvider = string;

export type ComposedDataProvider = DataProvider | DataProviderCollection;

/**
 * 服务组件，用于数据获取和处理。支持 API 调用、数据转换、条件渲染等。
 */
export interface AMISServiceSchema extends BaseSchema, SpinnerExtraProps {
  type: 'service';

  /**
   * API 接口配置
   */
  api?: SchemaApi;

  /**
   * WebSocket 地址
   */
  ws?: string;

  /**
   * 数据提供者函数
   */
  dataProvider?: ComposedDataProvider;

  /**
   * 内容区域配置
   */
  body?: AMISSchemaCollection;

  /**
   * 数据拉取条件表达式
   * @deprecated 建议使用 api 的 sendOn 属性
   */
  fetchOn?: AMISExpression;

  /**
   * 是否在组件初始化时自动拉取数据
   */
  initFetch?: boolean;

  /**
   * 通过表达式控制是否在初始化时拉取数据
   * @deprecated 建议使用 api 的 sendOn 属性
   */
  initFetchOn?: AMISExpression;

  /**
   * 用于获取远程 Schema 的 API 配置
   */
  schemaApi?: SchemaApi;

  /**
   * 是否在组件初始化时自动加载 schemaApi
   */
  initFetchSchema?: boolean;

  /**
   * 通过表达式控制是否加载 schemaApi
   * @deprecated 建议使用 api 的 sendOn 属性
   */
  initFetchSchemaOn?: AMISExpression;

  /**
   * 轮询间隔时间（毫秒），设置为 0 时停止轮询
   */
  interval?: number;

  /**
   * 是否静默轮询，不显示加载状态
   */
  silentPolling?: boolean;

  /**
   * 停止自动刷新的条件表达式
   */
  stopAutoRefreshWhen?: AMISExpression;

  /**
   * 消息配置，用于显示成功或失败提示
   */
  messages?: SchemaMessage;

  /**
   * 组件名称，用于组件通信和数据绑定
   */
  name?: SchemaName;

  /**
   * 是否以 Alert 形式显示 API 接口响应的错误信息
   * @default true
   */
  showErrorMsg?: boolean;
}

export interface ServiceProps
  extends RendererProps,
    Omit<AMISServiceSchema, 'type' | 'className'> {
  store: IServiceStore;
  messages: SchemaMessage;
  testIdBuilder?: TestIdBuilder;
}
export default class Service extends React.Component<ServiceProps> {
  timer: ReturnType<typeof setTimeout>;
  mounted: boolean;

  // 主要是用于关闭 socket
  socket: any;

  /* provider函数集 */
  dataProviders: DataProviderCollection;

  /* 待销毁provider函数集 */
  dataProviderUnsubscribe?: Partial<Record<ProviderEventType, Function>>;
  private providerRuns: Partial<Record<ProviderEventType, object>> = {};
  private wsVersion = 0;
  private wsMessage = 0;

  static defaultProps: Partial<ServiceProps> = {
    messages: {
      fetchFailed: 'fetchFailed'
    },
    showErrorMsg: true
  };

  static propsList: Array<string> = [];

  constructor(props: ServiceProps) {
    super(props);

    this.dataProviders = this.initDataProviders(props.dataProvider);
    this.handleQuery = this.handleQuery.bind(this);
    this.handleAction = this.handleAction.bind(this);
    this.handleChange = this.handleChange.bind(this);
    this.reload = this.reload.bind(this);
    this.silentReload = this.silentReload.bind(this);
    this.initInterval = this.initInterval.bind(this);
    this.afterDataFetch = this.afterDataFetch.bind(this);
    this.afterSchemaFetch = this.afterSchemaFetch.bind(this);
    this.runDataProvider = this.runDataProvider.bind(this);
    this.dataProviderSetData = this.dataProviderSetData.bind(this);
  }

  async componentDidMount() {
    const {data, dispatchEvent} = this.props;
    this.mounted = true;
    const rendererEvent = await dispatchEvent('init', data, this);

    if (!this.isActive() || rendererEvent?.prevented) {
      return;
    }

    this.initFetch();
  }

  componentDidUpdate(prevProps: ServiceProps) {
    const props = this.props;
    const store = props.store;
    const {fetchSuccess, fetchFailed} = props.messages!;
    if (store.schemaRaw) store.reprojectSchema();

    if (props.dataProvider !== prevProps.dataProvider) {
      this.runDataProviderUnsubscribe();
      /* 重新构建provider函数 */
      this.dataProviders = this.initDataProviders(props.dataProvider);

      if (this.dataProviders && this.dataProviders?.inited) {
        this.runDataProvider('inited');
      }
    }

    if (
      isApiOutdated(prevProps.api, props.api, prevProps.data, props.data) &&
      isEffectiveApi(props.api, store.data)
    ) {
      this.fetchRemote('fetchData', props.api as Api, {
        successMessage: fetchSuccess,
        errorMessage: fetchFailed
      });
    } else if (
      !isEffectiveApi(props.api, store.data) &&
      isEffectiveApi(prevProps.api, prevProps.data)
    ) {
      store.cancelFetch('data');
      this.runDataProviderUnsubscribe('onApiFetched');
      clearTimeout(this.timer);
    }

    if (
      isApiOutdated(
        prevProps.schemaApi,
        props.schemaApi,
        prevProps.data,
        props.data
      ) &&
      isEffectiveApi(props.schemaApi, store.data)
    ) {
      this.fetchRemote('fetchSchema', props.schemaApi as Api, {
        successMessage: fetchSuccess,
        errorMessage: fetchFailed
      });
    } else if (
      !isEffectiveApi(props.schemaApi, store.data) &&
      isEffectiveApi(prevProps.schemaApi, prevProps.data)
    ) {
      store.cancelFetch('schema');
      this.runDataProviderUnsubscribe('onSchemaApiFetched');
      clearTimeout(this.timer);
    }

    if (prevProps.ws !== props.ws) {
      this.closeSocket();
      if (props.ws) this.socket = this.fetchWSData(props.ws, store.data);
    }

    if (isObjectShallowModified(prevProps.defaultData, props.defaultData)) {
      store.reInitData(props.defaultData);
    }
  }

  componentWillUnmount() {
    this.mounted = false;
    this.runDataProviderUnsubscribe();
    clearTimeout(this.timer);
    this.closeSocket();
  }

  doAction(
    action: ListenerAction,
    data: any,
    throwErrors: boolean = false,
    args?: any
  ) {
    if (action?.actionType === 'rebuild') {
      const {
        schemaApi,
        store,
        dataProvider,
        messages: {fetchSuccess, fetchFailed}
      } = this.props;

      store.updateData(args);
      clearTimeout(this.timer);
      if (isEffectiveApi(schemaApi, store.data)) {
        this.fetchRemote('fetchSchema', schemaApi, {
          successMessage: fetchSuccess,
          errorMessage: fetchFailed
        });
      }

      if (dataProvider) {
        this.runDataProvider('inited');
      }
    }
  }

  @autobind
  initFetch() {
    const {
      schemaApi,
      initFetchSchema,
      api,
      ws,
      initFetch,
      initFetchOn,
      dataProvider,
      store,
      messages: {fetchSuccess, fetchFailed}
    } = this.props;

    if (isEffectiveApi(schemaApi, store.data, initFetchSchema)) {
      this.fetchRemote('fetchSchema', schemaApi, {
        successMessage: fetchSuccess,
        errorMessage: fetchFailed
      });
    }

    if (isEffectiveApi(api, store.data, initFetch, initFetchOn)) {
      this.fetchRemote('fetchInitData', api, {
        successMessage: fetchSuccess,
        errorMessage: fetchFailed
      });
    }

    if (ws) {
      this.socket = this.fetchWSData(ws, store.data);
    }

    if (dataProvider) {
      this.runDataProvider('inited');
    }
  }

  private isActive(store = this.props.store) {
    return (
      this.mounted &&
      store === this.props.store &&
      isAlive(store) &&
      !store.disposed
    );
  }

  private async fetchRemote(
    method: 'fetchData' | 'fetchInitData' | 'fetchSchema',
    api: Api,
    options: fetchOptions
  ) {
    const {store} = this.props;
    if (!this.isActive(store)) return false;
    const operation = trackRequest(options);
    const current = () => this.isActive(store) && operation.isCurrent();
    try {
      const result = await store[method](api, store.data, operation.options);
      if (!current()) return false;
      await this.runDataProvider(
        method === 'fetchSchema' ? 'onSchemaApiFetched' : 'onApiFetched',
        current
      );
      if (!current()) return false;
      if (method === 'fetchSchema')
        await this.afterSchemaFetch(result, current);
      else await this.afterDataFetch(result, current);
      return current();
    } catch (error) {
      if (current()) {
        console.error(error);
        this.props.env.notify('error', error?.message || String(error));
      }
      return false;
    }
  }

  /**
   * 初始化Provider函数集，将Schema配置统一转化为DataProviderCollection格式
   */
  @autobind
  initDataProviders(provider?: ComposedDataProvider) {
    const dataProvider = isPlainObject(provider)
      ? cloneDeep(provider)
      : provider;
    let fnCollection: DataProviderCollection = {};

    if (dataProvider) {
      if (isPlainObject(dataProvider)) {
        Object.keys(dataProvider).forEach((event: ProviderEventType) => {
          const normalizedProvider = this.normalizeProvider(
            (dataProvider as DataProviderCollection)[event],
            event
          );

          fnCollection = extend(fnCollection, normalizedProvider || {});
        });
      } else {
        const normalizedProvider = this.normalizeProvider(
          dataProvider,
          'inited'
        );

        fnCollection = extend(fnCollection, normalizedProvider || {});
      }
    }

    return fnCollection;
  }

  /**
   * 标准化处理Provider函数
   */
  @autobind
  normalizeProvider(
    provider: any,
    event: ProviderEventType = 'inited'
  ): DataProviderCollection | null {
    if (!~eventTypes.indexOf(event)) {
      return null;
    }

    if (typeof provider === 'function') {
      return {[event]: provider};
    } else if (typeof provider === 'string') {
      const asyncFn = str2AsyncFunction(provider, 'data', 'setData', 'env');

      return asyncFn
        ? {
            [event]: asyncFn
          }
        : null;
    }

    return null;
  }

  /**
   * 使用外部函数获取数据
   *
   * @param {ProviderEventType} event 触发provider函数执行的事件，默认初始时执行
   */
  async runDataProvider(event: ProviderEventType, isOwner = () => true) {
    if (!this.isActive() || !isOwner()) return;
    const token = {};
    this.providerRuns[event] = token;
    const previous = this.dataProviderUnsubscribe?.[event];
    if (this.dataProviderUnsubscribe)
      delete this.dataProviderUnsubscribe[event];
    this.releaseProvider(previous);
    /** 这里的store应该是更新data后的，不需要再merge api的数据了 */
    const {store} = this.props;
    const dataProviders = this.dataProviders;
    const current = () =>
      this.isActive(store) && this.providerRuns[event] === token && isOwner();
    if (!current()) return;

    if (dataProviders && ~eventTypes.indexOf(event)) {
      const fn = dataProviders[event] as any;

      if (fn && typeof fn === 'function') {
        try {
          const unsubscribe = await fn(
            store.data,
            (data: any) => {
              if (current()) this.dataProviderSetData(data);
            },
            this.props.env
          );
          if (typeof unsubscribe === 'function') {
            if (!current()) {
              this.releaseProvider(unsubscribe);
              return;
            }
            if (!this.dataProviderUnsubscribe) {
              this.dataProviderUnsubscribe = {};
            }

            this.dataProviderUnsubscribe[event] = unsubscribe;
          }
        } catch (error) {
          if (current()) {
            console.error(error);
            this.props.env.notify('error', error?.message || String(error));
          }
        }
      }
    }
  }

  /**
   * 运行销毁外部函数的方法
   *
   * @param {ProviderEventType} event 事件名称，不传参数即执行所有销毁函数
   */
  runDataProviderUnsubscribe(event?: ProviderEventType) {
    const events = event ? [event] : eventTypes;
    const callbacks = events.map(name => {
      delete this.providerRuns[name];
      const callback = this.dataProviderUnsubscribe?.[name];
      if (this.dataProviderUnsubscribe)
        delete this.dataProviderUnsubscribe[name];
      return callback;
    });
    callbacks.forEach(callback => this.releaseProvider(callback));
  }

  private releaseProvider(callback?: Function) {
    try {
      callback?.();
    } catch (error) {
      console.error(error);
    }
  }

  // 外部函数回调更新数据
  dataProviderSetData(data: any) {
    if (!this.isActive()) {
      return;
    }
    const {store} = this.props;
    store.updateData(data, undefined, false);
    store.setHasRemoteData();
  }

  // 使用 websocket 获取使用，因为有异步所以放这里而不是 store 实现
  private closeSocket() {
    ++this.wsVersion;
    ++this.wsMessage;
    this.runDataProviderUnsubscribe('onWsFetched');
    const socket = this.socket;
    this.socket = undefined;
    socket?.close?.();
  }

  fetchWSData(ws: string | Api, data: any) {
    const {env, store} = this.props;
    const wsApi = buildApi(ws, data);
    const version = ++this.wsVersion;
    const current = () => this.isActive(store) && version === this.wsVersion;

    return env.wsFetcher(
      wsApi,
      async (data: any) => {
        if (!current()) return;
        const message = ++this.wsMessage;
        const currentMessage = () => current() && message === this.wsMessage;
        try {
          let returndata = data;
          if ('status' in data && 'data' in data) {
            returndata = data.data;
            if (data.status !== 0) {
              store.updateMessage(wsApi?.messages?.failed ?? data.msg, true);
              env.notify('error', wsApi?.messages?.failed ?? data.msg);
              return;
            }
          }
          store.updateData(
            returndata,
            undefined,
            false,
            wsApi.concatDataFields
          );
          store.setHasRemoteData();

          await this.runDataProvider('onWsFetched', currentMessage);
          if (!currentMessage()) return;
          // 因为 WebSocket 只会获取纯数据，所以没有 msg 之类的
          await this.afterDataFetch(
            {ok: true, data: returndata},
            currentMessage
          );
        } catch (error) {
          if (currentMessage())
            env.notify('error', error?.message || String(error));
        }
      },
      (error: any) => {
        if (!current()) return;
        store.updateMessage(error, true);
        env.notify('error', error);
      }
    );
  }

  async afterDataFetch(result: any, current = () => this.isActive()) {
    // todo 应该统一这块
    // 初始化接口返回的是整个 response，
    // 保存 ajax 请求的时候返回时数据部分。
    const data = result?.hasOwnProperty('ok') ? result.data ?? {} : result;
    const {onBulkChange, dispatchEvent, store, formStore} = this.props;
    if (!current()) {
      return;
    }

    await dispatchEvent?.(
      'fetchInited',
      createObject(this.props.data, {
        ...data,
        __response: {msg: store.msg, error: store.error}, // 保留，兼容历史
        responseData: data,
        responseStatus:
          result?.status === undefined ? (store.error ? 1 : 0) : result?.status,
        responseMsg: store.msg
      })
    );
    if (!current()) return;

    if (!isEmpty(data) && onBulkChange && formStore) {
      onBulkChange(data, false, {
        type: 'api'
      });
    }

    current() && result?.ok && this.initInterval(data);
  }

  async afterSchemaFetch(schema: any, current = () => this.isActive()) {
    const {onBulkChange, formStore, dispatchEvent, store} = this.props;
    if (!current()) return;

    await dispatchEvent?.('fetchSchemaInited', {
      ...schema,
      __response: {msg: store.msg, error: store.error}, // 保留，兼容历史
      responseData: schema,
      responseStatus:
        schema?.status === undefined ? (store.error ? 1 : 0) : schema?.status,
      responseMsg: store.msg
    });
    if (!current()) return;

    if (formStore && schema?.data && onBulkChange) {
      onBulkChange && onBulkChange(schema.data);
    }

    if (current()) this.initInterval(schema);
  }

  initInterval(value: any) {
    const {interval, silentPolling, stopAutoRefreshWhen, data} = this.props;

    clearTimeout(this.timer);
    interval &&
      this.mounted &&
      (!stopAutoRefreshWhen ||
        /** 接口返回值需要同步到数据域中再判断，否则会多请求一轮 */
        !evalExpression(stopAutoRefreshWhen, createObject(data, value))) &&
      (this.timer = setTimeout(
        silentPolling ? this.silentReload : this.reload,
        Math.max(interval, 1000)
      ));
    return value;
  }

  async reload(
    subpath?: string,
    query?: any,
    ctx?: RendererData,
    silent?: boolean,
    replace?: boolean
  ): Promise<any> {
    if (query) {
      return this.receive(query, undefined, replace);
    }

    const {
      schemaApi,
      initFetchSchema,
      api,
      initFetch,
      initFetchOn,
      store,
      dataProvider,
      messages: {fetchSuccess, fetchFailed}
    } = this.props;

    clearTimeout(this.timer);

    if (isEffectiveApi(schemaApi, store.data)) {
      if (
        !(await this.fetchRemote('fetchSchema', schemaApi, {
          successMessage: fetchSuccess,
          errorMessage: fetchFailed
        }))
      )
        return;
    }

    if (isEffectiveApi(api, store.data)) {
      if (
        !(await this.fetchRemote('fetchData', api, {
          silent,
          successMessage: fetchSuccess,
          errorMessage: fetchFailed
        }))
      )
        return;
    }

    if (dataProvider) {
      await this.runDataProvider('inited');
    }

    if (this.isActive(store)) return store.data;
  }

  silentReload(target?: string, query?: any) {
    this.reload(target, query, undefined, true);
  }

  async receive(values: object, subPath?: string, replace?: boolean) {
    const {store} = this.props;

    store.updateData(values, undefined, replace);
    return this.reload();
  }

  handleQuery(query: any) {
    if (this.props.api || this.props.schemaApi) {
      // 如果是分页动作，则看接口里面有没有用，没用则  return false
      // 让组件自己去排序
      if (
        query?.hasOwnProperty('orderBy') &&
        [this.props.api, this.props.schemaApi].every(
          api =>
            !api ||
            !isApiOutdated(
              api,
              api,
              this.props.store.data,
              createObject(this.props.store.data, query)
            )
        )
      ) {
        return false;
      }

      this.receive(query);
      return;
    }

    if (this.props.onQuery) {
      return this.props.onQuery(query);
    } else {
      return false;
    }
  }

  reloadTarget(target: string, data?: any) {
    // 会被覆写
  }

  @autobind
  handleDialogConfirm(
    values: object[],
    action: ActionObject,
    ctx: any,
    targets: Array<any>
  ) {
    const {store} = this.props;
    store.closeDialog(true, values);
  }

  @autobind
  handleDialogClose(confirmed = false) {
    const {store} = this.props;
    store.closeDialog(confirmed);
  }

  openFeedback(dialog: any, ctx: any) {
    return new Promise(resolve => {
      const {store} = this.props;

      store.setCurrentAction(
        {
          type: 'button',
          actionType: 'dialog',
          dialog: dialog
        },
        this.props.resolveDefinitions
      );
      store.openDialog(
        ctx,
        undefined,
        confirmed => {
          resolve(confirmed);
        },
        this.context as any
      );
    });
  }

  handleAction(
    e: React.UIEvent<any> | void,
    action: ActionObject,
    data: object,
    throwErrors: boolean = false,
    delegate?: IScopedContext
  ) {
    const {onAction, store, env, api, translate: __} = this.props;

    if (api && action.actionType === 'ajax') {
      store.setCurrentAction(action, this.props.resolveDefinitions);
      const operation = trackRequest({
        successMessage: __(action.messages && action.messages.success),
        errorMessage: __(action.messages && action.messages.failed)
      });
      const current = () => this.isActive(store) && operation.isCurrent();
      return store
        .saveRemote(action.api as string, data, operation.options)
        .then(async (payload: any) => {
          if (!current()) return;
          await this.afterDataFetch(payload, current);
          if (!current()) return;

          if (action.feedback && isVisible(action.feedback, store.data)) {
            await this.openFeedback(action.feedback, store.data);
            if (!current()) return;
          }

          const redirect =
            action.redirect && filter(action.redirect, store.data);
          redirect && env.jumpTo(redirect, action, store.data);
          if (!current()) return;
          action.reload &&
            this.reloadTarget(
              filterTarget(action.reload, store.data),
              store.data
            );
        })
        .catch(e => {
          if (throwErrors || action.countDown) {
            throw e;
          }
        });
    } else {
      return onAction(e, action, data, throwErrors, delegate || this.context);
    }
  }

  handleChange(
    value: any,
    name: string,
    submit?: boolean,
    changePristine?: boolean
  ) {
    const {store, formStore, onChange} = this.props;

    // form 触发的 onChange,直接忽略
    if (typeof name !== 'string') {
      return;
    }

    (store as IIRendererStore).changeValue?.(name, value);

    // 如果在form底下，则继续向上派送。
    formStore && onChange?.(value, name, submit, changePristine);
  }

  renderBody() {
    const {render, store, body: schema, classnames: cx} = this.props;

    return render('body', store.schema || schema, {
      key: store.schemaKey || 'body',
      loading: store.loading,
      onQuery: this.handleQuery,
      onAction: this.handleAction,
      onChange: this.handleChange
    }) as React.JSX.Element;
  }

  render() {
    const {
      className,
      style,
      store,
      render,
      env,
      classPrefix: ns,
      classnames: cx,
      loadingConfig,
      showErrorMsg,
      testIdBuilder
    } = this.props;

    return (
      <div
        className={cx(`${ns}Service`, className)}
        style={style}
        {...testIdBuilder?.getTestId()}
      >
        {!env.forceSilenceInsideError &&
        store.error &&
        showErrorMsg !== false ? (
          <Alert
            level="danger"
            showCloseButton
            onClose={() => store.updateMessage('')}
          >
            {store.msg}
          </Alert>
        ) : null}

        {this.renderBody()}

        <Spinner
          size="lg"
          overlay
          key="info"
          show={store.loading}
          loadingConfig={loadingConfig}
        />

        {render(
          // 单独给 feedback 服务的，handleAction 里面先不要处理弹窗
          'modal',
          {
            ...store.dialogSchema,
            type: 'dialog'
          },
          {
            key: 'dialog',
            data: store.dialogData,
            onConfirm: this.handleDialogConfirm,
            onClose: this.handleDialogClose,
            show: store.dialogOpen
          }
        )}
      </div>
    );
  }
}

export class ServiceRendererBase extends Service {
  static contextType = ScopedContext;

  constructor(props: ServiceProps, context: IScopedContext) {
    super(props);

    const scoped = context;
    scoped.registerComponent(this as ScopedComponentType);
  }

  async reload(
    subpath?: string,
    query?: any,
    ctx?: any,
    silent?: boolean,
    replace?: boolean
  ) {
    const scoped = this.context as IScopedContext;
    if (subpath) {
      return scoped.reload(
        query ? `${subpath}?${qsstringify(query)}` : subpath,
        ctx
      );
    }

    return super.reload(subpath, query, ctx, silent, replace);
  }

  async receive(values: any, subPath?: string, replace?: boolean) {
    const scoped = this.context as IScopedContext;
    if (subPath) {
      return scoped.send(subPath, values);
    }

    return super.receive(values, subPath, replace);
  }

  componentWillUnmount() {
    super.componentWillUnmount();
    const scoped = this.context as IScopedContext;
    scoped.unRegisterComponent(this as ScopedComponentType);
  }

  reloadTarget(target: string, data?: any) {
    const scoped = this.context as IScopedContext;
    scoped.reload(target, data);
  }

  setData(values: object, replace?: boolean) {
    return this.props.store.updateData(values, undefined, replace);
  }

  getData() {
    const {store} = this.props;
    return store.data;
  }
}

@Renderer({
  type: 'service',
  storeType: ServiceStore.name,
  isolateScope: true,
  storeExtendsData: (props: any) => (props.formStore ? false : true)
})
export class ServiceRenderer extends ServiceRendererBase {}
