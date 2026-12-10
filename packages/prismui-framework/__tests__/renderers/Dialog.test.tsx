import React from 'react';
import ReactDOM from 'react-dom';
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
  screen
} from '@testing-library/react';
import '../../src';
import {
  clearStoresCache,
  registerFormItem,
  unRegisterRenderer,
  render as amisRender
} from '../../src';
import type {FormControlProps} from 'prismui-core';
import {makeEnv as makeEnvRaw, replaceReactAriaIds, wait} from '../helper';
import {Drawer, Modal} from 'prismui-ui';
import rows from '../mockData/rows';
import type {RenderOptions} from '../../src';

afterEach(() => {
  cleanup();
  clearStoresCache();
  jest.useRealTimers();
});

/** 避免updateLocation里的console.error */
const makeEnv = (env?: Partial<RenderOptions>) =>
  makeEnvRaw({updateLocation: () => {}, ...env});

/**
 * https://github.com/baidu/amis/issues/1405
 *
 * 验证弹窗的 CRUD 中再次弹出一个 crud，里面的 crud 确认关闭，不会关闭外面的 crud
 */
test('1. Renderer:dialog inner crud close outter crud component', async () => {
  const {container, getByText} = render(
    amisRender(
      {
        type: 'page',
        body: {
          type: 'button',
          label: '第一层弹框',
          actionType: 'dialog',
          dialog: {
            title: '第一层弹框标题',
            body: [
              {
                type: 'button',
                label: '第二次弹框',
                actionType: 'dialog',
                dialog: {
                  title: '第二层弹框标题',
                  body: [
                    {
                      type: 'tpl',
                      tpl: '对你点击了',
                      inline: false
                    },
                    {
                      type: 'crud',
                      api: '',
                      columns: [
                        {
                          name: 'id',
                          label: 'ID',
                          type: 'text'
                        },
                        {
                          name: 'engine',
                          label: '渲染引擎',
                          type: 'text'
                        }
                      ]
                    },
                    {
                      type: 'button',
                      label: '按钮',
                      actionType: 'dialog',
                      dialog: {
                        title: '系统提示',
                        body: '对你点击了'
                      }
                    }
                  ],
                  actions: [
                    {
                      type: 'button',
                      label: '第二层确认',
                      actionType: 'submit'
                    }
                  ],
                  type: 'dialog'
                },
                size: 'md',
                level: 'primary'
              },
              {
                type: 'crud',
                api: '',
                columns: [
                  {
                    name: 'id',
                    label: 'ID',
                    type: 'text'
                  },
                  {
                    name: 'engine',
                    label: '渲染引擎',
                    type: 'text'
                  }
                ]
              }
            ],
            type: 'dialog'
          },
          size: 'md',
          level: 'primary'
        }
      },
      {},
      makeEnv({})
    )
  );

  // events
  fireEvent.click(getByText('第一层弹框'));
  await wait(200);

  expect(getByText('第二次弹框')).toBeInTheDocument();
  fireEvent.click(getByText('第二次弹框'));

  await wait(200);
  expect(getByText('第二层弹框标题')).toBeInTheDocument();

  expect(getByText('第二层确认')).toBeInTheDocument();
  fireEvent.click(getByText('第二层确认'));
  await wait(400);

  expect(getByText('第一层弹框标题')).toBeInTheDocument();
  // 还有第二次弹窗的按钮，说明第一层弹窗没有关闭
  expect(getByText('第二次弹框')).toBeInTheDocument();
});

/**
 * https://github.com/baidu/amis/issues/9149
 *
 * 验证弹窗内部的 动作是通用动作时是否能正确响应。
 *
 * 比如弹窗里面有个按钮是页面跳转，看是否执行了页面跳转
 */
