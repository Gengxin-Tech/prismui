import React from 'react';
import {render} from '@testing-library/react';
import InputJSONSchema from '../src/components/json-schema';

beforeAll(() => {
  Range.prototype.getBoundingClientRect = () => ({
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    width: 0,
    height: 0,
    x: 0,
    y: 0,
    toJSON() {}
  });
  Range.prototype.getClientRects = () => [] as any;
});

it('switches formula support and schema types without changing hooks', () => {
  const onChange = jest.fn();
  const formula = {
    header: 'Formula',
    locale: 'zh-CN',
    translate: (value: string) => value,
    classnames: (...values: any[]) => values.filter(Boolean).join(' '),
    classPrefix: 'prismui-',
    inputSettings: {type: 'text' as const}
  };
  const view = render(
    <InputJSONSchema schema={{type: 'string'}} onChange={onChange} />
  );
  view.rerender(
    <InputJSONSchema
      schema={{type: 'string'}}
      onChange={onChange}
      formula={formula}
    />
  );
  view.rerender(
    <InputJSONSchema
      schema={{type: 'object', properties: {}}}
      onChange={onChange}
      formula={formula}
    />
  );
  view.rerender(
    <InputJSONSchema schema={{type: 'string'}} onChange={onChange} />
  );
  expect(view.container.querySelector('input')).toBeInTheDocument();
});
