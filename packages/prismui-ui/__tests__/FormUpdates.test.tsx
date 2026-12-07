import React from 'react';
import {act, fireEvent, render, waitFor} from '@testing-library/react';
import Form, {FormHandle} from '../src/components/Form';
import Combo from '../src/components/Combo';
import InputTable from '../src/components/InputTable';
import type {UseFormReturn} from 'react-hook-form';

afterEach(() => jest.useRealTimers());

it('waits for asynchronous submission before resolving the imperative result', async () => {
  let finish: () => void = () => {};
  const waiting = new Promise<void>(resolve => {
    finish = resolve;
  });
  const ref = React.createRef<any>();
  const submitted = jest.fn(() => waiting);
  let formState: any;
  const view = render(
    <Form ref={ref} value={{name: 'pending'}} onSubmit={submitted}>
      {methods => {
        formState = methods.formState;
        void formState.isSubmitting;
        return null;
      }}
    </Form>
  );
  let result!: Promise<any>;
  const completed = jest.fn();
  await act(async () => {
    result = ref.current.submit();
    result.then(completed);
  });
  expect(submitted).toHaveBeenCalledWith({name: 'pending'});
  expect(completed).not.toHaveBeenCalled();
  expect(formState.isSubmitting).toBe(true);
  await act(async () => {
    finish();
    await result;
  });
  expect(completed).toHaveBeenCalledWith({name: 'pending'});
  expect(formState.isSubmitting).toBe(false);
  view.unmount();
});

it.each(['synchronous', 'asynchronous'])(
  'rejects the imperative result when the %s submission callback fails',
  async mode => {
    const failure = new Error(`${mode} submission failed`);
    const ref = React.createRef<FormHandle>();
    let methods!: UseFormReturn;
    const view = render(
      <Form
        ref={ref}
        onSubmit={() => {
          if (mode === 'asynchronous') return Promise.reject(failure);
          throw failure;
        }}
      >
        {form => {
          methods = form;
          void form.formState.isSubmitting;
          void form.formState.isSubmitSuccessful;
          return null;
        }}
      </Form>
    );

    await act(async () => {
      await expect(ref.current!.submit()).rejects.toBe(failure);
    });
    expect(methods.formState.isSubmitting).toBe(false);
    expect(methods.formState.isSubmitSuccessful).toBe(false);
    expect(methods.formState.submitCount).toBe(1);
    view.unmount();
  }
);

it.each(['throws', 'rejects', 'returns', 'rejects a legacy string'])(
  'completes submission and validation when a field validator %s',
  async mode => {
    const ref = React.createRef<FormHandle>();
    const submitted = jest.fn();
    let methods!: UseFormReturn;
    const view = render(
      <Form
        ref={ref}
        value={{name: 'invalid'}}
        onSubmit={submitted}
        translate={key => `translated ${key}`}
      >
        {form => {
          methods = form;
          void form.formState.isSubmitting;
          void form.formState.errors;
          form.register('name', {
            validate: () => {
              if (mode === 'returns') return 'Invalid field';
              if (mode === 'rejects')
                return Promise.reject(new Error('Invalid field'));
              if (mode === 'rejects a legacy string') {
                // eslint-disable-next-line prefer-promise-reject-errors -- External validators may reject with a legacy message.
                return Promise.reject('Invalid field');
              }
              throw new Error('Invalid field');
            }
          });
          return null;
        }}
      </Form>
    );

    await act(async () => {
      await expect(ref.current!.submit()).resolves.toBe(false);
    });
    expect(methods.formState.errors.name?.message).toBe('Invalid field');
    expect(methods.formState.isSubmitting).toBe(false);
    await act(async () => {
      await expect(ref.current!.validate()).resolves.toBe(
        'translated Form.validateFailed'
      );
    });
    expect(methods.formState.isSubmitting).toBe(false);
    expect(submitted).not.toHaveBeenCalled();
    view.unmount();
  }
);

it('preserves custom validation messages and validates without submitting', async () => {
  const ref = React.createRef<FormHandle>();
  const submitted = jest.fn();
  const onValidate = async () => {
    throw new Error('Invalid form');
  };
  const view = render(
    <Form ref={ref} onValidate={onValidate} onSubmit={submitted} />
  );
  await act(async () => {
    await expect(ref.current!.submit()).resolves.toBe('Invalid form');
    await expect(ref.current!.validate()).resolves.toBe('Invalid form');
  });
  view.rerender(<Form ref={ref} onSubmit={submitted} />);
  await act(async () => {
    await expect(ref.current!.validate()).resolves.toBe('');
  });
  expect(submitted).not.toHaveBeenCalled();
});