test('2. Renderer:dialog inner component with common action', async () => {
  const jumpTo = jest.fn();
  const {container, getByText} = render(
    amisRender(
      {
        type: 'page',
        title: '表单页面',
        body: [
          {
            label: 'OpenADialog',
            type: 'button',
            actionType: 'dialog',
            level: 'primary',
            dialog: {
              body: {
                type: 'form',
                api: 'post:/api/smart_lvct_boards/excel',
                body: [
                  {
                    label: '下载Excel模板',
                    type: 'action',
                    level: 'success',
                    actionType: 'url',
                    url: '/api/filedown/zhuban'
                  }
                ]
              }
            }
          }
        ]
      },
      {},
      makeEnv({
        jumpTo
      })
    )
  );

  // events
  fireEvent.click(getByText('OpenADialog'));
  await wait(200);

  expect(getByText('下载Excel模板')).toBeInTheDocument();
  fireEvent.click(getByText('下载Excel模板'));
  await wait(400);

  expect(jumpTo).toBeCalledTimes(1);
  expect(jumpTo.mock.calls[0][0]).toBe('/api/filedown/zhuban');
});

test('Renderer:dialog applies theme scope to body portal dialog', async () => {
  const {getByText} = render(
    amisRender(
      {
        type: 'page',
        body: {
          type: 'button',
          label: 'Open scoped dialog',
          actionType: 'dialog',
          dialog: {
            title: 'Scoped dialog',
            body: 'dialog body'
          }
        }
      },
      {},
      makeEnv({})
    )
  );

  fireEvent.click(getByText('Open scoped dialog'));

  await waitFor(() => {
    expect(document.body.querySelector('[role="dialog"]')).toHaveAttribute(
      'data-prismui-theme',
      'cxd'
    );
  });
});

test('Renderer:dialog preserves custom modal container theme scope', async () => {
  const modalContainer = document.createElement('div');
  modalContainer.setAttribute('data-prismui-theme', 'dark');
  document.body.appendChild(modalContainer);

  const {getByText} = render(
    amisRender(
      {
        type: 'page',
        body: {
          type: 'button',
          label: 'Open custom scoped dialog',
          actionType: 'dialog',
          dialog: {
            title: 'Custom scoped dialog',
            body: 'dialog body'
          }
        }
      },
      {},
      makeEnv({
        getModalContainer: () => modalContainer
      })
    )
  );

  fireEvent.click(getByText('Open custom scoped dialog'));

  await waitFor(() => {
    expect(modalContainer.querySelector('[role="dialog"]')).toHaveAttribute(
      'data-prismui-theme',
      'dark'
    );
  });
});

test('Renderer:dialog does not fallback to body when custom modal container is unavailable', async () => {
  const {getByText} = render(
    amisRender(
      {
        type: 'page',
        body: {
          type: 'button',
          label: 'Open unavailable container dialog',
          actionType: 'dialog',
          dialog: {
            title: 'Unavailable dialog',
            body: 'dialog body'
          }
        }
      },
      {},
      makeEnv({
        getModalContainer: () => null as any
      })
    )
  );

  fireEvent.click(getByText('Open unavailable container dialog'));
  await wait(100);

  expect(document.body.querySelector('[role="dialog"]')).toBeNull();
});

test('Components:Modal exposes content DOM through contentDomRef', () => {
  const contentDomRef = React.createRef<HTMLDivElement>();

  render(
    <Modal show onHide={jest.fn()} contentDomRef={contentDomRef}>
      <div data-testid="modal-body">Modal body</div>
    </Modal>
  );

  expect(contentDomRef.current).toBeInTheDocument();
  expect(contentDomRef.current).toHaveClass(componentClass('Modal-content'));
  expect(contentDomRef.current).toContainElement(
    screen.getByTestId('modal-body')
  );
});

test('Components:Modal draggable uses content nodeRef instead of findDOMNode', () => {
  const findDOMNodeSpy = (ReactDOM as any).findDOMNode
    ? jest.spyOn(ReactDOM as any, 'findDOMNode')
    : null;

  render(
    <Modal show draggable onHide={jest.fn()}>
      <Modal.Header>Modal title</Modal.Header>
      <div data-testid="modal-body">Modal body</div>
    </Modal>
  );

  fireEvent.mouseDown(document.body.querySelector('.prismui-Modal-header')!, {
    button: 0,
    clientX: 10,
    clientY: 10
  });

  if (findDOMNodeSpy) {
    expect(findDOMNodeSpy).not.toHaveBeenCalled();
    findDOMNodeSpy.mockRestore();
  }
});

