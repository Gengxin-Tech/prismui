import React from 'react';
import {act, fireEvent, render} from '@testing-library/react';
import type {RegisterOptions, UseFormReturn} from 'react-hook-form';
import Form, {FormHandle} from '../src/components/Form';
import Combo from '../src/components/Combo';
import InputTable from '../src/components/InputTable';

it.each([
  ['profile.name', {profile: {name: ''}}],
  ['items.0.name', {items: [{name: ''}]}]
])('validates required fields at %s', async (name, value) => {
  const ref = React.createRef<FormHandle>();
  const submitted = jest.fn();
  const view = render(
    <Form ref={ref} value={value} onSubmit={submitted}>
      {methods => (
        <input {...methods.register(name as string, {required: 'Required'})} />
      )}
    </Form>
  );
  await act(async () => {
    await expect(ref.current!.submit()).resolves.toBe(false);
  });
  expect(submitted).not.toHaveBeenCalled();
  view.unmount();
});

it.each<[string, RegisterOptions, unknown, boolean]>([
  ['false', {validate: () => false}, 'invalid', false],
  ['named validator', {validate: {remote: () => 'Rejected'}}, 'invalid', false],
  [
    'sibling values',
    {validate: (value, values) => value === values.confirm},
    'valid',
    true
  ],
  ['required message', {required: 'Required'}, '', false],
  [
    'disabled required rule',
    {required: {value: false, message: 'Required'}},
    '',
    true
  ],
  [
    'pattern',
    {pattern: {value: /^good$/, message: 'Bad pattern'}},
    'bad',
    false
  ],
  ['numeric minimum', {min: {value: 2, message: 'Too small'}}, 1, false]
])('preserves %s validation semantics', async (_, rules, name, valid) => {
  const ref = React.createRef<FormHandle>();
  const submitted = jest.fn();
  let methods!: UseFormReturn;
  render(
    <Form ref={ref} value={{name, confirm: 'valid'}} onSubmit={submitted}>
      {form => {
        methods = form;
        void form.formState.errors;
        return <input {...form.register('name', rules)} />;
      }}
    </Form>
  );
  await act(async () => {
    const result = await ref.current!.submit();
    expect(Boolean(result)).toBe(valid);
  });
  expect(submitted).toHaveBeenCalledTimes(valid ? 1 : 0);
  if (typeof rules.required === 'string') {
    expect(methods.formState.errors.name?.message).toBe('Required');
  }
});

it.each(['combo', 'input-table'])(
  '%s immediately submits current values and preserves business ids',
  async kind => {
    const ref = React.createRef<FormHandle>();
    const submitted = jest.fn();
    let child!: UseFormReturn;
    render(
      <Form
        ref={ref}
        value={{items: [{id: 'business-42', name: 'original'}]}}
        onSubmit={submitted}
      >
        {parent => {
          const field = (methods: UseFormReturn) => {
            child = methods;
            return <input {...methods.register('name')} />;
          };
          return kind === 'combo' ? (
            <Combo name="items" control={parent.control} itemRender={field} />
          ) : (
            <InputTable
              name="items"
              control={parent.control}
              columns={[{tdRender: field}]}
            />
          );
        }}
      </Form>
    );
    act(() => child.setValue('name', 'latest'));
    await act(async () => {
      await ref.current!.submit();
    });
    expect(submitted).toHaveBeenCalledWith({
      items: [{id: 'business-42', name: 'latest'}]
    });
  }
);

it.each(['combo', 'input-table'])(
  '%s validates remaining rows after deleting the first and adding a row',
  async kind => {
    const ref = React.createRef<FormHandle>();
    const submitted = jest.fn();
    const view = render(
      <Form
        ref={ref}
        value={{items: [{name: 'removed'}, {name: ''}]}}
        onSubmit={submitted}
      >
        {parent => {
          const field = (methods: UseFormReturn) => (
            <input {...methods.register('name', {required: true})} />
          );
          return kind === 'combo' ? (
            <Combo
              name="items"
              control={parent.control}
              scaffold={{name: 'valid'}}
              itemRender={field}
            />
          ) : (
            <InputTable
              name="items"
              control={parent.control}
              scaffold={{name: 'valid'}}
              addable
              removable
              columns={[{tdRender: field}]}
            />
          );
        }}
      </Form>
    );
    fireEvent.click(
      view.container.querySelector(
        '[class*="Combo-delBtn"], [class*="Table-delBtn"]'
      )!
    );
    fireEvent.click(
      view.container.querySelector(
        '[class*="Combo-addBtn"], [class*="InputTable-toolbar"] button'
      )!
    );
    await act(async () => {
      await expect(ref.current!.submit()).resolves.toBe(false);
    });
    expect(submitted).not.toHaveBeenCalled();
  }
);

