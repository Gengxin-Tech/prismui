import React from 'react';
import {cleanup, render} from '@testing-library/react';
import {destroy} from 'mobx-state-tree';
import {BasePlugin} from '../src/plugin';
import {NodeWrapper} from '../src/component/NodeWrapper';
import {MainStore} from '../src/store/editor';

afterEach(cleanup);

it.each([false, true])(
  'marks a plugin placeholder with an existing DOM ref %s across updates',
  hasRef => {
    const store = MainStore.create({theme: 'cxd'}, {});
    store.setSchema({type: 'page', body: []});
    const id = store.schema.$$id;
    store.root.addChild({
      id,
      type: 'printing-button',
      label: 'Print',
      path: 'body/0'
    });
    const pluginRef = jest.fn();
    class PrintingPlugin extends BasePlugin {
      renderRenderer(props: any) {
        const placeholder: React.ReactElement<
          React.HTMLAttributes<HTMLDivElement> &
            React.RefAttributes<HTMLDivElement>
        > = this.renderPlaceholder(props.label, props.key, props.style);
        return hasRef
          ? React.cloneElement(placeholder, {ref: pluginRef})
          : placeholder;
      }
    }
    const plugin = new PrintingPlugin({store} as any);
    const props = {
      $$editor: {id, plugin, renderRenderer: plugin.renderRenderer},
      $schema: {},
      statusStore: {raw: {visibleState: {}}},
      label: 'Print · Configure template'
    } as any;
    const view = render(<NodeWrapper {...props} />);
    try {
      const placeholder = view.getByText(props.label).parentElement!;
      expect(placeholder.getAttribute('data-editor-id')).toBe(id);
      if (hasRef) expect(pluginRef).toHaveBeenCalledWith(placeholder);
      expect(store.getNodeById(id)).toBeDefined();
      view.rerender(<NodeWrapper {...props} label="Print · Invoice" />);
      expect(view.getByText('Print · Invoice').parentElement).toBe(placeholder);
      expect(placeholder.getAttribute('data-editor-id')).toBe(id);
      view.unmount();
      if (hasRef) expect(pluginRef).toHaveBeenLastCalledWith(null);
    } finally {
      view.unmount();
      destroy(store);
    }
  }
);
