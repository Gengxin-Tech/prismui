import React from 'react';
import isEqual from 'lodash/isEqual';
import {reaction} from 'mobx';
import {
  FormItem,
  FormControlProps,
  getVariable,
  guid,
  resolveEventData
} from 'prismui-core';
import type {ListenerAction} from 'prismui-core';
import type * as Monaco from 'monaco-editor';
import EditorControl, {AMISCodeEditorSchema} from './Editor';

type JsonValueType =
  | 'object'
  | 'array'
  | 'null'
  | 'string'
  | 'number'
  | 'boolean';

export interface AMISJsonDataEditorSchema
  extends Omit<AMISCodeEditorSchema, 'type'> {
  type: 'json-data-editor';
  /** 允许输出的 JSON 类型，默认只允许 object。 */
  allowValueTypes?: JsonValueType[] | string;
  /** 当前编辑器 model 的 JSON Schema 提示与诊断。 */
  jsonSchema?: object;
}

interface JsonDataEditorProps extends FormControlProps {
  allowValueTypes?: JsonValueType[] | string;
  jsonSchema?: object;
}

function stringify(value: unknown) {
  return value === undefined ? '' : JSON.stringify(value, null, 2) ?? '';
}

export default class JsonDataEditorControl extends EditorControl {
  declare props: JsonDataEditorProps;
  static defaultProps = {
    ...EditorControl.defaultProps,
    language: 'json',
    allowValueTypes: ['object'],
    options: {
      ...EditorControl.defaultProps.options,
      lineNumbers: 'off',
      tabSize: 2,
      insertSpaces: true
    }
  };

  private rawValue = stringify(this.props.value);
  private emittedValue: unknown = this.props.value;
  private resetVersion = this.props.formStore?.resetVersion;
  private pristine = this.props.formStore?.pristine;
  private operation = 0;
  private pendingChange?: Promise<void>;
  private monaco?: typeof Monaco;
  private schemaId = guid();
  private disposeSchema?: () => void;

  componentDidMount() {
    this.props.formItem?.setResetValue(this.props.resetValue);
    const removeFlush = this.props.addHook?.(() => this.pendingChange, 'flush');
    removeFlush && this.toDispose.push(removeFlush);
    const form = this.props.formStore;
    if (form) {
      const dispose = reaction(
        () => [form.resetVersion, form.pristine],
        () => this.forceUpdate()
      );
      this.toDispose.push(dispose, form.addDisposeListener(dispose));
    }
  }

  componentDidUpdate(prevProps: JsonDataEditorProps) {
    const {formStore, value, jsonSchema, allowValueTypes} = this.props;
    if (
      this.shouldResetDraft() ||
      (prevProps.value !== value && !isEqual(value, this.emittedValue))
    ) {
      this.resetDraft(value);
    } else if (!isEqual(prevProps.allowValueTypes, allowValueTypes)) {
      void this.handleChange(this.rawValue);
    }
    this.pristine = formStore?.pristine;
    if (prevProps.resetValue !== this.props.resetValue) {
      this.props.formItem?.setResetValue(this.props.resetValue);
    }
    if (prevProps.jsonSchema !== jsonSchema) {
      this.syncJsonSchema();
    }
  }

  componentWillUnmount() {
    this.operation++;
    this.disposeSchema?.();
    super.componentWillUnmount();
  }

  private clearInputError() {
    this.props.formItem?.clearError('component:json');
    this.props.formItem?.clearError('component:valdiate');
  }

  private shouldResetDraft() {
    const form = this.props.formStore;
    return (
      form?.resetVersion !== this.resetVersion ||
      !isEqual(form?.pristine, this.pristine)
    );
  }

  private resetDraft(value: unknown) {
    this.operation++;
    this.pendingChange = undefined;
    this.resetVersion = this.props.formStore?.resetVersion;
    this.pristine = this.props.formStore?.pristine;
    this.emittedValue = value;
    this.clearInputError();
    this.rawValue = stringify(value);
    this.forceUpdate();
  }

