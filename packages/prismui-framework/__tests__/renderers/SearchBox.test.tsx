/**
 * 组件名称：Search Box 搜索框
 * 单测内容：
 * 1. 基础使用
 * 2. 加强样式 enhance
 * 3. 可清除 clearable
 * 4. mini 模式
 * 5. 立即搜索 searchImediately、样式 className
 * 6. Composition触发
 */

import React from 'react';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import '../../src';
import {render as amisRender} from '../../src';
import {makeEnv, wait} from '../helper';

test('Renderer:Searchbox', async () => {
  const fetcher = jest.fn().mockResolvedValue({
    data: {status: 0, data: {}}
  });
  const {container, queryByTestId} = render(
    amisRender(
      {
        type: 'page',
        initApi: '/api/xxx?keywords=${keywords}',
        body: [
          {
            type: 'search-box',
            name: 'keywords'
          }
        ]
      },
      {},
      makeEnv({
        fetcher,
        session: 'in-search-box-1'
      })
    )
  );

  await waitFor(() => {
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(queryByTestId('spinner')).not.toBeInTheDocument();
  });
  expect(fetcher.mock.calls[0][0].query).toEqual({
    keywords: ''
  });

  fireEvent.change(container.querySelector('.prismui-SearchBox input')!, {
    target: {value: 'searchkey'}
  });

  fireEvent.click(container.querySelector('.prismui-SearchBox-searchBtn')!);

  // TODO: 这里点击搜索会调用两次接口，一次是 onQuery 事件，一次是数据变化组件 update
  await waitFor(() => {
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(queryByTestId('spinner')).not.toBeInTheDocument();
  });
  expect(fetcher.mock.calls[1][0].query).toEqual({
    keywords: 'searchkey'
  });

  expect(container).toMatchSnapshot();
});

test('Renderer:Searchbox with enhance', async () => {
  const {container} = render(
    amisRender({
      type: 'page',
      initApi: '/api/xxx?keywords=${keywords}',
      body: [
        {
          type: 'search-box',
          name: 'keywords',
          enhance: true
        }
      ]
    })
  );

  expect(container.querySelector('.prismui-SearchBox')).toHaveClass(
    componentClass('SearchBox--enhance')
  );
  expect(container).toMatchSnapshot();
});

test('Renderer:Searchbox with clearable', async () => {
  const onQuery = jest.fn();
  const {container} = render(
    amisRender({
      type: 'search-box',
      name: 'keywords',
      clearable: true,
      value: 'tmpvalue',
      onQuery
    })
  );

  expect(
    container.querySelector('.prismui-SearchBox .prismui-SearchBox-clearable')
  ).toBeInTheDocument();
  expect(
    (container.querySelector('.prismui-SearchBox input') as HTMLInputElement)!
      .value
  ).toBe('tmpvalue');
  expect(container).toMatchSnapshot();

  fireEvent.click(
    container.querySelector('.prismui-SearchBox .prismui-SearchBox-clearable')!
  );
  expect(
    (container.querySelector('.prismui-SearchBox input') as HTMLInputElement)!
      .value
  ).toBe('');

  fireEvent.click(container.querySelector('.prismui-SearchBox-searchBtn')!);
  await wait(200);

  expect(onQuery).toHaveBeenCalled();
  expect(onQuery.mock.calls[0][0]).toEqual({
    keywords: ''
  });
});

test('Renderer:Searchbox with mini', async () => {
  const onQuery = jest.fn();
  const {container} = render(
    amisRender({
      type: 'search-box',
      name: 'keywords',
      mini: true,
      onQuery
    })
  );

  const searchBox = container.querySelector('.prismui-SearchBox');
  expect(searchBox).toBeInTheDocument();
  expect(container).toMatchSnapshot();

  fireEvent.click(container.querySelector('.prismui-SearchBox-activeBtn')!);

  await wait(200);

  expect(searchBox).toHaveClass('is-active');
  expect(
    container.querySelector('.prismui-SearchBox-activeBtn')
  ).not.toBeInTheDocument();
  const input = container.querySelector('.prismui-SearchBox input')!;

  expect(input).toBeInTheDocument();

  fireEvent.change(input, {
    target: {value: 'what?'}
  });

  fireEvent.keyDown(input, {
    key: 'Enter',
    code: 13
  });
  await wait(200);

  expect(onQuery).toHaveBeenCalled();
  expect(onQuery.mock.calls[0][0]).toEqual({
    keywords: 'what?'
  });

  expect(container).toMatchSnapshot();

  fireEvent.click(container.querySelector('.prismui-SearchBox-cancelBtn')!);
  await wait(200);

  expect(onQuery).toHaveBeenCalledTimes(2);
  expect(onQuery.mock.calls[1][0]).toEqual({
    keywords: ''
  });

  expect(searchBox).not.toHaveClass('is-active');
  expect(
    container.querySelector('.prismui-SearchBox-activeBtn')
  ).toBeInTheDocument();
});

