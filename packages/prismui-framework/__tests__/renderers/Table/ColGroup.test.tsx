import React from 'react';
import {render} from '@testing-library/react';
import {ColGroup} from '../../../src/renderers/Table/ColGroup';

jest.mock('prismui-core', () => ({
  ...jest.requireActual('prismui-core'),
  isSafari: true
}));

it('updates fallback header widths when the column schema changes', () => {
  const store: any = {
    columns: [],
    columnWidthReady: false,
    tableLayout: 'auto',
    initTableWidth: jest.fn(),
    syncTableWidth: jest.fn()
  };
  const table = (widths: number[]) => {
    store.columns = widths.map((width, index) => ({
      id: String(index),
      index,
      pristine: {width}
    }));
    return (
      <table>
        <ColGroup columns={store.columns} store={store} />
        <thead>
          <tr>
            {store.columns.map((column: any) => (
              <th key={column.id} data-index={column.index}>
                Column {column.index}
              </th>
            ))}
          </tr>
        </thead>
      </table>
    );
  };
  const view = render(table([100, 200]));
  expect(view.getByText('Column 0')).toHaveStyle({width: '100px'});
  view.rerender(table([150, 200]));
  expect(view.getByText('Column 0')).toHaveStyle({
    width: '150px',
    minWidth: '150px'
  });
  view.rerender(table([150]));
  expect(view.queryByText('Column 1')).not.toBeInTheDocument();
  expect(view.getByText('Column 0')).toHaveStyle({width: '150px'});
});
