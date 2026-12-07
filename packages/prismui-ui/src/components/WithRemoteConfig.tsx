/**
 * 一个可以拉取远程配置的 HOC
 *
 */
import React from 'react';
import hoistNonReactStatic from 'hoist-non-react-statics';
import debounce from 'lodash/debounce';

import {flow, Instance, isAlive, types} from 'mobx-state-tree';
import {
  buildApi,
  EnvContext,
  isEffectiveApi,
  normalizeApi,
  normalizeApiResponseData,
  createRequestTracker
} from 'prismui-core';
import type {RendererEnv} from 'prismui-core';
import {isPureVariable, resolveVariableAndFilter, tokenize} from 'prismui-core';
import {reaction, compareStructural} from 'mobx';
import {createObject, findTreeIndex, isObject} from 'prismui-core';
import {Api, ApiObject, Payload} from 'prismui-core';

import {withStore} from './WithStore';

export const Store = types
  .model('RemoteConfigStore')
  .props({
    fetching: false,
    errorMsg: '',
    config: types.frozen(),
    data: types.frozen({})
  })
  .actions(self => {
    let component: any = undefined;
    const requests = createRequestTracker(self);
    let rootGeneration = 0;

    const load = flow(function* (
      env: RendererEnv,
      api: Api,
      ctx: any,
      config: WithRemoteConfigSettings = {}
    ): any {
      const request = requests.start('config');
      if (!requests.isCurrent(request)) return;
      ++rootGeneration;
      requests.invalidateMatching('node:');
      if (!requests.isCurrent(request)) return;
      try {
        self.fetching = true;
        const ret: Payload = yield env.fetcher(
          api,
          ctx,
          requests.options(request)
        );
        if (!requests.isCurrent(request)) return;

        if (ret.ok) {
          const data = normalizeApiResponseData(ret.data);
          let options = config.adaptor
            ? config.adaptor(data, component.props)
            : data;
          if (!requests.isCurrent(request)) return;
          options =
            config.normalizeConfig?.(
              options,
              self.config,
              component.props,
              'remote'
            ) || options;
          if (!requests.isCurrent(request)) return;
          self.config = options;
          const completion = config.afterLoad?.(
            data,
            self.config,
            component.props,
            {
              isCurrent: () => requests.isLatest(request),
              getConfig: () => self.config
            }
          );
          if (
            completion &&
            typeof (completion as PromiseLike<unknown>).then === 'function'
          )
            yield completion;
          if (!requests.isCurrent(request)) return;
          return ret;
        } else {
          throw new Error(ret.msg || 'fetch error');
        }
      } catch (e) {
        if (requests.isCurrent(request)) self.errorMsg = e.message;
      } finally {
        if (requests.finish(request)) self.fetching = false;
      }
    });

    return {
      setComponent(c: any) {
        component = c;
      },

      load,
      beginNodeLoad(item: any) {
        const generation = rootGeneration;
        const key = item.__id ?? item.id ?? item.value;
        const match = (node: any) =>
          key == null
            ? node === item
            : (node.__id ?? node.id ?? node.value) === key;
        const indexes = findTreeIndex(self.config, match);
        if (!indexes) return;
        const request = requests.start(
          `node:${generation}:${indexes.join('.')}`
        );
        return {
          options: requests.options(request),
          indexes: () =>
            generation === rootGeneration && requests.isCurrent(request)
              ? findTreeIndex(self.config, match)
              : undefined,
          finish: () => requests.finish(request)
        };
      },
      setData(data: any) {
        self.data = data || {};
      },
      setConfig(
        options: any,
        config: WithRemoteConfigSettings,
        motivation?: any,
        preserveRequests = false
      ) {
        const generation = preserveRequests ? rootGeneration : ++rootGeneration;
        if (!preserveRequests) {
          requests.invalidate('config');
          if (generation !== rootGeneration) return;
          requests.invalidateMatching('node:');
          if (generation !== rootGeneration) return;
          self.fetching = false;
        }
        if (typeof options === 'function') options = options(self.config);
        if (!isAlive(self) || generation !== rootGeneration) return;
        if (config.normalizeConfig) {
          options =
            config.normalizeConfig(
              options,
              self.config,
              component.props,
              motivation
            ) || options;
        }

        if (isAlive(self) && generation === rootGeneration)
          self.config = options;
      }
    };
  });

export type IStore = Instance<typeof Store>;

export interface RemoteConfigComponent<Props> extends React.Component<Props> {
  ref: any;
  store?: IStore;
  refFn: (ref: any) => void;
  getWrappedInstance(): any;
}

export interface OutterProps {
  env?: RendererEnv;
  data: any;
  source?: Api;
  autoComplete?: Api;
  deferApi?: Api;
  remoteConfigRef?: (
    instance:
      | {
          loadConfig: (ctx?: any) => Promise<any> | void;
          setConfig: (value: any) => void;
          syncConfig: () => void;
        }
      | undefined
  ) => void;
}

