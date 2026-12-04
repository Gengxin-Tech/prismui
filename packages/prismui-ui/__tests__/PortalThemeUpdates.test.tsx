import React from 'react';
import {cleanup, render} from '@testing-library/react';
import {theme} from 'prismui-core';
import Modal from '../src/components/Modal';
import Drawer from '../src/components/Drawer';
import PopUp from '../src/components/PopUp';

beforeAll(() => theme('dark', {componentClassPrefix: 'prismui-'}));
afterEach(cleanup);

describe.each([
  ['Modal', Modal, {show: true, onHide: () => {}}, '[role="dialog"]'],
  ['Drawer', Drawer, {show: true, onHide: () => {}}, '[role="dialog"]'],
  ['PopUp', PopUp, {isShow: true}, '.prismui-PopUp']
])('%s theme updates', (_name, Component, props, selector) => {
  const Overlay = Component as React.ComponentType<any>;

  it('updates its own portal node when the theme changes', () => {
    const {rerender} = render(
      <Overlay {...props} theme="cxd">
        body
      </Overlay>
    );
    const node = document.body.querySelector(selector as string);
    expect(node).toHaveAttribute('data-prismui-theme', 'cxd');

    rerender(
      <Overlay {...props} theme="dark">
        body
      </Overlay>
    );
    expect(node).toHaveAttribute('data-prismui-theme', 'dark');
    expect(document.body).not.toHaveAttribute('data-prismui-theme');
  });

  it('follows the host scope without overwriting it', () => {
    const host = document.createElement('section');
    host.setAttribute('data-prismui-theme', 'dark');
    document.body.appendChild(host);
    const {rerender, unmount} = render(
      <Overlay {...props} theme="cxd" container={host}>
        body
      </Overlay>
    );
    expect(host.querySelector(selector as string)).toHaveAttribute(
      'data-prismui-theme',
      'dark'
    );
    host.setAttribute('data-prismui-theme', 'cxd');
    rerender(
      <Overlay {...props} theme="dark" container={host}>
        body
      </Overlay>
    );
    expect(host.querySelector(selector as string)).toHaveAttribute(
      'data-prismui-theme',
      'cxd'
    );
    expect(host).toHaveAttribute('data-prismui-theme', 'cxd');
    unmount();
    host.remove();
  });

  it('moves to the current container returned by a stable function', () => {
    const first = document.createElement('section');
    const last = document.createElement('section');
    first.dataset.prismuiTheme = 'dark';
    last.dataset.prismuiTheme = 'cxd';
    document.body.append(first, last);
    let current = first;
    const container = () => current;
    const view = render(
      <Overlay {...props} container={container}>
        body
      </Overlay>
    );
    expect(first.querySelector(selector as string)).toHaveAttribute(
      'data-prismui-theme',
      'dark'
    );
    current = last;
    view.rerender(
      <Overlay {...props} container={container}>
        updated body
      </Overlay>
    );
    expect(last.querySelector(selector as string)).toHaveAttribute(
      'data-prismui-theme',
      'cxd'
    );
    expect(first.querySelector(selector as string)).toBeNull();
    view.unmount();
    first.remove();
    last.remove();
  });
});
