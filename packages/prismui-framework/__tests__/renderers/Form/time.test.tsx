import {fireEvent, render, waitFor} from '@testing-library/react';
import {clearStoresCache, render as renderSchema} from '../../../src';
import {makeEnv} from '../../helper';

afterEach(() => clearStoresCache());

it.each([
  ['input-time', 'HH:mm:ss', '12:34:56', '17:34:56'],
  [
    'input-datetime',
    'YYYY-MM-DD HH:mm:ss',
    '2026-12-07 12:34:56',
    '2026-12-07 17:34:56'
  ]
])(
  'selects hours through the %s time menu',
  async (type, format, value, expected) => {
    const changed = jest.fn();
    const view = render(
      renderSchema(
        {
          type: 'form',
          body: [
            {
              type,
              name: 'time',
              value,
              valueFormat: format,
              displayFormat: format,
              closeOnSelect: false
            }
          ],
          actions: []
        },
        {onChange: changed},
        makeEnv()
      )
    );
    fireEvent.click(view.container.querySelector('.prismui-DatePicker')!);
    await waitFor(() =>
      expect(
        document.querySelector('.prismui-CalendarInput-sugsHours')
      ).toBeInTheDocument()
    );
    const options = document.querySelectorAll(
      '.prismui-CalendarInput-sugsHours .prismui-CalendarInput-sugsItem'
    );
    const hour = Array.from(options).find(
      option => option.textContent === '17'
    );
    expect(hour).toBeDefined();
    fireEvent.click(hour!);
    const confirmations = document.querySelectorAll(
      '.prismui-TimeFooterWrapper .prismui-Button--primary, ' +
        '.prismui-DateRangePicker-actions .prismui-Button--primary'
    );
    expect(confirmations).toHaveLength(1);
    fireEvent.click(confirmations[0]);
    await waitFor(() => {
      const input = view.container.querySelector(
        '.prismui-DatePicker-input'
      ) as HTMLInputElement;
      expect(input.value).toBe(expected);
      expect(changed).toHaveBeenCalled();
      expect(changed.mock.calls[changed.mock.calls.length - 1][0].time).toBe(expected);
    });
  }
);