export interface RemoteOptionsProps<T = any> {
  config: T;
  loading?: boolean;
  deferLoad: (item: any) => Promise<any>;
  updateConfig: (
    value: T | ((config: T) => T),
    ctx?: any,
    options?: {preserveRequests?: boolean}
  ) => void;
}

export interface WithRemoteConfigSettings {
  sourceField?: string;

  /**
   * 从接口返回数据适配到配置
   */
  adaptor?: (json: any, props: any) => any;

  /**
   * 配置格式化
   */
  normalizeConfig?: (
    config: any,
    origin: any,
    props: any,
    motivation?: any
  ) => any;

  /**
   * 请求返回后的回调
   */
  afterLoad?: (
    ret: any,
    config: any,
    props: any,
    operation?: RemoteConfigOperation
  ) => unknown;

  /**
   * 懒加载选项相关，开始懒加载的回调
   */
  beforeDeferLoad?: (
    item: any,
    indexes: Array<number>,
    config: any,
    props: any
  ) => any;

  /**
   * 懒加载选项相关，结束懒加载的回调
   */
  afterDeferLoad?: (
    item: any,
    indexes: Array<number>,
    reponse: Payload,
    config: any,
    props: any
  ) => any;

  injectedPropsFilter?: (
    injectedProps: {
      config: any;
      loading?: boolean;
      deferLoad: (term: string) => any;
      updateConfig: (config: any) => void;
    },
    props: any
  ) => any;
}

export interface RemoteConfigOperation {
  isCurrent: () => boolean;
  getConfig?: () => any;
}

