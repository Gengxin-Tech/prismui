import React from 'react';
import {act, render, screen} from '@testing-library/react';
import {LazyComponent} from '../src/index';
import {LazyComponent as LazyComponentRenderer} from '../src/components/LazyComponent';

test.each([false, true])(
  'a visible lazy component completes loading (StrictMode %s)',
  async strictMode => {
    let finish!: (component: React.ElementType) => void;
    const pending = new Promise<React.ElementType>(resolve => {
      finish = resolve;
    });
    const component = (
      <LazyComponent defaultVisible getComponent={() => pending} />
    );
    render(
      strictMode ? <React.StrictMode>{component}</React.StrictMode> : component
    );

    await act(async () => finish(() => <div>Loaded component</div>));

    expect(screen.getByText('Loaded component')).toBeInTheDocument();
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
  }
);

test('a failed lazy load displays its error after StrictMode remount', async () => {
  render(
    <React.StrictMode>
      <LazyComponent
        defaultVisible
        getComponent={() => Promise.reject(new Error('Component load failed'))}
      />
    </React.StrictMode>
  );

  expect(
    await screen.findByText('Error: Component load failed')
  ).toBeInTheDocument();
  expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
});

test('a lazy load that finishes after unmount cannot update component state', async () => {
  let finish!: (component: React.ElementType) => void;
  const pending = new Promise<React.ElementType>(resolve => {
    finish = resolve;
  });
  const setState = jest.spyOn(LazyComponentRenderer.prototype, 'setState');
  const view = render(
    <LazyComponent defaultVisible getComponent={() => pending} />
  );
  view.unmount();
  setState.mockClear();
  try {
    await act(async () => finish(() => <div>Loaded component</div>));

    expect(setState).not.toHaveBeenCalled();
  } finally {
    setState.mockRestore();
  }
});