test('Components:Drawer exposes content DOM through contentDomRef', () => {
  const contentDomRef = React.createRef<HTMLDivElement>();

  render(
    <Drawer
      show
      position="left"
      size="md"
      container={document.body}
      onHide={jest.fn()}
      contentDomRef={contentDomRef}
    >
      <div data-testid="drawer-body">Drawer body</div>
    </Drawer>
  );

  expect(contentDomRef.current).toBeInTheDocument();
  expect(contentDomRef.current).toHaveClass(componentClass('Drawer-content'));
  expect(contentDomRef.current).toContainElement(
    screen.getByTestId('drawer-body')
  );
});

test('Components:Modal closes from stable root class on outside click', () => {
  const onHide = jest.fn();

  render(
    <Modal show closeOnOutside onHide={onHide}>
      <div>Modal body</div>
    </Modal>
  );

  const modal = document.body.querySelector('.prismui-Modal') as HTMLElement;
  expect(modal).toBeInTheDocument();
  expect(modal).toHaveClass(componentClass('Modal--1th'));

  fireEvent.mouseDown(modal, {button: 0});
  fireEvent.mouseUp(modal, {button: 0});

  expect(onHide).toHaveBeenCalledTimes(1);
});

test('Components:Drawer closes from stable overlay class on outside click', () => {
  const onHide = jest.fn();

  render(
    <Drawer
      show
      closeOnOutside
      overlay
      position="left"
      size="md"
      container={document.body}
      onHide={onHide}
    >
      <div>Drawer body</div>
    </Drawer>
  );

  const drawer = document.body.querySelector('.prismui-Drawer') as HTMLElement;
  const overlay = document.body.querySelector(
    '.prismui-Drawer-overlay'
  ) as HTMLElement;

  expect(drawer).toBeInTheDocument();
  expect(drawer).toHaveClass(componentClass('Drawer--left'));
  expect(drawer).toHaveClass(componentClass('Drawer--md'));
  expect(drawer).toHaveClass(componentClass('Modal--1th'));
  expect(overlay).toBeInTheDocument();

  fireEvent.mouseDown(overlay, {button: 0});
  fireEvent.mouseUp(overlay, {button: 0});

  expect(onHide).toHaveBeenCalledTimes(1);
});

function credentialDialogSchema(comboProps: Record<string, unknown> = {}) {
  return {
    type: 'dialog',
    title: 'Credentials',
    body: {
      type: 'form',
      api: 'post:/credentials',
      data: {
        bindings: [{username: 'initial-user', password: 'initial-pass'}]
      },
      body: [
        {
          type: 'combo',
          name: 'bindings',
          multiple: true,
          items: [
            {
              type: 'input-text',
              name: 'username',
              placeholder: 'Account',
              required: true
            },
            {type: 'input-password', name: 'password', placeholder: 'Secret'}
          ],
          ...comboProps
        }
      ]
    },
    actions: [
      {type: 'button', label: 'Cancel credentials', actionType: 'cancel'},
      {
        type: 'button',
        label: 'Save credentials',
        actionType: 'submit',
        close: false
      }
    ]
  };
}

async function setupPendingComboDialog(
  fetcher: RenderOptions['fetcher'],
  comboProps: Record<string, unknown> = {}
) {
  const view = render(
    amisRender(
      {
        type: 'page',
        body: {
          type: 'button',
          label: 'Edit credentials',
          actionType: 'dialog',
          dialog: credentialDialogSchema(comboProps)
        }
      },
      {},
      makeEnv({fetcher})
    )
  );
  fireEvent.click(view.getByText('Edit credentials'));
  const username = await view.findByPlaceholderText('Account');
  const password = view.getByPlaceholderText('Secret');
  const save = view.getByText('Save credentials');
  return {...view, username, password, save};
}

