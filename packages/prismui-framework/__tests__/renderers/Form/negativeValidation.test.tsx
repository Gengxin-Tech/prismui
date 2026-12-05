import React from 'react';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {clearStoresCache, render as renderSchema} from '../../../src';

afterEach(() => clearStoresCache());

it.each([
  ['notEquals', 'blocked'],
  ['notEqualsField', 'other'],
  ['notIn', 'blocked,root'],
  ['notMatchRegexp', '/blocked/i']
])(
  'blocks submission through the Form entry for %s',
  async (rule, parameter) => {
    const onSubmit = jest.fn();
    render(
      renderSchema(
        {
          type: 'form',
          data: {value: 'blocked', other: 'blocked'},
          body: [
            {
              type: 'input-text',
              name: 'value',
              validations: {[rule]: parameter},
              validationErrors: {[rule]: 'blocked by negative rule'}
            }
          ],
          actions: [{type: 'submit', label: 'Submit'}]
        },
        {onSubmit}
      )
    );
    fireEvent.click(screen.getByRole('button', {name: 'Submit'}));
    await waitFor(() =>
      expect(
        screen.getAllByText('blocked by negative rule').length
      ).toBeGreaterThan(0)
    );
    expect(onSubmit).not.toHaveBeenCalled();
  }
);