  private parse(raw: string): {value?: unknown; error?: string} {
    if (!raw.trim()) {
      return {value: undefined};
    }
    let value: unknown;
    try {
      value = JSON.parse(raw);
    } catch (error) {
      return {error: this.props.translate('JsonDataEditor.syntaxError')};
    }
    const allowed = this.props.allowValueTypes ?? ['object'];
    const types =
      typeof allowed === 'string'
        ? allowed.split(',').map(type => type.trim())
        : allowed;
    const type = Array.isArray(value)
      ? 'array'
      : value === null
      ? 'null'
      : typeof value;
    return types.some(allowedType => allowedType === type)
      ? {value}
      : {error: this.props.translate('JsonDataEditor.typeError')};
  }

  validate(): string | Promise<string> {
    return this.parse(this.getEditorValue()).error || '';
  }

  getEditorValue() {
    return this.shouldResetDraft()
      ? stringify(
          typeof this.props.getValue === 'function'
            ? this.props.getValue()
            : this.props.value
        )
      : this.rawValue;
  }

  async handleChange(raw: string) {
    if (this.props.disabled || this.props.readOnly || this.props.static) {
      return;
    }
    const operation = ++this.operation;
    this.pendingChange = undefined;
    this.rawValue = raw;
    this.forceUpdate();
    this.clearInputError();
    const result = this.parse(raw);
    if (result.error) {
      this.props.formItem?.addError(result.error, 'component:json');
      return;
    }
    if (isEqual(result.value, this.props.value)) {
      return;
    }
    this.pendingChange = this.emitValue(result.value, operation);
    return this.pendingChange;
  }

  private async emitValue(value: unknown, operation: number) {
    const event = await this.props.dispatchEvent(
      'change',
      resolveEventData(this.props, {value})
    );
    if (operation !== this.operation) {
      return;
    }
    if (event?.prevented) {
      this.resetDraft(this.props.value);
      return;
    }
    this.emittedValue = value;
    this.props.onChange(value);
  }

  doAction(action: ListenerAction, data: any, throwErrors = false, args?: any) {
    if (action.actionType === 'clear' || action.actionType === 'reset') {
      const value =
        action.actionType === 'clear'
          ? undefined
          : getVariable(
              this.props.formStore?.pristine ?? this.props.store?.pristine,
              this.props.name
            ) ?? this.props.resetValue;
      this.resetDraft(value);
      this.props.onChange(value);
      return;
    }
    super.doAction(action, data, throwErrors, args);
  }

  handleEditorMounted(
    editor: Monaco.editor.IStandaloneCodeEditor,
    monaco: typeof Monaco
  ) {
    super.handleEditorMounted(editor, monaco);
    this.monaco = monaco;
    this.syncJsonSchema();
    const subscription = editor.onDidChangeModel(() => this.syncJsonSchema());
    this.toDispose.push(() => subscription.dispose());
  }

  private syncJsonSchema() {
    this.disposeSchema?.();
    this.disposeSchema = undefined;
    const model = this.editor?.getModel();
    if (!model || !this.monaco || !this.props.jsonSchema) {
      return;
    }
    const defaults = this.monaco.languages.json.jsonDefaults;
    const modelUri = model.uri.toString();
    const uri = `${modelUri}/json-data-editor/${this.schemaId}`;
    defaults.setDiagnosticsOptions({
      ...defaults.diagnosticsOptions,
      validate: true,
      schemas: [
        ...(defaults.diagnosticsOptions.schemas || []),
        {uri, fileMatch: [modelUri], schema: this.props.jsonSchema}
      ]
    });
    this.disposeSchema = () =>
      defaults.setDiagnosticsOptions({
        ...defaults.diagnosticsOptions,
        schemas: (defaults.diagnosticsOptions.schemas || []).filter(
          schema => schema.uri !== uri
        )
      });
  }

  render() {
    if (this.props.static) {
      return this.props.render('value', {
        type: 'json',
        value: this.props.value
      });
    }
    return super.render();
  }
}

@FormItem({
  type: 'json-data-editor',
  autoVar: true,
  strictMode: false,
  sizeMutable: false
})
export class JsonDataEditorRenderer extends JsonDataEditorControl {}
