import React from 'react';
import {act, render} from '@testing-library/react';
import {observable, runInAction} from 'mobx';
import {observer} from 'mobx-react';
import {CRUDStore, ModalStore, ScopedContext, TableStore} from 'prismui-core';
import * as Dialog from '../../src/renderers/Dialog';
import * as Drawer from '../../src/renderers/Drawer';
import * as Service from '../../src/renderers/Service';
import * as InputTable from '../../src/renderers/Form/InputTable';
import {CRUDRendererBase} from '../../src/renderers/CRUD';
import {TableRendererBase} from '../../src/renderers/Table';
import * as TableBody from '../../src/renderers/Table/TableBody';

describe.each([
  ['Dialog', () => Dialog.DialogRendererBase],
  ['Drawer', () => Drawer.DrawerRendererBase],
  ['Service', () => Service.ServiceRendererBase],
  ['InputTable', () => InputTable.TableControlRendererBase],
  ['CRUD', () => CRUDRendererBase],
  ['Table', () => TableRendererBase],
  ['TableBody', () => TableBody.TableBodyBase]
])('%s inheritance contract', (_name, getBase) => {
  it('can observe an overridden render without observing the base prototype', () => {
    const Base = getBase() as React.ComponentClass<any>;
    expect(Base).toBeDefined();
    const model = observable({label: 'first'});
    class Extension extends Base {
      render() {
        return <span>{model.label}</span>;
      }
      componentDidMount() {}
      componentWillUnmount() {}
    }
    const Component = observer(Extension);
    const scope = {registerComponent() {}, unRegisterComponent() {}};
    const store = ['Dialog', 'Drawer'].includes(_name as string)
      ? ModalStore.create({id: 'inheritance', storeType: 'modal'}, {})
      : _name === 'CRUD'
      ? CRUDStore.create({id: 'inheritance', storeType: 'crud'}, {})
      : TableStore.create({id: 'inheritance', storeType: 'table'}, {});
    const props = {
      store,
      data: {},
      $schema: {},
      columns: [],
      addHook: () => () => {},
      formStore: {}
    };
    const {getByText} = render(<Component {...(props as any)} />, {
      wrapper: ({children}) => (
        <ScopedContext.Provider value={scope as any}>
          {children}
        </ScopedContext.Provider>
      )
    });
    expect(getByText('first')).toBeInTheDocument();
    act(() =>
      runInAction(() => {
        model.label = 'second';
      })
    );
    expect(getByText('second')).toBeInTheDocument();
  });
});

it('keeps the built-in TableBody reactive', () => {
  const model = observable({label: 'first'});
  const store = TableStore.create(
    {id: 'observed-body', storeType: 'table'},
    {}
  );
  store.update({columns: [{name: 'name'}]});
  const props = {
    store,
    rows: [],
    columns: store.filteredColumns,
    prefixRow: [{}],
    classnames: (value: string) => value,
    render: () => <span>{model.label}</span>
  };
  const {getByText} = render(
    <table>
      <TableBody.TableBody {...(props as any)} />
    </table>
  );
  expect(getByText('first')).toBeInTheDocument();
  act(() =>
    runInAction(() => {
      model.label = 'updated';
    })
  );
  expect(getByText('updated')).toBeInTheDocument();
});
