import {
  clearStoresCache,
  registerRenderer,
  unRegisterRenderer,
  RendererProps,
  defaultOptions
} from '../src/factory';
import {
  render as amisRender,
  hasAsyncRenderers as exportedHasAsyncRenderers
} from '../src';
import React from 'react';
import {render, fireEvent, waitFor} from '@testing-library/react';
import {makeEnv} from './helper';

test('default fetcher rejects with an Error when no implementation is configured', async () => {
  await expect(defaultOptions.fetcher!({url: '/api/data'})).rejects.toThrow(
    new Error('fetcher is required')
  );
});

test('factory unregistered Renderer', async () => {
  const {container, getByText} = render(
    amisRender({
      type: 'my-renderer',
      a: 23
    })
  );
  await waitFor(() => {
    expect(getByText('Error: 找不到对应的渲染器')).toBeInTheDocument();
  });
  expect(container).toMatchSnapshot();
});

test('factory custom not found!', async () => {
  const {container, getByText} = render(
    amisRender(
      {
        type: 'my-renderer',
        a: 23
      },
      {},
      makeEnv({
        loadRenderer: () => Promise.resolve(() => <div>Not Found</div>)
      })
    )
  );
  await waitFor(() => {
    expect(getByText('Not Found')).toBeInTheDocument();
  });
  expect(container).toMatchSnapshot(); // not found
});

test('factory custom not found 2!', async () => {
  const {container, getByText} = render(
    amisRender(
      {
        type: 'my-renderer',
        a: 23
      },
      {},
      makeEnv({
        loadRenderer: () => () => <div>Not Found</div>
      })
    )
  );
  await waitFor(() => {
    expect(getByText('Not Found')).toBeInTheDocument();
  });
  expect(container).toMatchSnapshot(); // not found
});

test('factory custom not found 3!', async () => {
  const {container, getByText} = render(
    amisRender(
      {
        type: 'my-renderer',
        a: 23
      },
      {},
      makeEnv({
        loadRenderer: () => <div>Not Found</div>
      })
    )
  );
  await waitFor(() => {
    expect(getByText('Not Found')).toBeInTheDocument();
  });
  expect(container).toMatchSnapshot(); // not found
});

test('factory load Renderer on need', async () => {
  const {container, getByText} = render(
    amisRender(
      {
        type: 'my-renderer2',
        a: 23
      },
      {},
      makeEnv({
        session: 'loadRenderer',
        loadRenderer: schema => {
          interface MyProps extends RendererProps {
            a?: number;
          }

          class MyComponent extends React.Component<MyProps> {
            render() {
              return <div>This is Custom Renderer2, a is {this.props.a}</div>;
            }
          }

          registerRenderer({
            component: MyComponent,
            test: /\bmy-renderer2$/
          });
        }
      })
    )
  );
  await waitFor(() => {
    expect(getByText('This is Custom Renderer2, a is 23')).toBeInTheDocument();
  });
  expect(container).toMatchSnapshot(); // not found
});

test('factory:registerRenderer', () => {
  interface MyProps extends RendererProps {
    a?: number;
  }

  class MyComponent extends React.Component<MyProps> {
    render() {
      return <div>This is Custom Renderer, a is {this.props.a}</div>;
    }
  }

  const renderer = registerRenderer({
    component: MyComponent,
    test: /\bmy-renderer$/
  });

  const {container} = render(
    amisRender({
      type: 'my-renderer',
      a: 23
    })
  );

  expect(container).toMatchSnapshot();
  unRegisterRenderer(renderer);
});

test('index exports hasAsyncRenderers at runtime', () => {
  expect(typeof exportedHasAsyncRenderers).toBe('function');
});

test('factory render works inside React.StrictMode', async () => {
  interface MyProps extends RendererProps {
    message?: string;
  }

  class MyComponent extends React.Component<MyProps> {
    render() {
      return <div>{this.props.message}</div>;
    }
  }

  const renderer = registerRenderer({
    component: MyComponent,
    test: /\bstrict-mode-renderer$/
  });

  try {
    const {getByText} = render(
      <React.StrictMode>
        {amisRender(
          {
            type: 'strict-mode-renderer',
            message: 'Strict mode render OK'
          },
          {},
          {session: 'strict-mode-renderer'}
        )}
      </React.StrictMode>
    );

    await waitFor(() => {
      expect(getByText('Strict mode render OK')).toBeInTheDocument();
    });
  } finally {
    unRegisterRenderer(renderer);
    clearStoresCache('strict-mode-renderer');
  }
});

