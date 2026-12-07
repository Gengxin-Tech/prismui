import React from 'react';
import {render} from '@testing-library/react';
import {destroy} from 'mobx-state-tree';
import {RegionWrapper} from '../src/component/RegionWrapper';
import {
  EditorNode,
  EditorNodeContext,
  getEditorNodeFacade
} from '../src/store/node';
import type {RegionWrapperProps} from '../src/component/RegionWrapper';
import type {EditorManager} from '../src/manager';
import type {EditorStoreType} from '../src/store/editor';

it('keeps nested form and root region markers on their own DOM containers', () => {
  const root = EditorNode.create({
    id: 'root',
    type: 'root',
    label: 'Root',
    path: ''
  });
  const form = root.addChild({
    id: 'form',
    type: 'form',
    label: 'Form',
    path: 'body'
  });
  const regionProps = {
    name: 'body',
    label: 'Body',
    regionConfig: {key: 'body', label: 'Body'},
    manager: {} as EditorManager,
    editorStore: {} as EditorStoreType
  } satisfies RegionWrapperProps;
  function FormBody(props: {forwardedRef?: React.Ref<HTMLElement>}) {
    return (
      <EditorNodeContext.Provider value={getEditorNodeFacade(form)}>
        <form data-testid="form-body" noValidate>
          <RegionWrapper {...regionProps} forwardedRef={props.forwardedRef}>
            <div data-testid="field">Field</div>
          </RegionWrapper>
        </form>
      </EditorNodeContext.Provider>
    );
  }
  const view = render(
    <EditorNodeContext.Provider value={getEditorNodeFacade(root)}>
      <div data-testid="root-body">
        <RegionWrapper {...regionProps}>
          <FormBody />
        </RegionWrapper>
      </div>
    </EditorNodeContext.Provider>
  );
  try {
    expect(view.getByTestId('root-body')).toHaveAttribute(
      'data-region-host',
      'root'
    );
    expect(view.getByTestId('form-body')).toHaveAttribute(
      'data-region-host',
      'form'
    );
    expect(view.getByTestId('field').closest('[data-region-host]')).toBe(
      view.getByTestId('form-body')
    );
  } finally {
    view.unmount();
    destroy(root);
  }
});

it('honors an explicit region wrapper resolver', () => {
  const root = EditorNode.create({
    id: 'custom-root',
    type: 'root',
    label: 'Root',
    path: ''
  });
  const view = render(
    <EditorNodeContext.Provider value={getEditorNodeFacade(root)}>
      <section data-testid="host">
        <RegionWrapper
          name="body"
          label="Body"
          regionConfig={{key: 'body', label: 'Body'}}
          manager={{} as EditorManager}
          editorStore={{} as EditorStoreType}
          wrapperResolve={dom => dom}
        >
          <div data-testid="custom-wrapper">Field</div>
        </RegionWrapper>
      </section>
    </EditorNodeContext.Provider>
  );
  try {
    expect(view.getByTestId('custom-wrapper')).toHaveAttribute(
      'data-region-host',
      'custom-root'
    );
    expect(view.getByTestId('host')).not.toHaveAttribute('data-region-host');
  } finally {
    view.unmount();
    destroy(root);
  }
});
