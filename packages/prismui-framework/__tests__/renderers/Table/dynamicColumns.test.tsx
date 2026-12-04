import React from 'react';
import {render, waitFor} from '@testing-library/react';
import {createObject, render as renderSchema} from '../../../src';
import Cell from '../../../src/renderers/Table/Cell';
import {InlineFormItem} from '../../../src/renderers/QuickEdit';

function schema(column: any) {
  return {
    type: 'table',
    data: {items: [{label: 'Review row'}]},
    columns: [{name: 'label', label: 'Label', ...column}]
  };
}

it('adds, updates and removes column tracking expressions without losing the table', async () => {
  const view = render(renderSchema(schema({})));
  await view.findByText('Review row');
  for (const column of [
    {trackExpression: '${label}'},
    {trackExpression: '${label}', style: {color: 'blue'}},
    {style: {color: 'red'}}
  ]) {
    view.rerender(renderSchema(schema(column)));
    await waitFor(() =>
      expect(view.getByText('Review row').closest('td')).toBeInTheDocument()
    );
  }
  expect(view.getByText('Review row').closest('td')).toHaveStyle({
    color: 'red'
  });
});

it('switches a merged cell between hidden and visible rows', () => {
  const column: any = {
    name: 'label',
    pristine: {name: 'label', type: 'text'}
  };
  const props: any = {
    column,
    props: {},
    store: {filteredColumns: [column], getStickyStyles: () => [{}, '']},
    classnames: (...names: string[]) => names.join(' '),
    render: (_region: string, _schema: unknown, {data}: any) => (
      <td>{data.label}</td>
    )
  };
  const table = (rowSpan: number) => (
    <table>
      <tbody>
        <tr>
          <Cell
            {...props}
            item={{locals: {label: 'Merged row'}, rowSpans: {label: rowSpan}}}
          />
        </tr>
      </tbody>
    </table>
  );
  const view = render(table(1));
  view.rerender(table(0));
  expect(view.queryByText('Merged row')).not.toBeInTheDocument();
  view.rerender(table(1));
  expect(view.getByText('Merged row')).toBeInTheDocument();
});

it('synchronizes quick-edit values when super data access is enabled', () => {
  const first = jest.fn();
  const latest = jest.fn();
  const props: any = {
    name: 'label',
    data: createObject({label: 'Inherited value'}, {}),
    render: () => <span>Quick edit</span>
  };
  const view = render(
    <InlineFormItem {...props} canAccessSuperData={false} onChange={first} />
  );
  expect(first).not.toHaveBeenCalled();
  view.rerender(
    <InlineFormItem {...props} canAccessSuperData onChange={latest} />
  );
  expect(latest).toHaveBeenCalledWith('Inherited value');
  view.rerender(
    <InlineFormItem {...props} canAccessSuperData={false} onChange={latest} />
  );
  expect(latest).toHaveBeenCalledTimes(1);
});
