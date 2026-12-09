import React from 'react';
import {act, render} from '@testing-library/react';
import Editor, {Editor as EditorComponent} from '../src/components/Editor';
import * as monaco from 'monaco-editor';

jest.mock(
  'monaco-editor',
  () => ({
    editor: {
      setTheme: jest.fn(),
      create: jest.fn(() => {
        let disposed = false;
        const model = {dispose: jest.fn(), isDisposed: () => disposed};
        return {
          getModel: () => (disposed ? null : model),
          dispose: jest.fn(() => {
            disposed = true;
            model.dispose();
          }),
          onDidChangeModelContent: () => ({dispose: jest.fn()})
        };
      })
    },
    languages: {json: {jsonDefaults: {setDiagnosticsOptions: jest.fn()}}}
  }),
  {virtual: true}
);

test.each([false, true])(
  'one Monaco editor is owned per container (StrictMode %s)',
  async strictMode => {
    const create = jest.mocked(monaco.editor.create);
    create.mockClear();
    const editor = <Editor value="a {}" language="css" options={{}} />;
    const view = render(
      strictMode ? <React.StrictMode>{editor}</React.StrictMode> : editor
    );
    await act(async () => {});
    view.unmount();

    expect(create).toHaveBeenCalledTimes(1);
    create.mock.results.forEach(result =>
      expect(result.value.dispose).toHaveBeenCalledTimes(1)
    );
  }
);

test('an import that finishes after unmount cannot create a Monaco editor', async () => {
  const create = jest.mocked(monaco.editor.create);
  create.mockClear();
  const view = render(<Editor value="a {}" language="css" options={{}} />);
  view.unmount();

  await act(async () => {});

  expect(create).not.toHaveBeenCalled();
});

test('a model supplied by the editor factory is released after the editor', async () => {
  const model = {dispose: jest.fn(), isDisposed: () => false};
  const disposeEditor = jest.fn();
  const editorFactory = () => ({
    getModel: () => model,
    dispose: disposeEditor,
    onDidChangeModelContent: () => ({dispose: jest.fn()})
  });
  const view = render(
    <Editor
      value="a {}"
      language="css"
      options={{}}
      editorFactory={editorFactory}
    />
  );
  await act(async () => {});
  view.unmount();

  expect(disposeEditor).toHaveBeenCalledTimes(1);
  expect(model.dispose).toHaveBeenCalledTimes(1);
  expect(disposeEditor.mock.invocationCallOrder[0]).toBeLessThan(
    model.dispose.mock.invocationCallOrder[0]
  );
});

test('theme changes use the imported Monaco API without a window global', async () => {
  const setTheme = jest.mocked(monaco.editor.setTheme);
  setTheme.mockClear();
  const props = {value: 'a {}', language: 'css', options: {}};
  const view = render(<Editor {...props} editorTheme="vs" />);
  try {
    await act(async () => {});
    view.rerender(<Editor {...props} editorTheme="vs-dark" />);

    expect(setTheme).toHaveBeenCalledWith('vs-dark');
  } finally {
    view.unmount();
  }
});

test('the unmount callback receives the imported Monaco API', async () => {
  const willUnmount = jest.fn();
  const view = render(
    <Editor
      value="a {}"
      language="css"
      options={{}}
      editorWillUnmount={willUnmount}
    />
  );
  await act(async () => {});
  view.unmount();

  expect(willUnmount).toHaveBeenCalledTimes(1);
  expect(willUnmount.mock.calls[0][1]?.editor).toBe(monaco.editor);
});

test('a loaded editor can detach and reattach its container', async () => {
  const create = jest.mocked(monaco.editor.create);
  create.mockClear();
  let component!: EditorComponent;
  const loadMonaco = EditorComponent.prototype.loadMonaco;
  const load = jest
    .spyOn(EditorComponent.prototype, 'loadMonaco')
    .mockImplementation(function (this: EditorComponent) {
      component = this;
      loadMonaco.call(this);
    });
  const willUnmount = jest.fn();
  const view = render(
    <Editor
      value="a {}"
      language="css"
      options={{}}
      editorWillUnmount={willUnmount}
    />
  );
  try {
    await act(async () => {});
    const container = component.getDom();
    act(() => {
      component.wrapperRef(null);
      component.wrapperRef(container);
    });
    await act(async () => {});
    view.unmount();

    expect(create).toHaveBeenCalledTimes(2);
    expect(willUnmount).toHaveBeenCalledTimes(2);
    create.mock.results.forEach(result =>
      expect(result.value.dispose).toHaveBeenCalledTimes(1)
    );
  } finally {
    view.unmount();
    load.mockRestore();
  }
});
