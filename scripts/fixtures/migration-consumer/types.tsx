import React from 'react';
import {parse} from 'prismui-postcss';
import {currentLocale, translate} from 'prismui-i18n-runtime';
import type {
  RendererEnv,
  FormErrors,
  Payload,
  fetcherResult
} from 'prismui-core';
import {FormRendererBase} from 'prismui-core/lib/renderers/Form';
import {FormStore} from 'prismui-core/lib/store';
import {createObject} from 'prismui-core/lib/utils';
import type {RendererAction} from 'prismui-core/lib/actions';
import type {ColumnSchema} from 'prismui-framework/lib/renderers/Table2';
import {MainStore} from 'prismui-editor-core/lib/store/editor';
import {DialogRendererBase} from 'prismui-framework/lib/renderers/Dialog';
import {DrawerRendererBase} from 'prismui-framework/lib/renderers/Drawer';
import {ServiceRendererBase} from 'prismui-framework/lib/renderers/Service';
import {TableControlRendererBase} from 'prismui-framework/lib/renderers/Form/InputTable';
import {
  CRUDRendererBase,
  CRUDProps
} from 'prismui-framework/lib/renderers/CRUD';
import {TableRendererBase} from 'prismui-framework/lib/renderers/Table';
import {TableBodyBase} from 'prismui-framework/lib/renderers/Table/TableBody';

class CustomDialog extends DialogRendererBase {}
class CustomDrawer extends DrawerRendererBase {}
class CustomService extends ServiceRendererBase {}
class CustomInputTable extends TableControlRendererBase {}
class CustomBody extends TableBodyBase {}
class CustomForm extends FormRendererBase {
  inject(errors: FormErrors) {
    this.setErrors(errors);
  }
}
const errors: FormErrors = Object.freeze({
  name: Object.freeze(['Required', {msg: 'Duplicate', rule: 'unique'}])
});
const payload: Pick<Payload, 'errors'> = {errors};
const response: Pick<NonNullable<fetcherResult['data']>, 'errors'> = {errors};
const columns: ColumnSchema[] = [];
class CustomCRUD extends CRUDRendererBase<CRUDProps> {
  static defaultProps = {
    ...CRUDRendererBase.defaultProps,
    autoFillHeight: undefined
  };
}
class CustomTable extends TableRendererBase {
  renderCell(
    ...args: Parameters<TableRendererBase['renderCell']>
  ): React.ReactElement | null {
    return super.renderCell(...args);
  }
}

const blockRouting: NonNullable<RendererEnv['blockRouting']> = callback => {
  void callback();
  return () => {};
};
blockRouting(async target => (target ? 'Confirm navigation' : undefined));
parse('.card { color: red }').walkDecls(declaration => {
  declaration.value = 'blue';
});
const message: string = translate(currentLocale());
export {
  CustomDialog,
  CustomDrawer,
  CustomService,
  CustomInputTable,
  CustomCRUD,
  CustomTable,
  CustomBody,
  CustomForm,
  FormStore,
  createObject,
  MainStore,
  payload,
  response,
  columns,
  message
};
