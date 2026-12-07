import React from 'react';
import {render} from '@testing-library/react';
import {
  clearStoresCache,
  registerRenderer,
  unRegisterRenderer,
  render as renderSchema
} from '../../src';
import Collapse from '../../src/renderers/Collapse';
import FieldSet from '../../src/renderers/Form/FieldSet';
import type {RendererProps} from 'prismui-core';
import {makeEnv} from '../helper';

it.each([
  ['collapse', '.prismui-Collapse'],
  ['fieldset', 'fieldset']
] as const)(
  '%s forwards a renderer DOM ref through updates and unmount',
  (type, selector) => {
    const onRef = jest.fn();
    // Editor wrappers inject the DOM ref into the renderer after schema resolution.
    class RootRefRenderer extends React.Component<RendererProps> {
      render() {
        return type === 'collapse' ? (
          <Collapse
            {...this.props}
            body={this.props.body}
            forwardedRef={onRef}
          />
        ) : (
          <FieldSet
            {...this.props}
            body={this.props.body}
            titlePosition={this.props.titlePosition ?? 'top'}
            forwardedRef={onRef}
          />
        );
      }
    }
    const renderer = registerRenderer({
      type: `root-ref-${type}`,
      component: RootRefRenderer
    });
    const env = makeEnv({session: `root-ref-${type}`});
    const schema = (title: string) => ({
      type: 'form',
      actions: [],
      wrapWithPanel: false,
      body: [
        {
          type: `root-ref-${type}`,
          title,
          header: title,
          body: [{type: 'input-text', name: 'field'}]
        }
      ]
    });
    const view = render(renderSchema(schema('Information'), {}, env));
    try {
      const root = view.container.querySelector(selector);
      expect(root).toBeInTheDocument();
      expect(onRef).toHaveBeenLastCalledWith(root);
      view.rerender(renderSchema(schema('Updated information'), {}, env));
      expect(view.container.querySelector(selector)).toBe(root);
      expect(onRef).toHaveBeenLastCalledWith(root);
      view.unmount();
      expect(onRef.mock.calls[onRef.mock.calls.length - 1][0]).toBeNull();
    } finally {
      view.unmount();
      clearStoresCache(env.session);
      unRegisterRenderer(renderer);
    }
  }
);
