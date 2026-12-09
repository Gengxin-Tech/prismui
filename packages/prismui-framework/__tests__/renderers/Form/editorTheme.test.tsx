import React from 'react';
import {cleanup, render, screen, waitFor} from '@testing-library/react';
import {clearStoresCache, render as renderSchema} from '../../../src';
import type {IScopedContext} from 'prismui-core';
import type {FormRendererBase} from 'prismui-core/lib/renderers/Form';
import {makeEnv} from '../../helper';

jest.mock('prismui-ui/lib/components/Editor', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: ({editorTheme}: {editorTheme?: string}) =>
      React.createElement('output', {'aria-label': 'editor theme'}, editorTheme)
  };
});

afterEach(() => {
  cleanup();
  clearStoresCache();
});

it.each(['editor', 'js-editor', 'ts-editor', 'json-editor'])(
  '%s forwards a changed editorTheme after form initialization',
  async type => {
    let scope!: IScopedContext;
    const props = {scopeRef: (value: IScopedContext) => (scope = value)};
    const env = makeEnv();
    const schema = (editorTheme: string) => ({
      type: 'form',
      name: 'editor-theme-form',
      body: [{type, name: 'code', value: '{}', editorTheme}]
    });
    const view = render(renderSchema(schema('vs'), props, env));
    await waitFor(() => {
      const form = scope.getComponentByName(
        'editor-theme-form'
      ) as FormRendererBase;
      expect(form.props.store.inited).toBe(true);
    });
    expect(await screen.findByLabelText('editor theme')).toHaveTextContent(
      'vs'
    );

    view.rerender(renderSchema(schema('vs-dark'), props, env));

    await waitFor(() =>
      expect(screen.getByLabelText('editor theme')).toHaveTextContent('vs-dark')
    );
  }
);
