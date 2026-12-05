import {responseAdaptor, wrapAdaptor} from '../../src/utils/api';
import type {fetcherResult} from '../../src/types';
import {FormStore} from '../../src/store/form';
import {FormItemStore} from '../../src/store/formItem';
import {destroy} from 'mobx-state-tree';

function response(errors: unknown): fetcherResult {
  return {
    status: 200,
    data: {status: 422, msg: 'Invalid fields', data: {}, errors}
  };
}

it('preserves readonly field errors with multiple structured messages', () => {
  const messages = Object.freeze([
    'Required',
    Object.freeze({msg: 'Already used', rule: 'unique'})
  ]);
  const errors = Object.freeze({
    name: messages,
    email: Object.freeze({msg: 'Invalid', rule: 'email'})
  });
  const payload = responseAdaptor(response(errors), {url: '/save'});
  expect(payload.errors).toBe(errors);
  expect(payload.status).toBe(422);
  expect(payload.ok).toBe(false);
});

it.each(['bad request', ['Invalid', 'Already used']])(
  'preserves legacy validation errors %j',
  errors => {
    const payload = responseAdaptor(response(errors), {url: '/validate'});
    expect(payload.errors).toBe(errors);
    expect(payload.ok).toBe(false);
  }
);

it.each([null, 3, [3], {name: 3}, {name: [{msg: 'Invalid', rule: 4}]}])(
  'keeps invalid raw errors outside the typed Payload for %j',
  errors => {
    const payload = responseAdaptor(response(errors), {url: '/save'});
    expect(payload.errors).toBeUndefined();
    expect(payload.ok).toBe(false);
    expect(payload.msg).toBe('Invalid fields');
  }
);

it('lets an adaptor normalize raw errors before the Payload boundary', async () => {
  const raw = response({violations: [{path: 'name', message: 'Required'}]});
  const payload = await wrapAdaptor(
    Promise.resolve(raw),
    {
      url: '/save',
      adaptor: data => ({
        ...data,
        errors: {name: [{msg: 'Required', rule: 'required'}]}
      })
    },
    {}
  );
  expect(payload.errors).toEqual({name: [{msg: 'Required', rule: 'required'}]});
});

it.each([
  {errors: 'Request rejected', expected: ['Request rejected']},
  {
    errors: Object.freeze(['Request rejected', 'Try again']),
    expected: ['Request rejected', 'Try again']
  }
])(
  'routes unscoped errors $errors to the form summary',
  ({errors, expected}) => {
    const form = FormStore.create({
      id: 'response-errors',
      storeType: 'FormStore'
    });
    try {
      form.setFormItemErrors(errors);
      expect(Array.from(form.restError)).toEqual(expected);
      expect(form.valid).toBe(false);
      form.clearErrors();
      expect(form.valid).toBe(true);
    } finally {
      destroy(form);
    }
  }
);

it.each([undefined, {name: 3}])(
  'rejects remote validation with unrecognized errors %j',
  async errors => {
    const item = FormItemStore.create(
      {
        id: 'response-validation',
        storeType: 'FormItemStore',
        name: 'name',
        tmpValue: 'value',
        validateApi: '/validate'
      },
      {
        fetcher: async () =>
          responseAdaptor(response(errors), {url: '/validate'}),
        isCancel: () => false
      }
    );
    try {
      await expect(item.validate({name: 'value'})).resolves.toBe(false);
      expect(Array.from(item.errors)).toEqual(['Invalid fields']);
    } finally {
      destroy(item);
    }
  }
);
