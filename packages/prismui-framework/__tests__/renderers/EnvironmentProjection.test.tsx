import React from 'react';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {clearStoresCache, render as renderSchema} from '../../src';
import {makeEnv} from '../helper';
import {IScopedContext} from 'prismui-core';
import type {FormRendererBase} from 'prismui-core/lib/renderers/Form';

afterEach(() => clearStoresCache());

const environmentTemplate = {
  'type': 'tpl',
  'tpl': 'Base content',
  'mobile': {tpl: 'Phone content'},
  'zh-CN': {tpl: 'Chinese content'}
};

it.each([
  [
    'mapping entry',
    {type: 'mapping', value: 'open', map: {open: environmentTemplate}}
  ],
  [
    'combo condition',
    {
      type: 'form',
      body: [
        {
          type: 'combo',
          name: 'row',
          conditions: [{test: 'true', items: [environmentTemplate]}]
        }
      ]
    }
  ],
  [
    'switch on text',
    {
      type: 'form',
      body: [
        {
          type: 'switch',
          name: 'enabled',
          value: true,
          onText: environmentTemplate
        }
      ]
    }
  ],
  [
    'switch off text',
    {
      type: 'form',
      body: [
        {
          type: 'switch',
          name: 'enabled',
          value: false,
          offText: environmentTemplate
        }
      ]
    }
  ],
  [
    'table view cell',
    {type: 'table-view', trs: [{tds: [{body: environmentTemplate}]}]}
  ]
])('renders device and language variants in %s', async (_name, schema) => {
  const {rerender} = render(
    renderSchema(schema, {locale: 'en-US'}, makeEnv({isMobile: () => true}))
  );
  expect(await screen.findByText('Phone content')).toBeTruthy();
  rerender(
    renderSchema(schema, {locale: 'zh-CN'}, makeEnv({isMobile: () => false}))
  );
  expect(await screen.findByText('Chinese content')).toBeTruthy();
  expect(screen.queryByText('Phone content')).toBeNull();
});

it.each([true, false])(
  'updates switch text after the form has initialized (enabled %s)',
  async enabled => {
    let scope!: IScopedContext;
    const schema = {
      type: 'form',
      name: 'projection-switch-form',
      body: [
        {
          type: 'switch',
          name: 'enabled',
          value: enabled,
          [enabled ? 'onText' : 'offText']: environmentTemplate
        }
      ]
    };
    const props = {scopeRef: (value: IScopedContext) => (scope = value)};
    const view = render(
      renderSchema(
        schema,
        {...props, locale: 'en-US'},
        makeEnv({isMobile: () => true})
      )
    );
    await waitFor(() => {
      const form = scope.getComponentByName(
        'projection-switch-form'
      ) as FormRendererBase;
      expect(form.props.store.inited).toBe(true);
    });
    expect(screen.getByText('Phone content')).toBeTruthy();

    view.rerender(
      renderSchema(
        schema,
        {...props, locale: 'zh-CN'},
        makeEnv({isMobile: () => false})
      )
    );

    expect(await screen.findByText('Chinese content')).toBeTruthy();
    expect(screen.queryByText('Phone content')).toBeNull();
  }
);

it('updates root projection for a changed device result and replaced or removed text options', async () => {
  let mobile = false;
  const isMobile = () => mobile;
  const raw = {
    type: 'tpl',
    tpl: 'Base',
    pc: {tpl: 'A'},
    mobile: {tpl: 'Mobile'}
  };
  const options = makeEnv({isMobile, replaceText: {A: 'AA'}});
  const {rerender} = render(renderSchema(raw, {}, options));
  expect(screen.getByText('AA')).toBeTruthy();
  mobile = true;
  rerender(renderSchema(raw, {}, options));
  expect(await screen.findByText('Mobile')).toBeTruthy();
  mobile = false;
  rerender(renderSchema(raw, {}, {...options, replaceText: {A: 'AAA'}}));
  expect(await screen.findByText('AAA')).toBeTruthy();
  rerender(renderSchema(raw, {}, makeEnv({isMobile})));
  expect(await screen.findByText('A')).toBeTruthy();
});

