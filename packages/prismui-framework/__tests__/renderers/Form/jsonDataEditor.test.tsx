import React from 'react';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {
  clearStoresCache,
  registerFormItem,
  unRegisterRenderer,
  render as renderSchema
} from '../../../src';
import JsonDataEditorControl from '../../../src/renderers/Form/JsonDataEditor';
import {
  setupIntersectionMocking,
  resetIntersectionMocking
} from 'react-intersection-observer/test-utils';

beforeEach(() => setupIntersectionMocking(jest.fn));
afterEach(() => resetIntersectionMocking());

jest.mock('prismui-ui/lib/components/Editor', () => {
  const React = jest.requireActual('react');
  return {
    __esModule: true,
    default: function TestEditor(props: any) {
      return React.createElement('textarea', {
        'aria-label': 'JSON editor',
        'value': props.value || '',
        'readOnly': props.disabled || props.options?.readOnly,
        'onChange': (event: React.ChangeEvent<HTMLTextAreaElement>) =>
          props.onChange(event.currentTarget.value)
      });
    }
  };
});

afterEach(() => clearStoresCache());

function setup(control: object = {}, data = {json: {initial: true}} as object) {
  const onSubmit = jest.fn().mockReturnValue(false);
  const schema = {
    type: 'form',
    data,
    body: [
      {
        type: 'json-data-editor',
        name: 'json',
        changeImmediately: true,
        ...control
      }
    ],
    actions: [
      {type: 'submit', label: 'Submit'},
      {type: 'reset', label: 'Reset'}
    ]
  };
  const result = render(renderSchema(schema, {onSubmit}));
  return {...result, onSubmit, schema};
}

async function change(raw: string) {
  fireEvent.change(await screen.findByRole('textbox', {name: 'JSON editor'}), {
    target: {value: raw}
  });
  await act(async () => {});
}

it('submits structured values without adding an internal text field', async () => {
  const {onSubmit} = setup();
  await change('{"name":"new"}');
  fireEvent.click(screen.getByRole('button', {name: 'Submit'}));
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  expect(onSubmit.mock.calls[0][0]).toEqual({json: {name: 'new'}});
});

it('keeps invalid syntax as a draft and blocks submission', async () => {
  const {onSubmit} = setup();
  await change('{invalid');
  fireEvent.click(screen.getByRole('button', {name: 'Submit'}));
  await waitFor(() =>
    expect(screen.getAllByText('JSON 格式错误').length).toBeGreaterThan(0)
  );
  expect(onSubmit).not.toHaveBeenCalled();
  expect(screen.getByRole('textbox', {name: 'JSON editor'})).toHaveValue(
    '{invalid'
  );
  await change('{"fixed":true}');
  fireEvent.click(screen.getByRole('button', {name: 'Submit'}));
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  expect(onSubmit.mock.calls[0][0].json).toEqual({fixed: true});
});

it('awaits diagnostics from a derived JSON control and preserves base validation', async () => {
  const diagnose = jest.fn().mockResolvedValue('Host code error');
  class DiagnosedJsonControl extends JsonDataEditorControl {
    async validate(): Promise<string> {
      return (await super.validate()) || diagnose();
    }
  }
  const renderer = registerFormItem({
    type: 'diagnosed-json-test',
    component: DiagnosedJsonControl
  });
  try {
    const {onSubmit} = setup({type: 'diagnosed-json-test'});
    fireEvent.click(screen.getByRole('button', {name: 'Submit'}));
    await waitFor(() =>
      expect(screen.getAllByText('Host code error').length).toBeGreaterThan(0)
    );
    expect(onSubmit).not.toHaveBeenCalled();

    await change('{invalid');
    diagnose.mockClear();
    fireEvent.click(screen.getByRole('button', {name: 'Submit'}));
    await waitFor(() =>
      expect(screen.getAllByText('JSON 格式错误').length).toBeGreaterThan(0)
    );
    expect(diagnose).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();

    diagnose.mockResolvedValue('');
    await change('{"fixed":true}');
    fireEvent.click(screen.getByRole('button', {name: 'Submit'}));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(diagnose).toHaveBeenCalled();
    expect(onSubmit.mock.calls[0][0].json).toEqual({fixed: true});
  } finally {
    unRegisterRenderer(renderer);
  }
});

it('rejects prohibited types before changing the form value', async () => {
  const {onSubmit} = setup();
  await change('[1,2]');
  fireEvent.click(screen.getByRole('button', {name: 'Submit'}));
  await waitFor(() =>
    expect(screen.getAllByText('JSON 数据类型不允许').length).toBeGreaterThan(0)
  );
  expect(onSubmit).not.toHaveBeenCalled();
});

it.each([
  [['array'], '[1,2]', [1, 2]],
  ['number,boolean,null', '0', 0],
  [['boolean'], 'false', false],
  [['null'], 'null', null],
  [['string'], '"text"', 'text']
])('accepts allowed types %s', async (allowValueTypes, raw, expected) => {
  const {onSubmit} = setup({allowValueTypes});
  await change(raw as string);
  fireEvent.click(screen.getByRole('button', {name: 'Submit'}));
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  expect(onSubmit.mock.calls[0][0].json).toEqual(expected);
});

it('clears optional content and lets required validate empty input', async () => {
  const {onSubmit, rerender, schema} = setup();
  await change('  ');
  fireEvent.click(screen.getByRole('button', {name: 'Submit'}));
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  expect(onSubmit.mock.calls[0][0].json).toBeUndefined();
  onSubmit.mockClear();
  rerender(
    renderSchema(
      {...schema, body: [{...schema.body[0], required: true}]},
      {onSubmit}
    )
  );
  await change('');
  fireEvent.click(screen.getByRole('button', {name: 'Submit'}));
  await waitFor(() =>
    expect(screen.getAllByText('这是必填项').length).toBeGreaterThan(0)
  );
  expect(onSubmit).not.toHaveBeenCalled();
});

