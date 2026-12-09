import React from 'react';
import {act, render} from '@testing-library/react';
import {onReactionError} from 'mobx';
import {addMiddleware, isAlive} from 'mobx-state-tree';
import {jest as timerJest} from '@jest/globals';
import {Editor, EditorManager} from '../src/index';

class ResizeObserverMock implements ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeAll(() => {
  if (!global.ResizeObserver) {
    global.ResizeObserver = ResizeObserverMock;
  }
});

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

test.each([
  [false, 0],
  [false, 100],
  [false, 350],
  [true, 0],
  [true, 100],
  [true, 350]
])(
  'editor releases preview subscriptions on disposal (StrictMode %s, delay %dms)',
  async (strictMode, delay) => {
    const reactionErrors: unknown[] = [];
    const stop = onReactionError(error => reactionErrors.push(error));
    let manager!: EditorManager;
    const editor = (
      <Editor
        value={{type: 'page', body: []}}
        onChange={() => {}}
        theme="cxd"
        onEditorMount={mounted => (manager = mounted)}
      />
    );
    const view = render(
      strictMode ? <React.StrictMode>{editor}</React.StrictMode> : editor
    );
    try {
      await act(() => timerJest.advanceTimersByTimeAsync(delay));
      expect(isAlive(manager.store)).toBe(true);

      view.unmount();
      await act(() => timerJest.advanceTimersByTimeAsync(500));

      expect(isAlive(manager.store)).toBe(false);
      expect(reactionErrors).toEqual([]);
    } finally {
      view.unmount();
      stop();
    }
  }
);

test('StrictMode preview continues observing highlighted nodes after remount', async () => {
  let manager!: EditorManager;
  const observedIds: string[][] = [];
  let stopObserving = () => {};
  const view = render(
    <React.StrictMode>
      <Editor
        value={{
          type: 'page',
          body: [
            {type: 'tpl', tpl: 'First field'},
            {type: 'tpl', tpl: 'Second field'}
          ]
        }}
        onChange={() => {}}
        theme="cxd"
        onEditorMount={mounted => (manager = mounted)}
      />
    </React.StrictMode>
  );
  try {
    await act(() => timerJest.advanceTimersByTimeAsync(350));
    const firstId = manager.store.schema.body[0].$$id;
    const secondId = manager.store.schema.body[1].$$id;
    stopObserving = addMiddleware(manager.store, (call, next) => {
      if (call.name === 'activeHighlightNodes') {
        observedIds.push(call.args[0]);
      }
      next(call);
    });

    act(() => {
      manager.store.setActiveId(firstId);
      manager.store.setHoverId(secondId);
    });

    expect(
      view.container.querySelector(`[data-hlbox-id="${firstId}"]`)
    ).toBeInTheDocument();
    expect(
      view.container.querySelector(`[data-hlbox-id="${secondId}"]`)
    ).toBeInTheDocument();
    expect(observedIds).toEqual([[firstId], [secondId, firstId]]);
  } finally {
    stopObserving();
    view.unmount();
    await act(() => timerJest.advanceTimersByTimeAsync(500));
  }
});