function registerPendingCredentialControl(beforeFlush: () => Promise<void>) {
  class PendingFlushControl extends React.Component<FormControlProps> {
    pendingValue = this.props.value;
    dirty = false;
    mounted = false;
    removeHook?: () => void;

    componentDidMount() {
      this.mounted = true;
      this.removeHook = this.props.addHook!(async () => {
        if (!this.dirty) return;
        await beforeFlush();
        if (this.mounted) {
          this.dirty = false;
          this.props.onChange(this.pendingValue, false, true);
        }
      }, 'flush');
    }

    componentWillUnmount() {
      this.mounted = false;
      this.removeHook?.();
    }

    render() {
      return (
        <input
          placeholder="Account"
          defaultValue={this.props.value}
          disabled={this.props.disabled}
          onChange={event => {
            this.pendingValue = event.target.value;
            this.dirty = true;
          }}
        />
      );
    }
  }
  return registerFormItem({
    type: 'pending-submit-flush',
    component: PendingFlushControl
  });
}

test('Renderer:dialog flushes pending combo edits before disabling submission', async () => {
  const fetcher = jest.fn().mockResolvedValue({data: {status: 0, data: {}}});
  const {username, password, save} = await setupPendingComboDialog(fetcher);

  fireEvent.change(username, {target: {value: 'edited-user'}});
  fireEvent.change(password, {target: {value: 'edited-pass'}});
  fireEvent.click(save);

  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  expect(fetcher.mock.calls[0][0].data.bindings).toEqual([
    {username: 'edited-user', password: 'edited-pass'}
  ]);
});

test('Renderer:dialog preserves pending combo values across an asynchronous flush', async () => {
  let releaseFlush!: () => void;
  const pendingFlush = new Promise<void>(resolve => (releaseFlush = resolve));
  const flushStarted = jest.fn().mockReturnValue(pendingFlush);
  const renderer = registerPendingCredentialControl(flushStarted);
  const fetcher = jest.fn().mockResolvedValue({data: {status: 0, data: {}}});
  try {
    const {username, password, save} = await setupPendingComboDialog(fetcher, {
      items: [
        {type: 'pending-submit-flush', name: 'username'},
        {type: 'input-password', name: 'password', placeholder: 'Secret'}
      ]
    });
    fireEvent.change(username, {target: {value: 'edited-user'}});
    fireEvent.change(password, {target: {value: 'edited-pass'}});
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(flushStarted).toHaveBeenCalledTimes(1));
    await act(async () => releaseFlush());
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    expect(flushStarted).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][0].data.bindings).toEqual([
      {username: 'edited-user', password: 'edited-pass'}
    ]);
  } finally {
    releaseFlush();
    cleanup();
    unRegisterRenderer(renderer);
  }
});

test.each(['resolve', 'reject'])(
  'Renderer:dialog ignores a cancelled flush that later %ss after reopening',
  async settlement => {
    let resolveFlush!: () => void;
    let rejectFlush!: (reason: Error) => void;
    const pendingFlush = new Promise<void>((resolve, reject) => {
      resolveFlush = resolve;
      rejectFlush = reject;
    });
    const flushStarted = jest
      .fn()
      .mockReturnValueOnce(pendingFlush)
      .mockResolvedValue(undefined);
    const renderer = registerPendingCredentialControl(flushStarted);
    const fetcher = jest.fn().mockResolvedValue({data: {status: 0, data: {}}});
    const schema = credentialDialogSchema({
      items: [
        {type: 'pending-submit-flush', name: 'username'},
        {type: 'input-password', name: 'password', placeholder: 'Secret'}
      ]
    });
    const env = makeEnv({fetcher});
    const dialog = (show: boolean) =>
      amisRender({...schema, show}, {onClose: jest.fn()}, env);
    const view = render(dialog(true));
    try {
      const username = await view.findByPlaceholderText('Account');
      fireEvent.change(username, {target: {value: 'cancelled-user'}});
      fireEvent.click(view.getByText('Save credentials'));
      await waitFor(() => expect(flushStarted).toHaveBeenCalledTimes(1));
      view.rerender(dialog(false));
      view.rerender(dialog(true));
      await act(async () => {
        if (settlement === 'resolve') resolveFlush();
        else rejectFlush(new Error('cancelled input refresh'));
      });
      expect(fetcher).not.toHaveBeenCalled();
      expect(
        view.queryByText('cancelled input refresh')
      ).not.toBeInTheDocument();
      const currentUsername = view.getByPlaceholderText('Account');
      expect(currentUsername).not.toBeDisabled();
      fireEvent.change(currentUsername, {target: {value: 'current-user'}});
      fireEvent.click(view.getByText('Save credentials'));
      await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
      expect(fetcher.mock.calls[0][0].data.bindings[0].username).toBe(
        'current-user'
      );
    } finally {
      resolveFlush();
      cleanup();
      unRegisterRenderer(renderer);
    }
  }
);