it.each(['combo', 'input-table'])(
  'completes nested %s validation after a field rejection',
  async kind => {
    const ref = React.createRef<FormHandle>();
    const submitted = jest.fn();
    let parent!: UseFormReturn;
    let child!: UseFormReturn;
    const renderField = (methods: UseFormReturn) => {
      child = methods;
      void methods.formState.isSubmitting;
      void methods.formState.errors;
      methods.register('name', {
        validate: async () => {
          throw new Error('Invalid nested field');
        }
      });
      return <span>Nested field</span>;
    };
    const view = render(
      <Form ref={ref} value={{items: [{name: 'invalid'}]}} onSubmit={submitted}>
        {methods => {
          parent = methods;
          void methods.formState.isSubmitting;
          return kind === 'combo' ? (
            <Combo
              name="items"
              control={methods.control}
              itemRender={renderField}
            />
          ) : (
            <InputTable
              name="items"
              control={methods.control}
              columns={[{title: 'Name', tdRender: renderField}]}
            />
          );
        }}
      </Form>
    );
    await act(async () => {
      await expect(ref.current!.submit()).resolves.toBe(false);
    });
    expect(child.formState.errors.name?.message).toBe('Invalid nested field');
    expect(child.formState.isSubmitting).toBe(false);
    expect(parent.formState.isSubmitting).toBe(false);
    expect(submitted).not.toHaveBeenCalled();
    view.unmount();
  }
);

it('updates optional callbacks and autoSubmit without changing hooks', () => {
  const ref = React.createRef<any>();
  const child = () => <span>Form content</span>;
  const view = render(<Form ref={ref}>{child}</Form>);
  view.rerender(
    <Form ref={ref} autoSubmit onChange={jest.fn()}>
      {child}
    </Form>
  );
  view.rerender(<Form ref={ref}>{child}</Form>);
  expect(view.getByText('Form content')).toBeInTheDocument();
});

it.each(['native', 'imperative'])(
  '%s submission invokes the latest callback',
  async mode => {
    const first = jest.fn();
    const latest = jest.fn();
    const ref = React.createRef<any>();
    const view = render(
      <Form ref={ref} onSubmit={first} value={{name: 'latest'}} />
    );
    view.rerender(
      <Form ref={ref} onSubmit={latest} value={{name: 'latest'}} />
    );
    if (mode === 'native')
      fireEvent.submit(view.container.querySelector('form')!);
    else
      await act(async () => {
        await ref.current.submit();
      });
    await waitFor(() => expect(latest).toHaveBeenCalledWith({name: 'latest'}));
    expect(first).not.toHaveBeenCalled();
  }
);

it('uses the latest change callback when controlled values change with it', async () => {
  const first = jest.fn();
  const latest = jest.fn();
  const view = render(<Form value={{name: 'first'}} onChange={first} />);
  first.mockClear();
  view.rerender(<Form value={{name: 'second'}} onChange={latest} />);
  await waitFor(() => expect(latest).toHaveBeenCalledWith({name: 'second'}));
  expect(first).not.toHaveBeenCalled();
});

it('keeps a queued automatic submission while replacing its callback', async () => {
  jest.useFakeTimers();
  let methods: any;
  const child = (form: any) => {
    methods = form;
    return null;
  };
  const first = jest.fn();
  const latest = jest.fn();
  const view = render(
    <Form autoSubmit onSubmit={first}>
      {child}
    </Form>
  );
  act(() => methods.setValue('name', 'pending'));
  view.rerender(
    <Form autoSubmit onSubmit={latest}>
      {child}
    </Form>
  );
  await act(async () => {
    jest.advanceTimersByTime(300);
  });
  expect(first).not.toHaveBeenCalled();
  expect(latest).toHaveBeenCalledTimes(1);
  expect(latest.mock.calls[0][0]).toEqual({name: 'pending'});
});

it.each(['disable', 'unmount'])(
  'cancels automatic submissions on %s',
  async mode => {
    jest.useFakeTimers();
    let methods: any;
    const child = (form: any) => {
      methods = form;
      return null;
    };
    const callback = jest.fn();
    const view = render(
      <Form autoSubmit onSubmit={callback}>
        {child}
      </Form>
    );
    act(() => methods.setValue('name', 'pending'));
    if (mode === 'unmount') view.unmount();
    else
      view.rerender(
        <Form autoSubmit={false} onSubmit={callback}>
          {child}
        </Form>
      );
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(callback).not.toHaveBeenCalled();
  }
);
