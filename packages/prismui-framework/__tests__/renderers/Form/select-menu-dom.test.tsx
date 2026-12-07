import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {clearStoresCache, render as renderSchema} from '../../../src';
import type {IScopedContext} from 'prismui-core';
import {makeEnv} from '../../helper';

it('preserves menu template descendants while hover and focus update selection state', async () => {
  const env = makeEnv({session: 'select-menu-dom'});
  const submitted = jest.fn();
  let scope!: IScopedContext;
  const view = render(
    renderSchema(
      {
        type: 'form',
        name: 'menuDomForm',
        data: {
          models: [
            {title: 'Employee', fullName: 'example.Employee'},
            {title: 'Department', fullName: 'example.Department'}
          ]
        },
        body: [
          {
            type: 'select',
            name: 'model',
            searchable: true,
            source: '${models}',
            valueField: 'fullName',
            labelField: 'title',
            menuTpl: '${title} <span class="text-muted">(${fullName})</span>'
          }
        ],
        actions: [{type: 'submit', label: 'Submit'}]
      },
      {
        onSubmit: submitted,
        scopeRef: (value: IScopedContext) => (scope = value)
      },
      env
    )
  );
  try {
    fireEvent.click(screen.getByText('请选择'));
    await waitFor(() =>
      expect(document.querySelectorAll('.prismui-Select-option')).toHaveLength(
        2
      )
    );
    const option = document.querySelectorAll('.prismui-Select-option')[1];
    const template = option.querySelector('.text-muted')!;
    expect(template).toHaveTextContent('(example.Department)');
    fireEvent.mouseDown(template);
    fireEvent.mouseMove(option);
    await waitFor(() => expect(option).toHaveClass('is-highlight'));
    await act(async () => {});
    expect(option.querySelector('.text-muted') === template).toBe(true);
    expect(template.isConnected).toBe(true);
    fireEvent.mouseUp(template);
    await act(async () => {
      scope.getComponentByName('menuDomForm').receive!({unrelated: 'updated'});
    });
    expect(option.querySelector('.text-muted') === template).toBe(true);
    expect(template.isConnected).toBe(true);
    fireEvent.click(template);
    await waitFor(() =>
      expect(document.querySelector('.prismui-Select-menu')).toBeNull()
    );
    fireEvent.click(screen.getByText('Submit'));
    await waitFor(() => expect(submitted).toHaveBeenCalled());
    expect(submitted.mock.calls[0][0].model).toBe('example.Department');
  } finally {
    view.unmount();
    clearStoresCache(env.session);
  }
});
