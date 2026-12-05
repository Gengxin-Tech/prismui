import React from 'react';
import {act, fireEvent, render, waitFor} from '@testing-library/react';
import {destroy} from 'mobx-state-tree';
import {TableStore} from 'prismui-core';
import Table from '../../../src/renderers/Table';
import {clearStoresCache, render as renderSchema} from '../../../src';

afterEach(() => clearStoresCache());

it.each([false, undefined])(
  'retains a draft without saving for saveImmediately=%s',
  saveImmediately => {
    const store = TableStore.create({
      id: 'quick-change',
      storeType: 'TableStore'
    });
    store.initRows([{id: 1, name: 'before'}]);
    const onSave = jest.fn();
    const onItemChange = jest.fn();
    const host = {props: {onSave, onItemChange}, syncSelected: jest.fn()};
    try {
      Table.prototype.handleQuickChange.call(
        host as any,
        store.rows[0],
        {name: 'after'},
        saveImmediately
      );
      expect(store.rows[0].data.name).toBe('after');
      expect(store.rows[0].modified).toBe(true);
      expect(onItemChange).toHaveBeenCalledTimes(1);
      expect(host.syncSelected).toHaveBeenCalledTimes(1);
      expect(onSave).not.toHaveBeenCalled();
    } finally {
      destroy(store);
    }
  }
);

it.each([true, {api: '/save'}])(
  'preserves immediate save for %s',
  saveImmediately => {
    const store = TableStore.create({
      id: 'quick-save',
      storeType: 'TableStore'
    });
    store.initRows([{id: 1, name: 'before'}]);
    const onSave = jest.fn();
    const host = {props: {onSave}, syncSelected: jest.fn()};
    const options = {saveImmediately, resetOnFailed: true};
    try {
      Table.prototype.handleQuickChange.call(
        host as any,
        store.rows[0],
        {name: 'after'},
        saveImmediately,
        false,
        options
      );
      expect(onSave).toHaveBeenCalledTimes(1);
      expect(onSave.mock.calls[0][5]).toBe(options);
    } finally {
      destroy(store);
    }
  }
);

it('preserves the table-level immediate-save contract', () => {
  const store = TableStore.create({
    id: 'table-immediate-save',
    storeType: 'TableStore'
  });
  store.initRows([{id: 1, name: 'before'}]);
  const onSave = jest.fn();
  const host = {
    props: {onSave, saveImmediately: true},
    syncSelected: jest.fn()
  };
  try {
    Table.prototype.handleQuickChange.call(
      host as any,
      store.rows[0],
      {name: 'after'},
      false
    );
    expect(onSave).toHaveBeenCalledTimes(1);
  } finally {
    destroy(store);
  }
});

it('edits a CRUD inline draft without requiring a quick-save API', async () => {
  const alert = jest.fn();
  const fetcher = jest.fn();
  const view = render(
    renderSchema(
      {
        type: 'crud',
        syncLocation: false,
        data: {items: [{id: 1, enabled: false}]},
        columns: [
          {
            name: 'enabled',
            type: 'switch',
            quickEdit: {mode: 'inline', type: 'switch', saveImmediately: false}
          }
        ]
      },
      {},
      {session: 'crud-inline-draft', alert, fetcher}
    )
  );
  await act(async () => {});
  const input = view.container.querySelector(
    '.prismui-Switch input'
  ) as HTMLInputElement;
  expect(input).toBeTruthy();
  fireEvent.click(input);
  await waitFor(() => expect(input.checked).toBe(true));
  expect(alert).not.toHaveBeenCalled();
  expect(fetcher).not.toHaveBeenCalled();
  view.unmount();
});
