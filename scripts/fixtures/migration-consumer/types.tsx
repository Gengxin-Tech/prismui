import React from 'react';
import {types, Instance, getSnapshot, applySnapshot} from 'mobx-state-tree';
import {parse} from 'prismui-postcss';
import {currentLocale, translate} from 'prismui-i18n-runtime';
import type {
  RendererEnv,
  ThemeProps,
  LocaleProps,
  FormErrors,
  Payload,
  fetcherResult
} from 'prismui-core';
import {themeable, localeable} from 'prismui-core';
import {FormRendererBase} from 'prismui-core/lib/renderers/Form';
import {RootRenderer} from 'prismui-core/lib/RootRenderer';
import {DateControlPlugin} from 'prismui-editor/lib/plugin/Form/InputDate';
import {MonthControlPlugin} from 'prismui-editor/lib/plugin/Form/InputMonth';
import {InputQuarterPlugin} from 'prismui-editor/lib/plugin/Form/InputQuarter';
import {YearControlPlugin} from 'prismui-editor/lib/plugin/Form/InputYear';
import {markdown} from 'prismui-ui/lib/components/Markdown';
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
import {Button, Form, FormHandle, FormRef} from 'prismui-ui';
import {SelectWithRemoteOptions} from 'prismui-ui/lib/components/Select';
import type {WithRemoteConfigSettings} from 'prismui-ui/lib/components/WithRemoteConfig';
import type * as ShortDnd from 'prismui-editor-core/dnd';
import type * as LongDnd from 'prismui-editor-core/lib/dnd';
import type * as ShortLayout from 'prismui-editor-core/layout';
import type * as LongLayout from 'prismui-editor-core/lib/layout';
import type * as ShortLocale from 'prismui-editor-core/locale';
import type * as LongLocale from 'prismui-editor-core/lib/locale';
import type * as ShortIcons from 'prismui-editor-core/icons';
import type * as LongIcons from 'prismui-editor-core/lib/icons';
import {tipedLabel} from 'prismui-editor-core/lib/tpl';

const tooltipLabel = tipedLabel('Label', 'Help', {color: 'red'});
const tooltipStyle: React.CSSProperties = tooltipLabel.tooltipStyle;
// @ts-expect-error Label styles retain the public React CSS property contract.
tipedLabel('Label', 'Help', {fontSize: {invalid: true}});

const StrictModel = types.model({value: types.string});
const strictInstance: Instance<typeof StrictModel> = StrictModel.create({
  value: 'ok'
});
applySnapshot(strictInstance, {value: 'updated'});
const strictSnapshot: string = getSnapshot(strictInstance).value;
// @ts-expect-error Model creation must retain property type checking.
StrictModel.create({value: 123});
// @ts-expect-error Model instances must retain inferred property types.
const invalidStrictValue: number = strictInstance.value;
// @ts-expect-error Model instances must reject unknown properties.
strictInstance.missingProperty;

export type EditorAliases = [
  typeof ShortDnd,
  typeof ShortLayout,
  typeof ShortLocale,
  typeof ShortIcons,
  typeof LongDnd,
  typeof LongLayout,
  typeof LongLocale,
  typeof LongIcons
];
const formRef = React.createRef<FormHandle>();
const legacyFormRef: FormRef = {current: undefined};
const uiForm = <Form ref={formRef} onSubmit={async () => {}} />;
const legacyUiForm = <Form ref={legacyFormRef} onSubmit={() => 1} />;
const submission: Promise<unknown> | undefined = formRef.current?.submit();
const validation: Promise<string> | undefined = formRef.current?.validate();
const remoteEvents: unknown[] = [];
const remoteSideEffect: WithRemoteConfigSettings = {
  afterLoad: response => remoteEvents.push(response)
};
const remoteAsyncSideEffect: WithRemoteConfigSettings = {
  afterLoad: async response => ({value: response})
};
const selectRef =
  React.createRef<InstanceType<typeof SelectWithRemoteOptions>>();
const remoteSelect = (
  <SelectWithRemoteOptions
    ref={selectRef}
    data={{}}
    options={[]}
    value=""
    onChange={() => {}}
  />
);
selectRef.current?.getWrappedInstance();
selectRef.current?.store?.setData({});
selectRef.current?.refFn(null);
const buttonRef = React.createRef<InstanceType<typeof Button>>();
const button = (
  <Button ref={buttonRef} onClick={() => {}}>
    Submit
  </Button>
);
buttonRef.current?.getWrappedInstance();
buttonRef.current?.childRef(null);

class WrappedContract extends React.Component<
  ThemeProps & LocaleProps & {requiredValue: string; count: number}
> {
  static defaultProps = {count: 1};
  static contract = 'wrapped';
  render() {
    return <span>{this.props.requiredValue}</span>;
  }
}
const Wrapped = themeable(localeable(WrappedContract));
const wrapped = <Wrapped requiredValue="valid" />;
const hoistedStatic: string = Wrapped.contract;
// @ts-expect-error Required consumer props survive both wrappers.
const missingRequired = <Wrapped />;

class CustomDialog extends DialogRendererBase {}
class CustomRoot extends RootRenderer {
  render(): React.ReactNode {
    return super.render();
  }
}
const datePlugins: Array<typeof DateControlPlugin> = [
  MonthControlPlugin,
  InputQuarterPlugin,
  YearControlPlugin
];
const renderedMarkdown: string = markdown('**text**', {
  html: false,
  linkify: true
});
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
  CustomRoot,
  datePlugins,
  renderedMarkdown,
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
  message,
  uiForm,
  legacyUiForm,
  submission,
  validation,
  remoteSideEffect,
  remoteAsyncSideEffect,
  remoteSelect,
  button,
  wrapped,
  hoistedStatic,
  missingRequired
};

// New schema contracts must remain available from installed package declarations.
import type {AMISInputTableSchema} from 'prismui-framework/lib/renderers/Form/InputTable';
import JsonDataEditorControl, {
  AMISJsonDataEditorSchema
} from 'prismui-framework/lib/renderers/Form/JsonDataEditor';
import {projectSchema} from 'prismui-core';

export class AsyncJsonDataEditor extends JsonDataEditorControl {
  async validate(): Promise<string> {
    return await super.validate();
  }
}

export const rowEditorSchema: AMISInputTableSchema = {
  type: 'input-table',
  name: 'rows',
  addMode: 'dialog',
  editMode: 'drawer',
  addControls: [],
  editControls: [{type: 'input-text', name: 'name'}],
  addDialog: {size: 'md', actions: []},
  editDrawer: {position: 'right'}
};
export const jsonEditorSchema: AMISJsonDataEditorSchema = {
  type: 'json-data-editor',
  name: 'config',
  allowValueTypes: ['object', 'array'],
  jsonSchema: {type: 'object'}
};
export function injectRemoteErrors(form: ReturnType<typeof FormStore.create>) {
  form.setExternalErrors(
    {'user.name': [{msg: 'Unavailable', rule: 'unique'}]},
    'remote'
  );
  form.clearExternalErrors('remote');
}
export const projectedSchema = projectSchema(
  {
    'type': 'tpl',
    'tpl': 'Base',
    'mobile': {tpl: 'Mobile'},
    'en-US': {tpl: 'English'}
  },
  {locale: 'en-US', device: 'mobile'}
);