it('clears invalid drafts on reset even when the stored value is unchanged', async () => {
  const {onSubmit} = setup();
  await change('{invalid');
  fireEvent.click(screen.getByRole('button', {name: 'Reset'}));
  await waitFor(() =>
    expect(screen.getByRole('textbox', {name: 'JSON editor'})).toHaveValue(
      JSON.stringify({initial: true}, null, 2)
    )
  );
  fireEvent.click(screen.getByRole('button', {name: 'Submit'}));
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  expect(onSubmit.mock.calls[0][0].json).toEqual({initial: true});
});

it('clears invalid drafts and submits an empty value through Form clear-and-submit', async () => {
  const {onSubmit, rerender, schema} = setup();
  rerender(
    renderSchema(
      {
        ...schema,
        actions: [
          {type: 'button', actionType: 'clear-and-submit', label: 'Clear'}
        ]
      },
      {onSubmit}
    )
  );
  await change('{invalid');
  fireEvent.click(screen.getByRole('button', {name: 'Clear'}));
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  expect(onSubmit.mock.calls[0][0].json).toBeUndefined();
  expect(screen.getByRole('textbox', {name: 'JSON editor'})).toHaveValue('');
});

it('preserves an invalid draft when the parent echoes an equivalent value', async () => {
  const {rerender, schema, onSubmit} = setup();
  await change('{invalid');
  rerender(
    renderSchema({...schema, data: {json: {initial: true}}}, {onSubmit})
  );
  expect(screen.getByRole('textbox', {name: 'JSON editor'})).toHaveValue(
    '{invalid'
  );
});

it('validates required fields after clear-and-submit and supports structured resetValue', async () => {
  const {onSubmit, rerender, schema} = setup({required: true});
  rerender(
    renderSchema(
      {
        ...schema,
        actions: [
          {type: 'button', actionType: 'clear-and-submit', label: 'Clear'}
        ]
      },
      {onSubmit}
    )
  );
  await screen.findByRole('textbox', {name: 'JSON editor'});
  fireEvent.click(screen.getByRole('button', {name: 'Clear'}));
  await waitFor(() =>
    expect(screen.getAllByText('这是必填项').length).toBeGreaterThan(0)
  );
  expect(onSubmit).not.toHaveBeenCalled();
  rerender(
    renderSchema(
      {
        ...schema,
        body: [{...schema.body[0], resetValue: {default: true}}],
        actions: [
          {type: 'button', actionType: 'clear-and-submit', label: 'Clear'}
        ]
      },
      {onSubmit}
    )
  );
  fireEvent.click(screen.getByRole('button', {name: 'Clear'}));
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  expect(onSubmit.mock.calls[0][0].json).toEqual({default: true});
});

it('rebuilds drafts when a different record supplies a new value', async () => {
  const schema = {
    type: 'form',
    body: [{type: 'json-data-editor', name: 'json'}]
  };
  const {rerender} = render(
    renderSchema(schema, {data: {id: 1, json: {record: 1}}})
  );
  await change('{invalid');
  rerender(renderSchema(schema, {data: {id: 2, json: {record: 2}}}));
  await waitFor(() =>
    expect(screen.getByRole('textbox', {name: 'JSON editor'})).toHaveValue(
      JSON.stringify({record: 2}, null, 2)
    )
  );
});

it('does not apply an older accepted change after a newer edit', async () => {
  let release: () => void = () => {};
  const pending = new Promise<void>(resolve => (release = resolve));
  const {onSubmit} = setup({
    onEvent: {
      change: {
        actions: [
          {
            actionType: 'custom',
            args: {
              script: (_context: unknown, _doAction: unknown, event: any) =>
                event.data.value?.first ? pending : undefined
            }
          }
        ]
      }
    }
  });
  await change('{"first":true}');
  await change('{"last":true}');
  await act(async () => release());
  fireEvent.click(screen.getByRole('button', {name: 'Submit'}));
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  expect(onSubmit.mock.calls[0][0].json).toEqual({last: true});
});

it('waits for the current accepted change before submitting', async () => {
  let release: () => void = () => {};
  const pending = new Promise<void>(resolve => (release = resolve));
  const {onSubmit} = setup({
    onEvent: {
      change: {
        actions: [{actionType: 'custom', args: {script: () => pending}}]
      }
    }
  });
  await change('{"pending":true}');
  fireEvent.click(screen.getByRole('button', {name: 'Submit'}));
  await act(async () => {});
  expect(onSubmit).not.toHaveBeenCalled();
  await act(async () => release());
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  expect(onSubmit.mock.calls[0][0].json).toEqual({pending: true});
});

it.each(['readOnly', 'disabled', 'static'])(
  'renders %s content without emitting edits',
  async mode => {
    const {onSubmit} = setup({[mode]: true});
    if (mode === 'static') {
      expect(screen.queryByRole('textbox', {name: 'JSON editor'})).toBeNull();
      await waitFor(() => expect(screen.getByText(/initial/)).toBeInTheDocument());
    } else {
      const editor = await screen.findByRole('textbox', {name: 'JSON editor'});
      expect(editor).toHaveAttribute('readonly');
      await change('{"edited":true}');
    }
    fireEvent.click(screen.getByRole('button', {name: 'Submit'}));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].json).toEqual({initial: true});
  }
);
