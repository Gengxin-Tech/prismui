import {act, cleanup, render, waitFor} from '@testing-library/react';
import {clearStoresCache, render as renderSchema} from '../../../src';
import {makeEnv} from '../../helper';
import {IScopedContext, ValidateError} from 'prismui-core';

it('rejects an action with a ValidateError when its required fields are empty', async () => {
  let scope!: IScopedContext;
  const notify = jest.fn();
  const onSubmit = jest.fn();
  const view = render(
    renderSchema(
      {
        type: 'form',
        name: 'required-action',
        body: [{type: 'input-text', name: 'name'}]
      },
      {scopeRef: (ref: IScopedContext) => (scope = ref), onSubmit},
      makeEnv({notify})
    )
  );
  const form = scope.getComponentByName('required-action');
  await waitFor(() =>
    expect(view.container.querySelector('[name="name"]')).toBeInTheDocument()
  );

  await act(async () => {
    await expect(
      form.doAction!(
        {type: 'button', actionType: 'confirm', required: ['name']},
        form.props.data
      )
    ).rejects.toBeInstanceOf(ValidateError);
  });
  expect(notify).toHaveBeenCalledWith('error', expect.any(String));
  expect(onSubmit).not.toHaveBeenCalled();
});

it.each([false, true])(
  'manages nested external error sources independently, multiple=%s',
  async multiple => {
    const {view, form} = await createForm(multiple);
    const path = multiple ? 'profiles[0].email' : 'profiles.email';
    act(() => {
      form.setExternalErrors(
        {[path]: {msg: 'Root error', rule: 'root'}},
        'root'
      );
      form.setExternalErrors({name: 'Name error'}, 'names');
    });
    expect(view.getByText('Root error')).toBeInTheDocument();
    expect(view.getByText('Name error')).toBeInTheDocument();
    const nested = form.props.store.getItemsByPath(path)[0];
    const nestedForm = nested.form;
    act(() => nestedForm.setExternalErrors({email: 'Nested error'}, 'root'));
    expect(view.getByText('Nested error')).toBeInTheDocument();
    await act(async () => {
      await form.validate(true, false, false);
    });
    expect(view.getByText('Root error')).toBeInTheDocument();
    expect(view.getByText('Nested error')).toBeInTheDocument();
    act(() => form.clearExternalErrors('root'));
    expect(view.queryByText('Root error')).toBeNull();
    expect(view.getByText('Nested error')).toBeInTheDocument();
    expect(view.getByText('Name error')).toBeInTheDocument();
    act(() => nestedForm.clearExternalErrors('root'));
    expect(view.queryByText('Nested error')).toBeNull();
  }
);

it('moves external errors between the summary and a dynamically registered field', async () => {
  let scope: any;
  const view = render(
    renderSchema(
      {
        type: 'form',
        name: 'dynamic-errors',
        data: {show: false, late: 'value'},
        body: [{type: 'input-text', name: 'late', visibleOn: 'this.show'}]
      },
      {scopeRef: (ref: any) => (scope = ref)},
      makeEnv()
    )
  );
  const form = scope.getComponentByName('dynamic-errors');
  await waitFor(() => expect(form.props.store.inited).toBe(true));
  act(() => form.setExternalErrors({late: 'Late error'}, 'remote'));
  expect(
    view.container.querySelector('.prismui-Form-restError')
  ).toHaveTextContent('Late error');
  act(() => form.setValues({show: true}));
  await waitFor(() =>
    expect(view.container.querySelector('[name="late"]')).toBeInTheDocument()
  );
  expect(view.queryAllByText('Late error')).toHaveLength(1);
  expect(view.container.querySelector('.prismui-Form-restError')).toBeNull();
  act(() => form.setValues({show: false}));
  await waitFor(() =>
    expect(view.container.querySelector('[name="late"]')).toBeNull()
  );
  await waitFor(() =>
    expect(
      view.container.querySelector('.prismui-Form-restError')
    ).toHaveTextContent('Late error')
  );
  act(() => form.clearExternalErrors());
  expect(view.queryByText('Late error')).toBeNull();
});

afterEach(() => {
  cleanup();
  clearStoresCache();
});