it('updates root ignore keys without applying text replacement twice', async () => {
  const schema = {type: 'tpl', tpl: 'A'};
  const options = makeEnv({
    replaceText: {A: 'AA'},
    replaceTextIgnoreKeys: ['tpl']
  });
  const {rerender} = render(renderSchema(schema, {}, options));
  expect(screen.getByText('A')).toBeTruthy();
  rerender(renderSchema(schema, {}, {...options, replaceTextIgnoreKeys: []}));
  expect(await screen.findByText('AA')).toBeTruthy();
  rerender(
    renderSchema(
      schema,
      {},
      {...options, replaceTextIgnoreKeys: key => key === 'tpl'}
    )
  );
  expect(await screen.findByText('A')).toBeTruthy();
});

it('reprojects remote schema without refetching, reinitializing data or repeating completion events', async () => {
  const fetched = jest.fn();
  const raw: any = {
    type: 'service',
    schemaApi: '/schema',
    onEvent: {
      fetchSchemaInited: {
        actions: [{actionType: 'custom', args: {script: fetched}}]
      }
    }
  };
  let mobile = false;
  const fetcher = jest.fn().mockResolvedValue({
    data: {
      status: 0,
      data: {
        type: 'form',
        data: {name: 'Initial'},
        body: [
          {
            'type': 'input-text',
            'name': 'name',
            'label': 'Base',
            'mobile': {label: 'Mobile'},
            'en-US': {label: 'English'},
            'zh-CN': {label: '中文'}
          }
        ]
      }
    }
  });
  const options = makeEnv({fetcher, isMobile: () => mobile});
  const {rerender} = render(renderSchema(raw, {locale: 'en-US'}, options));
  await screen.findByText('English');
  await waitFor(() => expect(fetched).toHaveBeenCalledTimes(1));
  fireEvent.change(screen.getByRole('textbox'), {target: {value: 'Edited'}});
  await act(async () => {});
  rerender(renderSchema(raw, {locale: 'zh-CN'}, options));
  await screen.findByText('中文');
  expect(screen.getByRole('textbox')).toHaveValue('Edited');
  mobile = true;
  rerender(renderSchema(raw, {locale: 'de-DE'}, options));
  await screen.findByText('Mobile');
  expect(screen.getByRole('textbox')).toHaveValue('Edited');
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(fetched).toHaveBeenCalledTimes(1);
});

it('retains business mobile and locale keys through form submission', async () => {
  const value = {'mobile': {flag: true}, 'en-US': {business: true}};
  const submit = jest.fn().mockReturnValue(false);
  render(
    renderSchema(
      {
        type: 'form',
        data: {value},
        body: [],
        actions: [{type: 'submit', label: 'Submit'}]
      },
      {locale: 'en-US', onSubmit: submit},
      makeEnv({isMobile: () => true})
    )
  );
  fireEvent.click(screen.getByText('Submit'));
  await waitFor(() => expect(submit).toHaveBeenCalled());
  expect(submit.mock.calls[0][0].value).toEqual(value);
});

it('projects schemas consumed from a business value by the existing amis renderer', async () => {
  const schema = {
    type: 'page',
    data: {
      nested: {
        'type': 'tpl',
        'tpl': 'Base',
        'mobile': {tpl: 'Mobile'},
        'en-US': {tpl: 'English'}
      }
    },
    body: {type: 'amis', name: 'nested'}
  };
  const {rerender} = render(
    renderSchema(schema, {locale: 'en-US'}, makeEnv({isMobile: () => true}))
  );
  expect(await screen.findByText('English')).toBeTruthy();
  rerender(
    renderSchema(schema, {locale: 'de-DE'}, makeEnv({isMobile: () => true}))
  );
  expect(await screen.findByText('Mobile')).toBeTruthy();
});
