import React from 'react';
import {render} from '@testing-library/react';
import {getTheme, ServiceStore} from 'prismui-core';
import Page from '../../src/renderers/Page';

it('puts the theme scope on the actual page element', () => {
  const store = ServiceStore.create(
    {id: 'page-theme', storeType: 'service'},
    {}
  );
  class EmbeddedPage extends Page {
    async componentDidMount() {}
    componentWillUnmount() {}
  }
  const {container} = render(
    <EmbeddedPage
      {...({
        store,
        theme: 'cxd',
        classnames: getTheme('cxd').classnames,
        render: () => null,
        env: {}
      } as any)}
    />
  );
  expect(container.querySelector('.prismui-Page')).toHaveAttribute(
    'data-prismui-theme',
    'cxd'
  );
});
