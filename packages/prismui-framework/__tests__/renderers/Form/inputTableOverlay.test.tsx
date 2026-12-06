import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react';
import {
  clearStoresCache,
  registerRenderer,
  resolveRenderer,
  render as renderSchema
} from '../../../src';
import '../../../src/renderers/Form/Picker';
import {makeEnv} from '../../helper';

const rows = [
  {id: 1, name: 'Alpha'},
  {id: 2, name: 'Beta'}
];

afterEach(() => clearStoresCache());

function setup(control: any = {}, env: any = {}, initialRows: any[] = rows) {
  let scope: any;
  const onSubmit = jest.fn().mockReturnValue(false);
  const schema = {
    type: 'form',
    name: 'inputTableForm',
    data: {rows: initialRows},
    body: [
      {
        type: 'input-table',
        name: 'rows',
        addable: true,
        editable: true,
        removable: true,
        addMode: 'dialog',
        editMode: 'drawer',
        addBtnLabel: 'Add row',
        footerAddBtn: {label: 'Add row'},
        editBtnLabel: 'Edit row',
        columns: [
          {
            name: 'name',
            label: 'Name',
            quickEdit: {type: 'input-text', required: true}
          }
        ],
        ...control
      }
    ],
    actions: [
      {type: 'submit', label: 'Submit parent'},
      {type: 'reset', label: 'Reset parent'}
    ]
  };
  const options = makeEnv(env);
  const result = render(
    renderSchema(
      schema,
      {onSubmit, scopeRef: (ref: any) => (scope = ref)},
      options
    )
  );
  return {
    ...result,
    onSubmit,
    schema,
    options,
    getTable: () =>
      scope
        .getComponentByName('inputTableForm')
        .context.getComponentByName('rows')
  };
}

async function add() {
  const buttons = await screen.findAllByText('Add row');
  fireEvent.click(buttons[buttons.length - 1]);
  return await screen.findByRole('dialog');
}

async function edit(index = 0) {
  fireEvent.click((await screen.findAllByText('Edit row'))[index]);
  return await screen.findByRole('dialog');
}

async function input(dialog: HTMLElement, value: string) {
  fireEvent.change(within(dialog).getByRole('textbox'), {target: {value}});
  await act(async () => {});
}

async function confirm(dialog: HTMLElement) {
  fireEvent.click(within(dialog).getByText('确认'));
  await act(async () => {});
}

async function submitParent(onSubmit: jest.Mock) {
  fireEvent.click(screen.getByText('Submit parent'));
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  return onSubmit.mock.calls[onSubmit.mock.calls.length - 1][0].rows;
}

test('Dialog add keeps the draft private and commits one validated row', async () => {
  const {onSubmit} = setup();
  const dialog = await add();
  await confirm(dialog);
  expect(screen.getByRole('dialog')).toBeTruthy();
  expect(onSubmit).not.toHaveBeenCalled();
  await input(dialog, 'Gamma');
  await confirm(dialog);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(await submitParent(onSubmit)).toEqual([...rows, {name: 'Gamma'}]);
});

