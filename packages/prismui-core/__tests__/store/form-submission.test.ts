import {destroy, isAlive} from 'mobx-state-tree';
import {RendererStore, IFormStore, IFormItemStore} from '../../src/store';

const disposers: Array<() => void> = [];
afterEach(() => disposers.splice(0).forEach(dispose => dispose()));

function setup() {
  const requests: Array<{data: any; resolve: (value: any) => void}> = [];
  const manager = RendererStore.create(
    {},
    {
      translate: (key: string) => key,
      notify: jest.fn(),
      isCancel: () => false,
      fetcher: (_: any, data: any) =>
        new Promise(resolve => requests.push({data, resolve}))
    }
  );
  const form = manager.addStore({
    id: 'submit-form',
    path: 'form',
    storeType: 'FormStore'
  }) as IFormStore;
  const field = manager.addStore({
    id: 'submit-field',
    path: 'form/name',
    parentId: form.id,
    storeType: 'FormItemStore',
    name: 'name',
    tmpValue: 'valid',
    validateApi: '/validate'
  }) as IFormItemStore;
  form.setValues({name: 'valid'});
  const dispose = () => {
    if (isAlive(field)) destroy(field);
    if (isAlive(form)) destroy(form);
    if (isAlive(manager)) destroy(manager);
  };
  disposers.push(dispose);
  return {form, field, requests, dispose};
}

it('stops submission when data changes while remote validation is pending', async () => {
  const {form, requests, dispose} = setup();
  const submitted = jest.fn(async () => {});
  const pending = form.submit(submitted);
  form.setValues({name: 'unvalidated'});
  requests[0].resolve({ok: true, data: {}});
  await expect(pending).resolves.toBe(false);
  expect(submitted).not.toHaveBeenCalled();
  dispose();
});

it('stops submission when another validation supersedes its pending validation', async () => {
  const {form, requests, dispose} = setup();
  const submitted = jest.fn(async () => {});
  const pending = form.submit(submitted);
  const current = form.validate(undefined, true);
  requests[0].resolve({ok: true, data: {}});
  await expect(pending).resolves.toBe(false);
  expect(submitted).not.toHaveBeenCalled();
  expect(form.validating).toBe(true);
  requests[1].resolve({ok: false, status: 422, errors: 'Current invalid'});
  await expect(current).resolves.toBe(false);
  dispose();
});

it('stops submission when validation rules change during a request', async () => {
  const {form, field, requests, dispose} = setup();
  const submitted = jest.fn(async () => {});
  const pending = form.submit(submitted);
  field.config({rules: {minLength: 20}});
  requests[0].resolve({ok: true, data: {}});
  await expect(pending).resolves.toBe(false);
  expect(submitted).not.toHaveBeenCalled();
  dispose();
});

it('awaits a business callback after validation accepted its input', async () => {
  const {form, requests, dispose} = setup();
  let finish!: () => void;
  let started!: () => void;
  const entered = new Promise<void>(resolve => {
    started = resolve;
  });
  const completion = new Promise<void>(resolve => {
    finish = resolve;
  });
  const submitted = jest.fn(() => {
    started();
    return completion;
  });
  const pending = form.submit(submitted);
  requests[0].resolve({ok: true, data: {}});
  await entered;
  expect(submitted).toHaveBeenCalledTimes(1);
  expect(form.submiting).toBe(true);
  finish();
  await pending;
  expect(form.submiting).toBe(false);
  dispose();
});

it.each([
  {rules: {minLength: 20}},
  {validateApi: '/new-validation'},
  {required: true},
  {unique: true}
])(
  'stops submission when completed field validation is invalidated by %j',
  async config => {
    const {form, field, requests} = setup();
    let finish!: () => void;
    let started!: () => void;
    const entered = new Promise<void>(resolve => (started = resolve));
    const gate = new Promise<void>(resolve => (finish = resolve));
    const submitted = jest.fn(async () => {});
    const pending = form.submit(submitted, [
      async () => {
        started();
        await gate;
      }
    ]);
    requests[0].resolve({ok: true, data: {}});
    await entered;
    field.config(config);
    finish();
    await expect(pending).resolves.toBe(false);
    expect(submitted).not.toHaveBeenCalled();
    expect(form.submiting).toBe(false);
  }
);