export function withRemoteConfig<P = any>(
  config: WithRemoteConfigSettings = {}
) {
  return function <
    T extends React.ComponentType<
      React.ComponentProps<T> & RemoteOptionsProps<P>
    >
  >(ComposedComponent: T) {
    type FinalOutterProps = React.JSX.LibraryManagedAttributes<
      T,
      Omit<React.ComponentProps<T>, keyof RemoteOptionsProps>
    > &
      OutterProps;

    const result = hoistNonReactStatic(
      withStore(() => Store.create())(
        class extends React.Component<
          FinalOutterProps & {
            store: IStore;
          }
        > {
          static displayName = `WithRemoteConfig(${
            ComposedComponent.displayName || ComposedComponent.name
          })`;
          static ComposedComponent =
            ComposedComponent as React.ComponentType<T>;
          static contextType = EnvContext;
          toDispose: Array<() => void> = [];
          loadOptions = debounce(this.loadAutoComplete.bind(this), 250, {
            trailing: true,
            leading: false
          });

          constructor(
            props: FinalOutterProps & {
              store: IStore;
            }
          ) {
            super(props);

            this.setConfig = this.setConfig.bind(this);
            this.childRef = this.childRef.bind(this);
            props.store.setComponent(this);
            this.deferLoadConfig = this.deferLoadConfig.bind(this);
            props.remoteConfigRef?.(this);
            props.store.setData(props.data);
            this.syncConfig();
          }

          componentDidMount() {
            const env: RendererEnv =
              this.props.env || (this.context as RendererEnv);
            const {store, data} = this.props;
            const source = (this.props as any)[config.sourceField || 'source'];

            if (isPureVariable(source)) {
              this.toDispose.push(
                reaction(
                  () =>
                    resolveVariableAndFilter(
                      source as string,
                      store.data,
                      '| raw'
                    ),
                  () => this.syncConfig(),
                  // 当nav配置source: "${amisStore.app.portalNavs}"时，切换页面就会触发source更新
                  // 因此这里增加这个配置 数据源完全不相等情况下再执行loadConfig
                  // 否则数据源重置 保存不了展开状态 就会始终是手风琴模式了
                  {equals: compareStructural}
                )
              );
            } else if (env && isEffectiveApi(source, data)) {
              this.loadConfig();
              (source as ApiObject).autoRefresh !== false &&
                this.toDispose.push(
                  reaction(
                    () => {
                      const api = normalizeApi(source as string);
                      return api.trackExpression
                        ? tokenize(api.trackExpression, store.data)
                        : buildApi(api, store.data, {
                            ignoreData: true
                          }).url;
                    },
                    () => this.loadConfig()
                  )
                );
            }
          }

          componentDidUpdate(prevProps: any) {
            const props = this.props;

            if (props.data !== prevProps.data) {
              props.store.setData(props.data);
            }
          }

          componentWillUnmount() {
            this.toDispose.forEach(fn => fn());
            this.toDispose = [];

            this.props.remoteConfigRef?.(undefined);
            this.loadOptions.cancel();
          }

          async loadConfig(ctx = this.props.data) {
            const env: RendererEnv =
              this.props.env || (this.context as RendererEnv);
            const {store, data} = this.props;
            let source = (this.props as any)[config.sourceField || 'source'];
            // source: ${nav}、source: ${online ? '/api/v1' : '/api/v2'}
            // 如果是配置source: ${nav} isEffectiveApi也会认为是api 发出一个无效请求
            if (isPureVariable(source)) {
              source = resolveVariableAndFilter(
                source as string,
                data,
                '| raw'
              );
            }
            if (env && isEffectiveApi(source, ctx)) {
              await store.load(env, source, ctx, config);
            }
          }

          loadAutoComplete(input: string) {
            const env: RendererEnv =
              this.props.env || (this.context as RendererEnv);
            const {autoComplete, data, store} = this.props;

            if (!env || !env.fetcher) {
              throw new Error('fetcher is required');
            }

            const ctx = createObject(data, {
              term: input,
              value: input
            });

            if (!isEffectiveApi(autoComplete, ctx)) {
              return Promise.resolve({
                options: []
              });
            }

            return store.load(env, autoComplete, ctx, config);
          }

          setConfig(
            value: any,
            ctx?: any,
            options?: {preserveRequests?: boolean}
          ) {
            const {store} = this.props;
            store.setConfig(value, config, ctx, options?.preserveRequests);
          }

          syncConfig() {
            const {store, data} = this.props;
            let source = (this.props as any)[config.sourceField || 'source'];

            if (isPureVariable(source)) {
              source =
                resolveVariableAndFilter(source as string, data, '| raw') || [];
              if (isEffectiveApi(source, data)) {
                this.loadConfig();
              } else {
                store.setConfig(source, config, 'syncConfig');
              }
            } else if (isObject(source) && !source.method) {
              store.setConfig(source, config, 'syncConfig');
            }
          }

          async deferLoadConfig(item: any) {
            const {store, data, deferApi} = this.props;
            const source = (this.props as any)[config.sourceField || 'source'];
            const env: RendererEnv =
              this.props.env || (this.context as RendererEnv);
            const operation = store.beginNodeLoad(item);
            if (!operation) return;
            let indexes = operation.indexes();
            if (!indexes) return;
            try {
              const ret = config.beforeDeferLoad?.(
                item,
                indexes,
                store.config,
                this.props
              );

              if (!operation.indexes()) return;
              ret && store.setConfig(ret, config, 'before-defer-load', true);
              let response: Payload;
              try {
                if (!isEffectiveApi(item.deferApi || deferApi || source)) {
                  throw new Error('deferApi is required');
                }

                response = await env.fetcher(
                  item.deferApi || deferApi || source,
                  createObject(data, item),
                  operation.options
                );
              } catch (e) {
                response = {
                  ok: false,
                  msg: e.message,
                  status: 500,
                  data: undefined
                };
              }
              indexes = operation.indexes();
              if (!indexes) return;
              const ret2 = await config.afterDeferLoad?.(
                item,
                indexes,
                response,
                store.config,
                this.props
              );
              if (!operation.indexes()) return;
              ret2 && store.setConfig(ret2, config, 'after-defer-load', true);
            } finally {
              operation.finish();
            }
          }

          ref: any;

          childRef(ref: any) {
            while (ref && ref.getWrappedInstance) {
              ref = ref.getWrappedInstance();
            }

            this.ref = ref;
          }

          getWrappedInstance() {
            return this.ref;
          }

          render() {
            const store = this.props.store;
            const env: RendererEnv =
              this.props.env || (this.context as RendererEnv);
            const injectedProps: RemoteOptionsProps<P> = {
              config: store.config,
              loading: store.fetching,
              deferLoad: this.deferLoadConfig,
              updateConfig: this.setConfig
            };
            const {remoteConfigRef, autoComplete, ...rest} = this.props;
            const refConfig =
              ComposedComponent.prototype?.isReactComponent ||
              (ComposedComponent as any).$$typeof ===
                Symbol.for('react.forward_ref')
                ? {ref: this.childRef}
                : {forwardedRef: this.childRef};

            return (
              <ComposedComponent
                {...(rest as React.JSX.LibraryManagedAttributes<
                  T,
                  React.ComponentProps<T>
                >)}
                {...(env && isEffectiveApi(autoComplete) && this.loadOptions
                  ? {loadOptions: this.loadOptions}
                  : {})}
                {...(config.injectedPropsFilter
                  ? config.injectedPropsFilter(injectedProps, this.props)
                  : injectedProps)}
                {...refConfig}
              />
            );
          }
        }
      ),
      ComposedComponent
    );

    return result as unknown as React.ComponentClass<FinalOutterProps> &
      hoistNonReactStatic.NonReactStatics<T> & {
        new (props: FinalOutterProps): RemoteConfigComponent<FinalOutterProps>;
        ComposedComponent: T;
      };
  };
}