test('Drawer edit cancels without changing the row, then saves on reopen', async () => {
  const {onSubmit} = setup();
  let dialog = await edit();
  await input(dialog, 'Discard');
  fireEvent.click(within(dialog).getByText('取消'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(await submitParent(onSubmit)).toEqual(rows);
  dialog = await edit();
  expect(within(dialog).getByRole('textbox')).toHaveValue('Alpha');
  await input(dialog, 'Updated');
  await confirm(dialog);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(await submitParent(onSubmit)).toEqual([
    {id: 1, name: 'Updated'},
    rows[1]
  ]);
});

test('remote failure retains the draft and retry merges the response once', async () => {
  const fetcher = jest
    .fn()
    .mockResolvedValueOnce({ok: false, msg: 'Try again'})
    .mockResolvedValue({ok: true, data: {id: 3}});
  const {onSubmit} = setup({addApi: '/add'}, {fetcher});
  const dialog = await add();
  await input(dialog, 'Gamma');
  await confirm(dialog);
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  expect(within(dialog).getByRole('textbox')).toHaveValue('Gamma');
  await confirm(dialog);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(await submitParent(onSubmit)).toEqual([
    ...rows,
    {id: 3, name: 'Gamma'}
  ]);
});

test('reset cancels an in-flight save and prevents its late write', async () => {
  let resolve: (value: any) => void = () => {};
  const fetcher = jest
    .fn()
    .mockImplementation(() => new Promise(done => (resolve = done)));
  const {onSubmit} = setup({updateApi: '/update'}, {fetcher});
  const dialog = await edit();
  await input(dialog, 'Late');
  await confirm(dialog);
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByText('Reset parent'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await act(async () => resolve({ok: true, data: {name: 'Late'}}));
  expect(await submitParent(onSubmit)).toEqual(rows);
});

test('explicit empty controls and actions remain empty', async () => {
  setup({addControls: [], addDialog: {actions: []}});
  const dialog = await add();
  expect(within(dialog).queryByRole('textbox')).toBeNull();
  expect(within(dialog).queryByText('确认')).toBeNull();
  expect(within(dialog).queryByText('取消')).toBeNull();
});

test('quickEditOnUpdate false omits the column while configured controls take precedence', async () => {
  setup({
    columns: [{name: 'name', label: 'Name', quickEditOnUpdate: false}],
    addControls: [{type: 'input-text', name: 'custom', label: 'Custom'}]
  });
  let dialog = await edit();
  expect(within(dialog).queryByRole('textbox')).toBeNull();
  fireEvent.click(within(dialog).getByText('取消'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  dialog = await add();
  expect(within(dialog).getByRole('textbox')).toBeTruthy();
  expect(within(dialog).getByText('Custom')).toBeTruthy();
});

test.each(['add', 'edit'])(
  '%s derives a picker column as a picker control',
  async operation => {
    setup({
      columns: [
        {
          name: 'picker',
          type: 'picker',
          label: 'Picker',
          quickEdit: {source: '/api/options'}
        }
      ]
    });
    const dialog = await (operation === 'add' ? add() : edit());
    expect(dialog.querySelector('.prismui-PickerControl')).toBeTruthy();
  }
);

test('an explicit quickEdit type overrides the picker column type', async () => {
  setup({
    columns: [
      {
        name: 'picker',
        type: 'picker',
        label: 'Picker',
        quickEdit: {type: 'input-text'}
      }
    ]
  });
  const dialog = await add();
  expect(dialog.querySelector('.prismui-PickerControl')).toBeNull();
  expect(within(dialog).getByRole('textbox')).toBeTruthy();
});

test.each(['add', 'edit'])(
  '%s preserves a picker whose renderer name differs from its type',
  async operation => {
    const picker = resolveRenderer('', {type: 'picker'})!;
    const originalName = picker.name;
    registerRenderer({
      ...picker,
      name: 'CustomPicker',
      component: picker.Renderer,
      override: true
    });
    try {
      setup({
        columns: [
          {
            name: 'picker',
            type: 'picker',
            label: 'Picker',
            quickEdit: {source: '/api/options'}
          }
        ]
      });
      const dialog = await (operation === 'add' ? add() : edit());
      expect(dialog.querySelector('.prismui-PickerControl')).toBeTruthy();
    } finally {
      registerRenderer({
        ...picker,
        name: originalName,
        component: picker.Renderer,
        override: true
      });
    }
  }
);

test('explicit overlay mode still confirms when needConfirm is false', async () => {
  const {onSubmit} = setup({needConfirm: false});
  const dialog = await edit();
  await input(dialog, 'Updated');
  await confirm(dialog);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(await submitParent(onSubmit)).toEqual([
    {id: 1, name: 'Updated'},
    rows[1]
  ]);
});

test('duplicate confirm uses one request and one committed value', async () => {
  let resolve!: (value: any) => void;
  const fetcher = jest.fn(() => new Promise(done => (resolve = done)));
  const {onSubmit} = setup({addApi: '/add'}, {fetcher});
  const dialog = await add();
  await input(dialog, 'Gamma');
  const button = within(dialog).getByText('确认');
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  await act(async () => resolve({ok: true, data: {id: 3}}));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(await submitParent(onSubmit)).toEqual([
    ...rows,
    {id: 3, name: 'Gamma'}
  ]);
});

test('an asynchronous prevented add leaves the value and overlay untouched', async () => {
  const {onSubmit} = setup({
    onEvent: {
      add: {
        actions: [
          {
            actionType: 'custom',
            args: {
              script: async (_context: any, _doAction: any, event: any) => {
                await Promise.resolve();
                event.preventDefault();
              }
            }
          }
        ]
      }
    }
  });
  const buttons = await screen.findAllByText('Add row');
  fireEvent.click(buttons[buttons.length - 1]);
  await act(async () => {});
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(await submitParent(onSubmit)).toEqual(rows);
});

test('copy opens an isolated add form and preserves unedited row properties', async () => {
  const {onSubmit} = setup({copyable: true, copyBtnLabel: 'Copy row'});
  fireEvent.click((await screen.findAllByText('Copy row'))[0]);
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByRole('textbox')).toHaveValue('Alpha');
  await input(dialog, 'Copy');
  await confirm(dialog);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(await submitParent(onSubmit)).toEqual([
    rows[0],
    {id: 1, name: 'Copy'},
    rows[1]
  ]);
});

test('sorting the displayed table keeps edit ownership on the original row', async () => {
  const {onSubmit, container} = setup({
    columns: [{name: 'name', label: 'Name', sortable: true}]
  });
  const dialog = await edit();
  await input(dialog, 'Updated');
  const sorter =
    container.querySelector('.prismui-TableCell-sortBtn') ||
    container.querySelector('th[data-index="0"]');
  expect(sorter).toBeTruthy();
  fireEvent.click(sorter!);
  await confirm(dialog);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(await submitParent(onSubmit)).toEqual([
    {id: 1, name: 'Updated'},
    rows[1]
  ]);
});

test('a reset during the asynchronous edit event prevents the late overlay', async () => {
  let resolve!: () => void;
  const pending = new Promise<void>(done => (resolve = done));
  const {onSubmit} = setup({
    onEvent: {
      edit: {
        actions: [{actionType: 'custom', args: {script: async () => pending}}]
      }
    }
  });
  fireEvent.click((await screen.findAllByText('Edit row'))[0]);
  await act(async () => {});
  fireEvent.click(screen.getByText('Reset parent'));
  await act(async () => resolve());
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(await submitParent(onSubmit)).toEqual(rows);
});

test('child add resolves scaffold parent data and commits into children', async () => {
  const {onSubmit} = setup(
    {
      childrenAddable: true,
      subAddBtnLabel: 'Add child',
      scaffold: {parentId: '${parent.id}'}
    },
    {},
    [{id: 1, name: 'Alpha', children: []}]
  );
  fireEvent.click((await screen.findAllByText('Add child'))[0]);
  const dialog = await screen.findByRole('dialog');
  await input(dialog, 'Child');
  await confirm(dialog);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(await submitParent(onSubmit)).toEqual([
    {id: 1, name: 'Alpha', children: [{parentId: 1, name: 'Child'}]}
  ]);
});

test('update replaceData preserves its existing replacement contract', async () => {
  const fetcher = jest
    .fn()
    .mockResolvedValue({ok: true, data: {name: 'Server'}});
  const {onSubmit} = setup(
    {updateApi: {url: '/update', replaceData: true}},
    {fetcher}
  );
  const dialog = await edit();
  await input(dialog, 'Draft');
  await confirm(dialog);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(await submitParent(onSubmit)).toEqual([{name: 'Server'}, rows[1]]);
});

test('parent submit is blocked while the row draft is open', async () => {
  const {onSubmit} = setup();
  await add();
  fireEvent.click(screen.getByText('Submit parent'));
  await act(async () => {});
  expect(onSubmit).not.toHaveBeenCalled();
});

test('a concurrent value change during the asynchronous change event wins over the draft', async () => {
  let release!: () => void;
  const pending = new Promise<void>(done => (release = done));
  let entered = false;
  const {onSubmit, getTable} = setup({
    onEvent: {
      change: {
        actions: [
          {
            actionType: 'custom',
            args: {
              script: async () => {
                if (entered) return;
                entered = true;
                await pending;
              }
            }
          }
        ]
      }
    }
  });
  const dialog = await edit();
  await input(dialog, 'Draft');
  await confirm(dialog);
  await waitFor(() => expect(entered).toBe(true));
  const changed = [...getTable().state.items, {id: 3, name: 'Concurrent'}];
  await act(async () => {
    await getTable().setData(changed, true);
  });
  await act(async () => release());
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(await submitParent(onSubmit)).toEqual(changed);
});