test('Renderer:Searchbox with searchImediately & className', async () => {
  const onQuery = jest.fn();
  const {container} = render(
    amisRender({
      type: 'search-box',
      name: 'keywords',
      mini: true,
      searchImediately: true,
      className: 'testClass',
      onQuery
    })
  );

  expect(container.querySelector('.prismui-SearchBox')).toHaveClass(
    'testClass'
  );

  const input = container.querySelector('.prismui-SearchBox input')!;
  fireEvent.change(input, {
    target: {value: 'aa'}
  });

  await wait(400);
  expect(onQuery).toBeCalledTimes(1);
  expect(onQuery.mock.calls[0][0]).toEqual({
    keywords: 'aa'
  });

  fireEvent.change(input, {
    target: {value: 'aabb'}
  });

  await wait(400);
  expect(onQuery).toBeCalledTimes(2);
  expect(onQuery.mock.calls[1][0]).toEqual({
    keywords: 'aabb'
  });
});

test('6. Renderer: Searchbox is not supposed to be triggered with composition input', async () => {
  const onQuery = jest.fn();
  const {container} = render(
    amisRender(
      {
        type: 'search-box',
        name: 'keywords'
      },
      {
        onQuery
      }
    )
  );

  const inputEl = container.querySelector('.prismui-SearchBox input')!;
  expect(inputEl).toBeInTheDocument();

  /** 第一次输入 Enter 后，文本填入 */

  fireEvent.compositionStart(inputEl);
  fireEvent.keyDown(inputEl, {key: 'Enter', keyCode: 13});
  await wait(200);
  expect(onQuery).not.toHaveBeenCalled();

  /** 退出输入法，触发搜索 */
  fireEvent.compositionEnd(inputEl);
  fireEvent.change(inputEl, {target: {value: 'test'}});
  fireEvent.keyDown(inputEl, {key: 'Enter', keyCode: 13});
  await wait(200);

  expect(onQuery).toHaveBeenCalledTimes(1);
  expect(onQuery.mock.calls[0][0]).toEqual({
    keywords: 'test'
  });
});

test('Renderer:Searchbox with searchImediately & className', async () => {
  const onQuery = jest.fn();
  const {container} = render(
    amisRender({
      type: 'search-box',
      name: 'keywords',
      mini: true,
      searchImediately: true,
      className: 'testClass',
      onQuery
    })
  );

  expect(container.querySelector('.prismui-SearchBox')).toHaveClass(
    'testClass'
  );

  const input = container.querySelector('.prismui-SearchBox input')!;
  fireEvent.change(input, {
    target: {value: 'aa'}
  });

  await wait(400);
  expect(onQuery).toBeCalledTimes(1);
  expect(onQuery.mock.calls[0][0]).toEqual({
    keywords: 'aa'
  });

  fireEvent.change(input, {
    target: {value: 'aabb'}
  });

  await wait(400);
  expect(onQuery).toBeCalledTimes(2);
  expect(onQuery.mock.calls[1][0]).toEqual({
    keywords: 'aabb'
  });
});

test('Renderer: Searchbox with disbaled', async () => {
  const onQuery = jest.fn();
  const {container} = render(
    amisRender(
      {
        type: 'search-box',
        name: 'keywords',
        disabled: true
      },
      {
        onQuery
      }
    )
  );

  const inputEl = container.querySelector('.prismui-SearchBox input')!;
  expect(inputEl).toBeInTheDocument();
  /** Input元素上存在disabled attribute */
  expect((inputEl.attributes as any).disabled).not.toEqual(undefined);
  expect(inputEl.getAttribute('disabled')).toEqual('');
});

test('Renderer: Searchbox with loading', async () => {
  const onQuery = jest.fn();
  const {container} = render(
    amisRender(
      {
        type: 'search-box',
        name: 'keywords',
        loading: true
      },
      {
        onQuery
      }
    )
  );

  const spinner = container.querySelector(
    '.prismui-SearchBox .prismui-SearchBox-spinner'
  );
  expect(spinner).toBeInTheDocument();
});
