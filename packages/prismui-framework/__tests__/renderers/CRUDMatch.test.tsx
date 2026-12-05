import {cleanup, render, waitFor} from '@testing-library/react';
import {destroy} from 'mobx-state-tree';
import {applyFilters, CRUDStore} from 'prismui-core';
import CRUD from '../../src/renderers/CRUD';
import {clearStoresCache, render as renderSchema} from '../../src';
import {makeEnv} from '../helper';

afterEach(() => {
  cleanup();
  clearStoresCache();
});

const items = [
  {id: 1, name: 'alpha'},
  {id: 2, name: 'beta'}
];
const matchBody =
  'return itemsRaw.filter(function(item) { return item.name === options.query.expectedName; });';
const matchFunction = (rows: any[], raw: any[], options: any) =>
  raw.filter(item => item.name === options.query.expectedName);

it.each([undefined, ''])(
  'uses builtin filtering when the match callback is %s',
  async matchFunc => {
    const store = CRUDStore.create({
      id: 'default-match',
      storeType: 'CRUDStore'
    });
    const crud = new CRUD({
      ...CRUD.defaultProps,
      store,
      pickerMode: true,
      options: items,
      columns: [{name: 'name'}],
      matchFunc,
      initFetch: false,
      syncLocation: false
    } as any);
    try {
      crud.handleFilterInit({name: 'beta'});
      expect(store.items.map(item => item.id)).toEqual([2]);
      await crud.search();
      expect(store.items.map(item => item.id)).toEqual([2]);
    } finally {
      crud.componentWillUnmount();
      destroy(store);
    }
  }
);

it.each(['string', 'function'])(
  'uses the %s match callback during picker initialization',
  kind => {
    const store = CRUDStore.create({
      id: 'match-picker',
      storeType: 'CRUDStore'
    });
    const crud = new CRUD({
      ...CRUD.defaultProps,
      store,
      pickerMode: true,
      options: items,
      columns: [{name: 'name'}],
      matchFunc: kind === 'string' ? matchBody : matchFunction,
      initFetch: false,
      syncLocation: false
    } as any);
    try {
      crud.handleFilterInit({expectedName: 'beta'});
      expect(store.items.map(item => item.id)).toEqual([2]);
    } finally {
      crud.componentWillUnmount();
      destroy(store);
    }
  }
);

it.each([
  ['string', false],
  ['function', false],
  ['string', true],
  ['function', true]
])(
  'uses the %s match callback during search with pickerMode=%s',
  async (kind, pickerMode) => {
    const store = CRUDStore.create({
      id: 'match-search',
      storeType: 'CRUDStore'
    });
    store.updateData({items});
    const crud = new CRUD({
      ...CRUD.defaultProps,
      store,
      pickerMode,
      options: items,
      source: pickerMode ? undefined : '${items}',
      data: {items},
      columns: [{name: 'name'}],
      matchFunc: kind === 'string' ? matchBody : matchFunction,
      syncLocation: false
    } as any);
    try {
      await crud.search({expectedName: 'beta'});
      expect(store.items.map(item => item.id)).toEqual([2]);
    } finally {
      crud.componentWillUnmount();
      destroy(store);
    }
  }
);

it.each(['string', 'function'])(
  'preserves the %s matcher when local source data updates',
  kind => {
    const store = CRUDStore.create({
      id: 'match-update',
      storeType: 'CRUDStore'
    });
    const previous = {
      ...CRUD.defaultProps,
      store,
      source: '${items}',
      data: {items: []},
      columns: [{name: 'name'}],
      matchFunc: kind === 'string' ? matchBody : matchFunction,
      syncLocation: false
    } as any;
    const crud = new CRUD({...previous, data: {items}});
    store.updateQuery({expectedName: 'beta'});
    try {
      crud.componentDidUpdate(previous);
      expect(store.items.map(item => item.id)).toEqual([2]);
    } finally {
      crud.componentWillUnmount();
      destroy(store);
    }
  }
);

it('supplies the documented matchSorter helper without mutating filter options', () => {
  const options = Object.freeze({
    query: {name: 'beta'},
    columns: [{name: 'name'}],
    matchFunc: (rows: any[], raw: any[], context: any) => {
      expect(rows).toBe(raw);
      return context.matchSorter(raw, context.query.name, {keys: ['name']});
    }
  });
  expect(applyFilters(items, options).map(item => item.id)).toEqual([2]);
  expect(options).not.toHaveProperty('matchSorter');
});

it('filters a public embedded Picker through its pickerSchema matchFunc', async () => {
  const view = render(
    renderSchema(
      {
        type: 'picker',
        name: 'model',
        embed: true,
        valueField: 'id',
        labelField: 'name',
        options: items,
        pickerSchema: {
          syncLocation: false,
          matchFunc: matchBody,
          defaultParams: {expectedName: 'beta'},
          columns: [{name: 'name', label: 'Name'}]
        }
      },
      {},
      makeEnv()
    )
  );
  await waitFor(() => expect(view.getByText('beta')).toBeInTheDocument());
  expect(view.queryByText('alpha')).not.toBeInTheDocument();
});