it.each(['combo', 'input-table'])(
  '%s runs child validation after a successful parent rule and uses the latest rule',
  async kind => {
    const ref = React.createRef<FormHandle>();
    const submitted = jest.fn();
    const latest = jest.fn(() => 'Latest rule failed');
    let child!: UseFormReturn;
    const form = (validate: () => string | boolean) => (
      <Form ref={ref} value={{items: [{name: ''}]}} onSubmit={submitted}>
        {parent => {
          const field = (methods: UseFormReturn) => {
            child = methods;
            return <input {...methods.register('name', {required: true})} />;
          };
          return kind === 'combo' ? (
            <Combo
              name="items"
              control={parent.control}
              rules={{validate}}
              itemRender={field}
            />
          ) : (
            <InputTable
              name="items"
              control={parent.control}
              rules={{validate}}
              columns={[{tdRender: field}]}
            />
          );
        }}
      </Form>
    );
    const view = render(form(() => true));
    await act(async () => {
      await expect(ref.current!.submit()).resolves.toBe(false);
    });
    act(() => child.setValue('name', 'valid'));
    view.rerender(form(latest));
    await act(async () => {
      await expect(ref.current!.submit()).resolves.toBe(false);
    });
    expect(latest).toHaveBeenCalled();
    expect(submitted).not.toHaveBeenCalled();
  }
);

it.each(['combo', 'input-table'])(
  '%s applies array limits to row counts',
  async kind => {
    const ref = React.createRef<FormHandle>();
    const form = (minLength: number) => (
      <Form ref={ref} value={{items: [{name: 'valid'}]}}>
        {parent =>
          kind === 'combo' ? (
            <Combo
              name="items"
              control={parent.control}
              minLength={minLength}
              maxLength={2}
              itemRender={() => null}
            />
          ) : (
            <InputTable
              name="items"
              control={parent.control}
              minLength={minLength}
              maxLength={2}
              columns={[]}
            />
          )
        }
      </Form>
    );
    const view = render(form(2));
    await act(async () => {
      await expect(ref.current!.submit()).resolves.toBe(false);
    });
    view.rerender(form(1));
    await act(async () => {
      await expect(ref.current!.submit()).resolves.toEqual({
        items: [{name: 'valid'}]
      });
    });
  }
);

it.each([null, undefined, 'Invalid form', new Error('Invalid form')])(
  'settles form validation after rejecting %s',
  async failure => {
    const ref = React.createRef<FormHandle>();
    let methods!: UseFormReturn;
    render(
      <Form
        ref={ref}
        translate={key => key}
        onValidate={async () => {
          throw failure;
        }}
      >
        {form => {
          methods = form;
          void form.formState.isSubmitting;
          return null;
        }}
      </Form>
    );
    await act(async () => {
      await expect(ref.current!.validate()).resolves.toBe(
        failure == null ? 'Form.validateFailed' : 'Invalid form'
      );
    });
    expect(methods.formState.isSubmitting).toBe(false);
  }
);

it.each(['native', 'automatic'])(
  'reports %s submission rejections in form state',
  async mode => {
    jest.useFakeTimers();
    let methods!: UseFormReturn;
    const failure = new Error('Save failed');
    const view = render(
      <Form
        autoSubmit={mode === 'automatic'}
        onSubmit={async () => {
          throw failure;
        }}
      >
        {form => {
          methods = form;
          void form.formState.errors;
          return <input {...form.register('name')} />;
        }}
      </Form>
    );
    await act(async () => {
      if (mode === 'automatic') {
        methods.setValue('name', 'edited');
        jest.advanceTimersByTime(300);
      } else fireEvent.submit(view.container.querySelector('form')!);
    });
    expect(methods.formState.errors.root?.submit?.message).toBe('Save failed');
    view.unmount();
    jest.useRealTimers();
  }
);
