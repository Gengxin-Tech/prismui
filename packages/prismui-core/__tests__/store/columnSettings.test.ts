import {destroy} from 'mobx-state-tree';
import {TableStore, ITableStore} from '../../src/store/table';

let table: ITableStore;

beforeEach(() => {
  localStorage.clear();
  table = TableStore.create({id: 'settings', storeType: 'table'}, {});
});

afterEach(() => destroy(table));

const columns = [
  {name: 'a', label: 'A', width: 120},
  {name: 'b', label: 'B'},
  {name: 'secret', label: 'Secret', hidden: true},
  {name: 'operation', type: 'operation', label: 'Actions', fixed: 'right'}
];

it('applies settings without losing hidden columns, renderer schemas or column identity', () => {
  table.update({columns, persistKey: 'settings'});
  const original = table.columns.slice();
  const a = table.columns.find(column => column.name === 'a')!;
  const b = table.columns.find(column => column.name === 'b')!;
  table.applyColumnSettings([
    {id: b.id, toggled: true, fixed: 'left', width: 180},
    {id: a.id, toggled: false, fixed: '', width: 130}
  ]);
  expect(table.columnsData.map(column => column.name)).toEqual([
    'b',
    'a',
    'operation'
  ]);
  expect(table.columns.find(column => column.name === 'secret')).toBe(
    original[5]
  );
  expect(table.columns.find(column => column.name === 'a')).toBe(a);
  expect(a.pristine).toEqual(columns[0]);
  expect(a.toggled).toBe(false);
  expect(a.width).toBe(130);
  expect(b.fixed).toBe('left');
  expect(b.width).toBe(180);
});

it('restores fixed and width settings together with legacy visibility and order', () => {
  table.update({columns, persistKey: 'settings'});
  const a = table.columnsData[0];
  const b = table.columnsData[1];
  table.applyColumnSettings([
    {id: b.id, toggled: true, fixed: 'left', width: 180},
    {id: a.id, toggled: false, fixed: '', width: 130}
  ]);
  table.persistSaveToggledColumns();
  const restored = TableStore.create({id: 'restored', storeType: 'table'}, {});
  try {
    restored.update({columns, persistKey: 'settings'});
    expect(restored.columnsData.map(column => column.name)).toEqual([
      'b',
      'a',
      'operation'
    ]);
    expect(restored.columnsData[0].fixed).toBe('left');
    expect(restored.columnsData[0].width).toBe(180);
    expect(restored.columnsData[1].toggled).toBe(false);
  } finally {
    destroy(restored);
  }
});

it('reads legacy records and resets all settings to current schema defaults', () => {
  localStorage.setItem(
    'settings',
    JSON.stringify({columnOrder: ['b', 'a'], unToggledColumns: ['a']})
  );
  table.update({columns, persistKey: 'settings'});
  expect(table.columnsData.map(column => column.name)).toEqual([
    'b',
    'a',
    'operation'
  ]);
  expect(table.columnsData[1].toggled).toBe(false);
  table.resetColumnSettings();
  expect(table.columnsData.map(column => column.name)).toEqual([
    'a',
    'b',
    'operation'
  ]);
  expect(table.columnsData[0].toggled).toBe(true);
  expect(table.columnsData[0].pristine.width).toBe(120);
  expect(table.columnsData[0].width).toBe(0);
  expect(localStorage.getItem('settings')).toBeNull();
});

it('keeps locked columns in place and ignores stale, repeated and invisible settings', () => {
  table.update({columns, persistKey: 'settings'});
  const [a, b, operation] = table.columnsData;
  const secret = table.columns.find(column => column.name === 'secret')!;
  table.applyColumnSettings([
    {id: operation.id, fixed: 'left', width: 160},
    {id: b.id, width: 180},
    {id: b.id, width: 999},
    {id: 'removed', width: 999},
    {id: secret.id, toggled: true, fixed: 'left'}
  ]);
  expect(table.columnsData.map(column => column.id)).toEqual([
    b.id,
    a.id,
    operation.id
  ]);
  expect(operation.fixed).toBe('right');
  expect(b.width).toBe(180);
  expect(secret.fixed).toBe('');
});

it('does not restore ambiguous fixed/width records or invalid persisted values', () => {
  localStorage.setItem(
    'settings',
    JSON.stringify({
      columnSettings: [
        {key: 'same', width: 500, fixed: 'left'},
        {key: 'unique', width: -10, fixed: 'invalid'}
      ]
    })
  );
  table.update({
    persistKey: 'settings',
    columns: [{name: 'same'}, {name: 'same'}, {name: 'unique'}]
  });
  expect(table.columnsData.map(column => column.width)).toEqual([0, 0, 0]);
  expect(table.columnsData.map(column => column.fixed)).toEqual(['', '', '']);
});

it('ignores malformed persistence on initialization', () => {
  localStorage.setItem('settings', '{invalid');
  expect(() => table.update({columns, persistKey: 'settings'})).not.toThrow();
});

it('preserves defaults for newly added columns when restoring an old record', () => {
  localStorage.setItem(
    'settings',
    JSON.stringify({columnOrder: ['a'], unToggledColumns: []})
  );
  table.update({
    persistKey: 'settings',
    columns: [{name: 'a'}, {name: 'new', toggled: false}]
  });
  expect(table.columnsData[0].toggled).toBe(true);
  expect(table.columnsData[1].toggled).toBe(false);
});

it('retains user widths when measuring columns again', () => {
  table.update({columns, persistKey: 'settings', tableLayout: 'fixed'});
  const a = table.columnsData[0];
  table.applyColumnSettings([{id: a.id, width: 240}]);
  const container = document.createElement('div');
  const element = document.createElement('table');
  element.innerHTML = `<thead><tr><th data-index="${a.index}">A</th></tr></thead><tbody></tbody>`;
  container.appendChild(element);
  document.body.appendChild(container);
  table.setTable(element);
  try {
    table.initTableWidth();
    expect(a.width).toBe(240);
  } finally {
    table.setTable(null);
    container.remove();
  }
});