test('Renderer:dialog cancels a pending child flush from the footer', async () => {
  let releaseFlush!: () => void;
  const pendingFlush = new Promise<void>(resolve => (releaseFlush = resolve));
  const flushStarted = jest.fn().mockReturnValue(pendingFlush);
  const renderer = registerPendingCredentialControl(flushStarted);
  const fetcher = jest.fn().mockResolvedValue({data: {status: 0, data: {}}});
  try {
    const view = await setupPendingComboDialog(fetcher, {
      items: [
        {type: 'pending-submit-flush', name: 'username'},
        {type: 'input-password', name: 'password', placeholder: 'Secret'}
      ]
    });
    fireEvent.change(view.username, {target: {value: 'cancelled-user'}});
    fireEvent.click(view.save);
    await waitFor(() => expect(flushStarted).toHaveBeenCalledTimes(1));
    fireEvent.click(view.getByText('Cancel credentials'));
    await waitFor(() =>
      expect(view.queryByPlaceholderText('Account')).not.toBeInTheDocument()
    );
    await act(async () => releaseFlush());
    expect(fetcher).not.toHaveBeenCalled();
  } finally {
    releaseFlush();
    cleanup();
    unRegisterRenderer(renderer);
  }
});

test('Renderer:dialog stops a pending flush after unmounting', async () => {
  let releaseFlush!: () => void;
  const pendingFlush = new Promise<void>(resolve => (releaseFlush = resolve));
  const flushStarted = jest.fn().mockReturnValue(pendingFlush);
  const renderer = registerPendingCredentialControl(flushStarted);
  const fetcher = jest.fn().mockResolvedValue({data: {status: 0, data: {}}});
  try {
    const view = await setupPendingComboDialog(fetcher, {
      items: [
        {type: 'pending-submit-flush', name: 'username'},
        {type: 'input-password', name: 'password', placeholder: 'Secret'}
      ]
    });
    fireEvent.change(view.username, {target: {value: 'unmounted-user'}});
    fireEvent.click(view.save);
    await waitFor(() => expect(flushStarted).toHaveBeenCalledTimes(1));
    view.unmount();
    await act(async () => releaseFlush());
    expect(fetcher).not.toHaveBeenCalled();
  } finally {
    releaseFlush();
    cleanup();
    unRegisterRenderer(renderer);
  }
});

test('Renderer:dialog allows retry after an input flush rejects', async () => {
  const flush = jest
    .fn()
    .mockRejectedValueOnce(new Error('input refresh failed'))
    .mockResolvedValue(undefined);
  const renderer = registerPendingCredentialControl(flush);
  const fetcher = jest.fn().mockResolvedValue({data: {status: 0, data: {}}});
  try {
    const view = await setupPendingComboDialog(fetcher, {
      items: [
        {type: 'pending-submit-flush', name: 'username'},
        {type: 'input-password', name: 'password', placeholder: 'Secret'}
      ]
    });
    fireEvent.change(view.username, {target: {value: 'retry-after-flush'}});
    await act(async () => fireEvent.click(view.save));
    await view.findByText('input refresh failed');
    expect(fetcher).not.toHaveBeenCalled();
    await waitFor(() => expect(view.save.closest('button')).not.toBeDisabled());
    fireEvent.click(view.save);
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    expect(fetcher.mock.calls[0][0].data.bindings[0].username).toBe(
      'retry-after-flush'
    );
  } finally {
    cleanup();
    unRegisterRenderer(renderer);
  }
});