it('keeps all summary errors when combination rules also target fields', async () => {
  let scope: any;
  const view = render(
    renderSchema(
      {
        type: 'form',
        name: 'combinationRules',
        body: [{type: 'input-text', name: 'name'}],
        rules: [
          {rule: 'false', message: 'Global rule failed'},
          {rule: 'false', name: 'name', message: 'Name rule failed'},
          {rule: 'false', name: 'missing', message: 'Unmatched rule failed'}
        ]
      },
      {
        scopeRef: (ref: any) => {
          scope = ref;
        }
      },
      makeEnv()
    )
  );
  const form = scope.getComponentByName('combinationRules');
  await waitFor(() =>
    expect(form.props.store.getItemsByName('name')).toHaveLength(1)
  );
  await act(async () => {
    await form.validate(false, false, false);
  });
  expect(Array.from(form.props.store.restError)).toEqual([
    'Global rule failed',
    'Unmatched rule failed'
  ]);
  expect(view.getByText('Name rule failed')).toBeInTheDocument();
  expect(view.getByText('Global rule failed')).toBeInTheDocument();
});

async function createForm(multiple = false) {
  let scope: any;
  const view = render(
    renderSchema(
      {
        type: 'form',
        name: 'errorsForm',
        body: [
          {type: 'input-text', name: 'name', id: 'name-id'},
          {
            type: 'combo',
            name: 'profiles',
            multiple,
            value: multiple ? [{email: ''}] : {email: ''},
            items: [{type: 'input-text', name: 'email'}]
          }
        ]
      },
      {scopeRef: (ref: any) => (scope = ref)},
      makeEnv()
    )
  );
  await waitFor(() =>
    expect(view.container.querySelector('[name="email"]')).toBeInTheDocument()
  );
  return {view, form: scope.getComponentByName('errorsForm')};
}

it.each([false, true])(
  'preserves structured errors for nested fields, multiple=%s',
  async multiple => {
    const {view, form} = await createForm(multiple);
    const path = multiple ? 'profiles[0].email' : 'profiles.email';
    act(() =>
      form.setErrors(
        {
          [path]: [
            {msg: 'Required email', rule: 'required'},
            {msg: 'Duplicate email', rule: 'unique'}
          ]
        },
        'external'
      )
    );
    expect(view.getByText('Required email')).toBeInTheDocument();
    expect(view.getByText('Duplicate email')).toBeInTheDocument();
    expect(
      view.container.querySelector('.has-error--required.has-error--unique')
    ).toBeInTheDocument();
    const combo = form.props.store.getItemsByName('profiles')[0].getSubStore();
    const item = combo.getItemsByName(multiple ? '0' : 'email')[0];
    const email = multiple ? item.getItemsByName('email')[0] : item;
    expect(email.errorData.map((error: any) => error.tag)).toEqual([
      'external',
      'external'
    ]);
  }
);

it('accepts reusable frozen error maps and readonly messages by id and name', async () => {
  const {form, view} = await createForm();
  const errors = Object.freeze({
    'name-id': Object.freeze(['Invalid name', 'Duplicate name'])
  });
  act(() => form.setErrors(errors));
  expect(view.getByText('Invalid name')).toBeInTheDocument();
  act(() => {
    form.clearErrors();
    form.setErrors(errors);
  });
  expect(view.getByText('Duplicate name')).toBeInTheDocument();
  expect(errors['name-id']).toEqual(['Invalid name', 'Duplicate name']);
});

it.each(['clearErrors', 'reset', 'clear'])(
  '%s clears unknown field errors and restores validity',
  async method => {
    const {form} = await createForm();
    const errors = {
      missing: [
        {msg: 'Unknown required', rule: 'required'},
        'Unknown duplicate'
      ]
    };
    act(() => form.setErrors(errors));
    expect(Array.from(form.props.store.restError)).toEqual([
      'Unknown required',
      'Unknown duplicate'
    ]);
    act(() => form.props.store[method]());
    expect(Array.from(form.props.store.restError)).toEqual([]);
    expect(form.props.store.valid).toBe(true);
    expect(errors.missing).toHaveLength(2);
  }
);

it('routes a removed combo row to the form summary', async () => {
  const {form} = await createForm(true);
  act(() => form.setErrors({'profiles[9].email': 'Removed row'}));
  expect(Array.from(form.props.store.restError)).toEqual(['Removed row']);
});
