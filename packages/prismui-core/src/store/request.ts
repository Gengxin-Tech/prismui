import {addDisposer, isAlive} from 'mobx-state-tree';
import type {fetchOptions} from '../types';
import type {IStoreNode} from './node';

interface StoreRequest {
  channel: string;
  cancel?: Function;
}

export function createRequestTracker(store: IStoreNode) {
  const pending = new Map<string, StoreRequest>();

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
    pending.set(channel, request);
    cancel(previous);
    return request;
  }

  function isCurrent(request: StoreRequest) {
    return (
      isAlive(store) &&
      !store.disposed &&
      pending.get(request.channel) === request
    );
  }

  function options(
    request: StoreRequest,
    options: fetchOptions = {}
  ): fetchOptions {
    return {
      ...options,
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

  addDisposer(store, () => {
    const requests = Array.from(pending.values());
    pending.clear();
    requests.forEach(cancel);
  });

  return {start, isCurrent, options, finish};
}
