import {jsFetcher, jsonpFetcher} from '../../src/utils/api';
import type {ApiObject} from '../../src/types';

it('evaluates a remote script and preserves the fetcher response contract', async () => {
  const fetcher = jest.fn(async () => ({
    status: 200,
    headers: {},
    data: 'return {url: api.url};'
  }));
  const api: ApiObject = {url: '/schema.js', method: 'post'};

  await expect(jsFetcher(fetcher, api)).resolves.toEqual({
    status: 200,
    headers: {},
    data: {status: 0, msg: '', data: {url: '/schema.js'}}
  });
  expect(fetcher).toHaveBeenCalledWith({...api, method: 'get'});
});

it('rejects a non-string remote script with an Error', async () => {
  const fetcher = async () => ({status: 200, headers: {}, data: 123});

  await expect(jsFetcher(fetcher, {url: '/schema.js'})).rejects.toThrow(
    new Error('must return string: 123')
  );
});

it('propagates a remote script request failure to its caller', async () => {
  const failure = new Error('Network Error');
  const fetcher = jest.fn(async () => {
    throw failure;
  });

  await expect(jsFetcher(fetcher, {url: '/schema.js'})).rejects.toBe(failure);
});

it('propagates a script evaluation failure to its caller', async () => {
  const fetcher = async () => ({
    status: 200,
    headers: {},
    data: 'throw new Error("script failed");'
  });

  await expect(jsFetcher(fetcher, {url: '/schema.js'})).rejects.toThrow(
    'script failed'
  );
});

it('rejects a JSONP script failure with an Error and response metadata', async () => {
  const pending = jsonpFetcher({url: '/jsonp'});
  const script = document.head.querySelector('script[src^="/jsonp"]')!;
  script.dispatchEvent(new Event('error'));

  await expect(pending).rejects.toThrow('JSONP request failed');
  await expect(pending).rejects.toMatchObject({status: 0, headers: {}});
  expect(script.isConnected).toBe(false);
});