test.each(['disabled', 'readOnly'])(
  'Renderer:dialog retains explicit combo %s values on submission',
  async restriction => {
    const fetcher = jest.fn().mockResolvedValue({data: {status: 0, data: {}}});
    const {username, save} = await setupPendingComboDialog(
      fetcher,
      restriction === 'disabled'
        ? {disabled: true}
        : {
            items: [
              {
                type: 'input-text',
                name: 'username',
                placeholder: 'Account',
                readOnly: true
              },
              {
                type: 'input-password',
                name: 'password',
                placeholder: 'Secret',
                readOnly: true
              }
            ]
          }
    );
    if (restriction === 'disabled') {
      expect(username).toBeDisabled();
    } else {
      expect(username).toHaveAttribute('readonly');
    }
    fireEvent.click(save);
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    expect(fetcher.mock.calls[0][0].data.bindings).toEqual([
      {username: 'initial-user', password: 'initial-pass'}
    ]);
  }
);

test('Renderer:dialog allows corrected combo input after validation fails', async () => {
  const fetcher = jest.fn().mockResolvedValue({data: {status: 0, data: {}}});
  const {username, save} = await setupPendingComboDialog(fetcher);
  fireEvent.change(username, {target: {value: ''}});
  fireEvent.click(save);
  await waitFor(() =>
    expect(document.querySelector('.is-error')).toBeInTheDocument()
  );
  expect(fetcher).not.toHaveBeenCalled();
  await waitFor(() =>
    expect(document.querySelector('.prismui-Dialog-error')).toBeInTheDocument()
  );
  await waitFor(() => expect(save.closest('button')).not.toBeDisabled());
  const correctedInput = screen.getByPlaceholderText('Account');
  expect(correctedInput).not.toBeDisabled();
  fireEvent.change(correctedInput, {target: {value: 'corrected-user'}});
  fireEvent.click(screen.getByText('Save credentials'));
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  expect(fetcher.mock.calls[0][0].data.bindings[0].username).toBe(
    'corrected-user'
  );
});

test('Renderer:dialog releases submission after a rejected request for retry', async () => {
  const fetcher = jest
    .fn()
    .mockRejectedValueOnce(new Error('credentials rejected'))
    .mockResolvedValue({data: {status: 0, data: {}}});
  const {username, save, findAllByText} = await setupPendingComboDialog(
    fetcher
  );
  fireEvent.change(username, {target: {value: 'first-user'}});
  fireEvent.click(save);
  await findAllByText('credentials rejected');
  await waitFor(() => expect(username).not.toBeDisabled());
  fireEvent.change(username, {target: {value: 'retry-user'}});
  fireEvent.click(save);
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  expect(fetcher.mock.calls[1][0].data.bindings[0].username).toBe('retry-user');
});

test('Renderer:dialog submits only once while an asynchronous request is pending', async () => {
  let finishRequest!: (response: object) => void;
  const pendingRequest = new Promise<object>(
    resolve => (finishRequest = resolve)
  );
  const fetcher = jest.fn().mockReturnValue(pendingRequest);
  const {username, save} = await setupPendingComboDialog(fetcher);
  try {
    fireEvent.change(username, {target: {value: 'single-user'}});
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    expect(username).toBeDisabled();
    fireEvent.click(save);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await act(async () => finishRequest({data: {status: 0, data: {}}}));
    await waitFor(() => expect(username).not.toBeDisabled());
    expect(fetcher.mock.calls[0][0].data.bindings[0].username).toBe(
      'single-user'
    );
  } finally {
    finishRequest({data: {status: 0, data: {}}});
  }
});