test('factory store-backed render works inside React.StrictMode', async () => {
  interface MyProps extends RendererProps {
    message?: string;
  }

  class MyComponent extends React.Component<MyProps> {
    render() {
      return <div>{this.props.message}</div>;
    }
  }

  const renderer = registerRenderer({
    component: MyComponent,
    storeType: 'ServiceStore',
    test: /\bstrict-mode-store-renderer$/
  });

  try {
    const {getByText} = render(
      <React.StrictMode>
        {amisRender(
          {
            type: 'strict-mode-store-renderer',
            message: 'Strict mode store render OK'
          },
          {},
          {session: 'strict-mode-store-renderer'}
        )}
      </React.StrictMode>
    );

    await waitFor(() => {
      expect(getByText('Strict mode store render OK')).toBeInTheDocument();
    });
  } finally {
    unRegisterRenderer(renderer);
    clearStoresCache('strict-mode-store-renderer');
  }
});

// test('factory:definitions', async () => {
//   const {container, getByText} = render(
//     amisRender(
//       {
//         definitions: {
//           aa: {
//             type: 'text',
//             name: 'jack',
//             value: 'ref value',
//             remark: '通过<code>\\$ref</code>引入的组件'
//           },
//           bb: {
//             type: 'combo',
//             multiple: true,
//             multiLine: true,
//             remark: '<code>combo</code>中的子项引入自身，实现嵌套的效果',
//             controls: [
//               {
//                 label: 'combo 1',
//                 type: 'text',
//                 name: 'key'
//               },
//               {
//                 label: 'combo 2',
//                 name: 'value',
//                 $ref: 'aa'
//               },
//               {
//                 name: 'children',
//                 label: 'children',
//                 $ref: 'bb'
//               }
//             ]
//           }
//         },
//         type: 'page',
//         title: '引用',
//         body: [
//           {
//             type: 'form',
//             api: 'api/xxx',
//             actions: [],
//             controls: [
//               {
//                 label: 'text2',
//                 $ref: 'aa',
//                 name: 'ref1'
//               },
//               {
//                 label: 'combo',
//                 $ref: 'bb',
//                 name: 'ref2'
//               }
//             ]
//           }
//         ]
//       },
//       {},
//       makeEnv({})
//     )
//   );

//   await waitFor(() => {
//     expect(getByText('新增')).toBeInTheDocument();
//   });
//   fireEvent.click(getByText('新增'));
//   await waitFor(() => {
//     expect(getByText('combo 1')).toBeInTheDocument();
//   });
//   expect(container).toMatchSnapshot();
// });

// test('factory:definitions override', async () => {
//   const {container, getByText} = render(
//     amisRender(
//       {
//         definitions: {
//           aa: {
//             type: 'text',
//             name: 'jack',
//             remark: '通过<code>\\$ref</code>引入的组件'
//           },
//           bb: {
//             type: 'combo',
//             multiple: true,
//             multiLine: true,
//             remark: '<code>combo</code>中的子项引入自身，实现嵌套的效果',
//             controls: [
//               {
//                 label: 'combo 1',
//                 type: 'text',
//                 name: 'key'
//               },
//               {
//                 label: 'combo 2',
//                 name: 'value',
//                 $ref: 'aa'
//               },
//               {
//                 name: 'children',
//                 label: 'children',
//                 $ref: 'bb'
//               }
//             ]
//           }
//         },
//         type: 'page',
//         title: '引用',
//         body: [
//           {
//             type: 'form',
//             api: 'api/xxx',
//             actions: [],
//             controls: [
//               {
//                 label: 'text2',
//                 $ref: 'aa',
//                 name: 'ref1'
//               },
//               {
//                 label: 'combo',
//                 $ref: 'bb',
//                 name: 'ref2',
//                 type: 'checkboxes',
//                 value: 1,
//                 options: [
//                   {
//                     label: 'Option A',
//                     value: 1
//                   },
//                   {
//                     label: 'Option B',
//                     value: 2
//                   }
//                 ]
//               }
//             ]
//           }
//         ]
//       },
//       {},
//       makeEnv({})
//     )
//   );

//   await waitFor(() => {
//     expect(getByText('combo')).toBeInTheDocument();
//   });
//   expect(container).toMatchSnapshot();
// });
