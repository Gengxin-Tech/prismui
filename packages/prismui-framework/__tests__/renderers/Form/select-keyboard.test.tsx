import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {clearStoresCache, render as renderSchema} from '../../../src';
import {makeEnv} from '../../helper';

afterEach(() => clearStoresCache());

it.each([false, true])(
  'closes a searchable select on Escape and preserves its value with multiple=%s',
  async multiple => {
    const submitted = jest.fn();
    render(
      renderSchema(
        {
          type: 'form',
          data: {choice: 'a'},
          body: [
            {
              type: 'select',
              name: 'choice',
              searchable: true,
              multiple,
              options: [
                {label: 'Alpha', value: 'a'},
                {label: 'Beta', value: 'b'}
              ]
            }
          ],
          actions: [{type: 'submit', label: 'Submit'}]
        },
        {onSubmit: submitted},
        makeEnv()
      )
    );
    fireEvent.click(screen.getByText('Alpha'));
    const search = await screen.findByPlaceholderText('搜索');
    fireEvent.change(search, {target: {value: 'Beta'}});
    await waitFor(() =>
      expect(document.querySelectorAll('.prismui-Select-option')).toHaveLength(
        1
      )
    );
    fireEvent.keyDown(search, {key: 'Escape', keyCode: 27});
    await waitFor(() =>
      expect(document.querySelector('.prismui-Select-menu')).toBeNull()
    );
    fireEvent.click(screen.getByText('Submit'));
    await waitFor(() => expect(submitted).toHaveBeenCalled());
    expect(submitted.mock.calls[0][0].choice).toBe('a');
  }
);
