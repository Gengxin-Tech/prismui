import React from 'react';
import {render} from '@testing-library/react';
import Table from '../../../src/renderers/Table';
import {TableStore} from 'prismui-core';
import {render as renderSchema} from '../../../src';
import {makeEnv} from '../../helper';

function scrollTable(fixed?: 'left' | 'right') {
  const wrapper = document.createElement('div');
  const table = document.createElement('table');
  wrapper.appendChild(table);
  const store = TableStore.create({id: 'scroll', storeType: 'table'}, {});
  const instance = new Table(
    {store, columns: [{name: 'value', fixed}]} as any,
    {registerComponent() {}} as any
  );
  instance.table = table;
  const scroll = jest.spyOn(wrapper, 'scrollLeft', 'get').mockReturnValue(25);
  const width = jest.spyOn(wrapper, 'offsetWidth', 'get').mockReturnValue(100);
  const scrollWidth = jest
    .spyOn(table, 'scrollWidth', 'get')
    .mockReturnValue(250);
  return {instance, table, scroll, width, scrollWidth};
}

it('skips geometry reads for a table without fixed columns or an affixed header', () => {
  const {instance, scroll, width, scrollWidth} = scrollTable();
  instance.handleOutterScroll();
  expect(scroll).not.toHaveBeenCalled();
  expect(width).not.toHaveBeenCalled();
  expect(scrollWidth).not.toHaveBeenCalled();
});

it('synchronizes an affixed header', () => {
  const {instance} = scrollTable();
  const wrapper = document.createElement('div');
  instance.affixedTable = document.createElement('table');
  wrapper.appendChild(instance.affixedTable);
  instance.handleOutterScroll();
  expect(wrapper.scrollLeft).toBe(25);
});

it('maintains the fixed-column edge classes', () => {
  const {instance, table, scroll} = scrollTable('left');
  instance.handleOutterScroll();
  expect(table).toHaveClass('table-fixed-left', 'table-fixed-right');
  scroll.mockReturnValue(0);
  instance.handleOutterScroll();
  expect(table).not.toHaveClass('table-fixed-left');
  scroll.mockReturnValue(150);
  instance.handleOutterScroll();
  expect(table).not.toHaveClass('table-fixed-right');
});

it.each([
  [false, false, false],
  [true, false, true],
  [true, true, false],
  [false, true, false]
])(
  'emits ordinary width variables for affixHeader=%s autoFillHeight=%s only when consumed',
  (affixHeader, autoFillHeight, expected) => {
    const {container} = render(
      renderSchema(
        {
          type: 'table',
          affixHeader,
          autoFillHeight,
          columns: [{name: 'name'}],
          data: {items: [{name: 'row'}]}
        },
        {},
        makeEnv({})
      )
    );
    const table = container.querySelector(
      '[style*="--Table-thead-height"]'
    ) as HTMLElement;
    expect(
      Boolean(table.style.getPropertyValue('--Table-column-3-width'))
    ).toBe(expected);
  }
);
