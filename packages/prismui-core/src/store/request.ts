import {addDisposer, isAlive, IAnyStateTreeNode} from 'mobx-state-tree';
import type {fetchOptions} from '../types';

const requestScope = Symbol.for('prismui.requestScope');

export interface TrackedRequest {
  options: fetchOptions;
  isCurrent: () => boolean;
}

/** Follow completion ownership without changing the public fetch return value. */
export function trackRequest(options: fetchOptions = {}): TrackedRequest {
  let current = () => false;
  return {
    options: {
      ...options,
      [requestScope]: (check: () => boolean) => {
        current = check;
      }
    },
    isCurrent: () => current()
  };
}

export interface StoreRequest {
  channel: string;
  cancel?: Function;
}

export function createRequestTracker(
  store: IAnyStateTreeNode & {
    disposed?: boolean;
    addDisposeListener?: (callback: () => void) => () => void;
  },
  onStop?: () => void
) {
  const pending = new Map<string, StoreRequest>();
  const latest = new Map<string, StoreRequest>();
  let stopped = false;

  function cancel(request?: StoreRequest) {
    const callback = request?.cancel;
    if (request) delete request.cancel;
    try {
      callback?.();
    } catch (error) {
      console.error(error);
    }
  }

  function start(channel: string) {
    const previous = pending.get(channel);
    const request: StoreRequest = {channel};
    if (stopped || !isAlive(store) || store.disposed) return request;
    latest.set(channel, request);
    pending.set(channel, request);
    cancel(previous);
    return request;
  }

  function isCurrent(request: StoreRequest) {
    return isLatest(request) && pending.get(request.channel) === request;
  }

  function isLatest(request: StoreRequest) {
    return (
      isAlive(store) &&
      !store.disposed &&
      latest.get(request.channel) === request
    );
  }

  function options(
    request: StoreRequest,
    options: fetchOptions = {}
  ): fetchOptions {
    (options as any)[requestScope]?.(() => isLatest(request));
    const {[requestScope]: scope, ...fetchOptions} = options as any;
    return {
      ...fetchOptions,
      cancelExecutor: (callback: Function) => {
        request.cancel = callback;
        options.cancelExecutor?.(callback);
        if (!isCurrent(request)) cancel(request);
      }
    };
  }

  function finish(request: StoreRequest) {
    if (pending.get(request.channel) !== request) return false;
    pending.delete(request.channel);
    delete request.cancel;
    return isAlive(store) && !store.disposed;
  }

  function invalidate(channel: string) {
    const request = pending.get(channel);
    pending.delete(channel);
    latest.delete(channel);
    cancel(request);
  }

  function invalidateMatching(prefix: string) {
    const channels = Array.from(latest.keys()).filter(channel =>
      channel.startsWith(prefix)
    );
    const requests = channels.map(channel => pending.get(channel));
    channels.forEach(channel => {
      pending.delete(channel);
      latest.delete(channel);
    });
    requests.forEach(cancel);
  }

  function stop(resetState = true) {
    if (stopped) return;
    stopped = true;
    const requests = Array.from(pending.values());
    pending.clear();
    latest.clear();
    if (resetState && isAlive(store)) onStop?.();
    requests.forEach(cancel);
  }
  const removeListener = store.addDisposeListener?.(stop);
  addDisposer(store, () => {
    removeListener?.();
    stop(false);
  });

  return {
    start,
    isCurrent,
    isLatest,
    options,
    finish,
    invalidate,
    invalidateMatching,
    stop
  };
}
