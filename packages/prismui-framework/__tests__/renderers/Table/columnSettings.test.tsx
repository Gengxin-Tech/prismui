import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react';
import {clearStoresCache, render as renderSchema} from '../../../src';

afterEach(() => {
  clearStoresCache();
  localStorage.clear();
});

const schema = {
  type: 'table',
  columnsTogglable: true,
  resizable: true,
  persistKey: 'column-settings-ui',
  columns: [
    {name: 'a', label: 'A', width: 120},
    {name: 'b', label: 'B'},
    {name: 'c', label: 'C'},
    {name: 'secret', label: 'Secret', hidden: true},
    {name: 'operation', type: 'operation', label: 'Actions', fixed: 'right'}
  ],
  data: {items: [{a: 'a', b: 'b', c: 'c', secret: 'secret'}]}
};

function headers(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll('.prismui-Table-table > thead th')
  ).map(cell => cell.textContent);
}

function openSettings() {
  fireEvent.click(screen.getByRole('button', {name: '列设置'}));
  return within(screen.getByRole('dialog', {name: '列设置'}));
}

it('edits visibility, pinning and width in a draft, then applies and persists once', async () => {
  const {container} = render(renderSchema(schema));
  const panel = openSettings();
  fireEvent.click(panel.getByRole('checkbox', {name: '显示 A'}));
  fireEvent.click(panel.getByRole('button', {name: '固定 B 到左侧'}));
  fireEvent.change(panel.getByRole('spinbutton', {name: 'B列宽'}), {
    target: {value: '180'}
  });
  expect(headers(container)).toEqual(['A', 'B', 'C', 'Actions']);
  expect(localStorage.getItem(schema.persistKey)).toBeNull();
  fireEvent.click(panel.getByRole('button', {name: '确认'}));
  await waitFor(() =>
    expect(screen.queryByRole('dialog', {name: '列设置'})).toBeNull()
  );
  expect(headers(container)).toEqual(['B', 'C', 'Actions']);
  const saved = JSON.parse(localStorage.getItem(schema.persistKey)!);
  expect(saved.unToggledColumns).toContain('a');
  expect(saved.columnSettings).toContainEqual({
    key: 'b',
    fixed: 'left',
    width: 180
  });
  expect(container.querySelector('.prismui-Table-table th')).toHaveClass(
    'is-sticky-left'
  );
});

it('discards drafts on cancel and Escape, and supports keyboard sorting', async () => {
  const {container} = render(renderSchema(schema));
  let panel = openSettings();
  fireEvent.keyDown(panel.getByRole('button', {name: '移动 B'}), {
    key: 'ArrowUp'
  });
  fireEvent.click(panel.getByRole('button', {name: '取消'}));
  expect(headers(container)).toEqual(['A', 'B', 'C', 'Actions']);
  panel = openSettings();
  fireEvent.click(panel.getByRole('checkbox', {name: '显示 A'}));
  fireEvent.keyDown(panel.getByRole('button', {name: '移动 B'}), {
    key: 'Escape'
  });
  expect(headers(container)).toEqual(['A', 'B', 'C', 'Actions']);
  panel = openSettings();
  fireEvent.keyDown(panel.getByRole('button', {name: '移动 B'}), {
    key: 'ArrowUp'
  });
  fireEvent.click(panel.getByRole('button', {name: '确认'}));
  await waitFor(() =>
    expect(headers(container)).toEqual(['B', 'A', 'C', 'Actions'])
  );
});

it('enforces locked columns and fixed limits while allowing unpinning', () => {
  render(
    renderSchema({
      ...schema,
      type: 'crud',
      source: '${items}',
      headerToolbar: [{type: 'columns-toggler', maxFixedLeft: 1}]
    })
  );
  const panel = openSettings();
  expect(panel.getByRole('button', {name: '移动 Actions'})).toBeDisabled();
  expect(
    panel.getByRole('button', {name: '固定 Actions 到左侧'})
  ).toBeDisabled();
  fireEvent.click(panel.getByRole('button', {name: '固定 A 到左侧'}));
  expect(panel.getByRole('button', {name: '固定 B 到左侧'})).toBeDisabled();
  fireEvent.click(panel.getByRole('button', {name: '固定 A 到左侧'}));
  expect(panel.getByRole('button', {name: '固定 B 到左侧'})).not.toBeDisabled();
});

it('resets to schema defaults after confirmation', async () => {
  const confirm = jest.fn().mockResolvedValue(true);
  const {container} = render(renderSchema(schema, {}, {confirm}));
  let panel = openSettings();
  fireEvent.click(panel.getByRole('checkbox', {name: '显示 A'}));
  fireEvent.click(panel.getByRole('button', {name: '确认'}));
  await waitFor(() =>
    expect(headers(container)).toEqual(['B', 'C', 'Actions'])
  );
  panel = openSettings();
  fireEvent.click(panel.getByRole('button', {name: '恢复默认'}));
  await waitFor(() =>
    expect(headers(container)).toEqual(['A', 'B', 'C', 'Actions'])
  );
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem(schema.persistKey)).toBeNull();
});

it('does not commit an asynchronous event after canceling and reopening settings', async () => {
  let resolveEvent: () => void = () => {};
  const gate = new Promise<void>(resolve => (resolveEvent = resolve));
  render(
    renderSchema({
      ...schema,
      onEvent: {
        columnToggled: {
          actions: [{actionType: 'custom', args: {script: () => gate}}]
        }
      }
    })
  );
  let panel = openSettings();
  fireEvent.click(panel.getByRole('checkbox', {name: '显示 A'}));
  fireEvent.click(panel.getByRole('button', {name: '确认'}));
  fireEvent.click(panel.getByRole('button', {name: '取消'}));
  panel = openSettings();
  await act(async () => resolveEvent());
  expect(panel.getByRole('checkbox', {name: '显示 A'})).toBeChecked();
  expect(localStorage.getItem(schema.persistKey)).toBeNull();
});
