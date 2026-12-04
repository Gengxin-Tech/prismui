import React from 'react';
import {act, fireEvent, render, waitFor} from '@testing-library/react';
import Form from '../src/components/Form';

afterEach(() => jest.useRealTimers());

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
