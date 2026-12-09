import React from 'react';
import {act, render} from '@testing-library/react';
import {addMiddleware, destroy, isAlive} from 'mobx-state-tree';
import Preview from '../src/component/Preview';
import {MainStore} from '../src/store/editor';
import {EditorManager} from '../src/manager';

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

function mountPreview() {
  const store = MainStore.create({theme: 'cxd'}, {});
  store.setSchema({type: 'page', body: []});
  const manager = new EditorManager(
    {theme: 'cxd', disableBultinPlugin: true},
    store
  );
  const ref = React.createRef<Preview>();
  const view = render(
    <Preview ref={ref} editable store={store} manager={manager} />
  );
  return {
    store,
    preview: ref.current!,
    dispose() {
      view.unmount();
      manager.dispose();
      if (isAlive(store)) {
        destroy(store);
      }
    }
  };
}

test('unmount cancels a queued preview frame before its store is destroyed', () => {
  const {preview, dispose} = mountPreview();
  const cancelFrame = jest.spyOn(window, 'cancelAnimationFrame');
  try {
    act(() => preview.handlePreviewViewChange());
    dispose();

    act(() => jest.runOnlyPendingTimers());
    expect(cancelFrame).toHaveBeenCalled();
  } finally {
    dispose();
    cancelFrame.mockRestore();
  }
});

test('preview changes before the next frame use one current highlight measurement', () => {
  const {preview, store, dispose} = mountPreview();
  const measured: string[] = [];
  const stop = addMiddleware(store, (call, next) => {
    if (call.name === 'calculateHighlightBox') {
      measured.push(call.name);
    }
    next(call);
  });
  try {
    act(() => {
      preview.handlePreviewViewChange();
      preview.handlePreviewViewChange();
      preview.handlePreviewViewChange();
      jest.advanceTimersByTime(16);
    });

    expect(measured).toEqual(['calculateHighlightBox']);
  } finally {
    stop();
    dispose();
  }
});

test('a late preview change after unmount cannot schedule more work', () => {
  const {preview, dispose} = mountPreview();
  dispose();
  const requestFrame = jest.spyOn(window, 'requestAnimationFrame');
  try {
    preview.handlePreviewViewChange();

    expect(requestFrame).not.toHaveBeenCalled();
    act(() => jest.runOnlyPendingTimers());
  } finally {
    requestFrame.mockRestore();
  }
});
