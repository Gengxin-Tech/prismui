import React from 'react';
import {act, render, screen, waitFor} from '@testing-library/react';
import {clearStoresCache, render as renderSchema} from '../../src';

afterEach(() => clearStoresCache());

it.each(['dialog', 'drawer'])(
  'keeps %s cancelable while loading and discards a closed request',
  async type => {
    let resolve: (value: object) => void = () => {};
    const pending = new Promise<object>(done => (resolve = done));
    const lazySchema = jest.fn(() => pending);
    const schema = {
      type,
      show: true,
      confirm: true,
      title: 'Async schema',
      lazySchema
    };
    const {rerender} = render(renderSchema(schema));
    await waitFor(() => expect(lazySchema).toHaveBeenCalled());
    expect(screen.getByRole('button', {name: '取消'})).not.toBeDisabled();
    expect(screen.getByText('确认').closest('.prismui-Button')).toHaveClass(
      'is-disabled'
    );
    rerender(renderSchema({...schema, show: false}));
    await act(async () => resolve({body: {type: 'tpl', tpl: 'old result'}}));
    expect(screen.queryByText('old result')).toBeNull();
    const latest = () => ({body: {type: 'tpl', tpl: 'new result'}});
    rerender(renderSchema({...schema, lazySchema: latest}));
    await waitFor(() =>
      expect(screen.getByText('new result')).toBeInTheDocument()
    );
  }
);

it.each(['dialog', 'drawer'])(
  'shows a %s schema rejection and permits retrying',
  async type => {
    let reject: (error: Error) => void = () => {};
    const pending = new Promise<object>((resolve, fail) => (reject = fail));
    const lazySchema = jest.fn(() => pending);
    const schema = {
      type,
      show: true,
      confirm: true,
      title: 'Async schema',
      lazySchema
    };
    const {rerender} = render(renderSchema(schema));
    await waitFor(() => expect(lazySchema).toHaveBeenCalled());
    await act(async () => reject(new Error('schema failed')));
    expect(screen.getByText('schema failed')).toBeInTheDocument();
    expect(screen.getByRole('button', {name: '取消'})).not.toBeDisabled();
    const retry = () => ({body: {type: 'tpl', tpl: 'retry result'}});
    rerender(renderSchema({...schema, lazySchema: retry}));
    await waitFor(() =>
      expect(screen.getByText('retry result')).toBeInTheDocument()
    );
    expect(screen.queryByText('schema failed')).toBeNull();
  }
);
