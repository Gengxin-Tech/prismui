import React from 'react';
import classNames from 'classnames';
import {render} from '@testing-library/react';
import type {ClassNamesFn} from 'prismui-core';
import {Table} from '../src/components/table/index';
import {AutoFoldedList} from '../src/components/AutoFoldedList';
import {Layout} from '../src/components/Layout';

const cx: ClassNamesFn = (...values) =>
  classNames(...values)
    .split(/\s+/)
    .filter(Boolean)
    .flatMap(value =>
      /^[A-Z]/.test(value) ? [`prismui-${value}`, `cxd-${value}`] : [value]
    )
    .join(' ');

it('updates both table edge aliases for start, middle, end and non-overflow scroll positions', () => {
  const table = new Table({
    title: '',
    columns: [],
    dataSource: [],
    indentSize: 15,
    classnames: cx,
    classPrefix: 'prismui-',
    locale: 'en-US',
    translate: key => key
  });
  const root = document.createElement('div');
  table.tableDom.current = root;
  const scroll = document.createElement('div');
  Object.defineProperties(scroll, {
    scrollWidth: {configurable: true, value: 300},
    offsetWidth: {value: 100}
  });
  for (const [position, left, right] of [
    [0, false, true],
    [150, true, true],
    [200, true, false],
    [0, false, true]
  ] as const) {
    scroll.scrollLeft = position;
    table.updateTableDom(scroll);
    for (const prefix of ['prismui-', 'cxd-']) {
      expect(root.classList.contains(`${prefix}Table-ping-left`)).toBe(left);
      expect(root.classList.contains(`${prefix}Table-ping-right`)).toBe(right);
    }
  }
  Object.defineProperty(scroll, 'scrollWidth', {value: 100});
  table.updateTableDom(scroll);
  expect(root.className).toBe('');
});

it('adds and removes every folded-list class alias', () => {
  const tree = (enabled: boolean) => (
    <section data-testid="container">
      <AutoFoldedList
        items={[]}
        renderItem={() => null}
        enabled={enabled}
        classnames={cx}
        classPrefix="prismui-"
      />
    </section>
  );
  const view = render(tree(true));
  const container = view.getByTestId('container');
  expect(container).toHaveClass('prismui-AutoFoldedList', 'cxd-AutoFoldedList');
  view.rerender(tree(false));
  expect(container).not.toHaveClass('prismui-AutoFoldedList');
  expect(container).not.toHaveClass('cxd-AutoFoldedList');
  view.rerender(tree(true));
  expect(container).toHaveClass('prismui-AutoFoldedList', 'cxd-AutoFoldedList');
  view.rerender(<section data-testid="container">Other content</section>);
  expect(container).not.toHaveClass('prismui-AutoFoldedList');
  expect(container).not.toHaveClass('cxd-AutoFoldedList');
});

it('applies multiple layout body classes and cleans them up on replacement and unmount', () => {
  const original = document.body.className;
  const tree = (bodyClassName: string) => (
    <Layout
      classnames={cx}
      classPrefix="prismui-"
      bodyClassName={bodyClassName}
    />
  );
  try {
    const view = render(tree('layout-open  panel-open'));
    expect(document.body).toHaveClass('layout-open', 'panel-open');
    view.rerender(tree('other-layout'));
    expect(document.body).not.toHaveClass('layout-open');
    expect(document.body).not.toHaveClass('panel-open');
    expect(document.body).toHaveClass('other-layout');
    view.unmount();
    expect(document.body).not.toHaveClass('other-layout');
  } finally {
    document.body.className = original;
  }
});
