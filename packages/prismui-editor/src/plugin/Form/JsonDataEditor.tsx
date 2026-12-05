import {getSchemaTpl, registerEditorPlugin} from 'prismui-editor-core';
import type {BaseEventContext, RendererPluginEvent} from 'prismui-editor-core';
import {CodeEditorControlPlugin} from './CodeEditor';
import {ValidatorTag} from '../../validator';
import {getEventControlConfig} from '../../renderer/event-control/helper';

const valueTypes = ['object', 'array', 'string', 'number', 'boolean', 'null'];

export class JsonDataEditorControlPlugin extends CodeEditorControlPlugin {
  static id = 'JsonDataEditorControlPlugin';
  rendererName = 'json-data-editor';
  $schema = '/schemas/AMISJsonDataEditorSchema.json';
  name = 'JSON 值编辑器';
  panelTitle = 'JSON 值编辑器';
  description = '编辑 JSON 结构值，支持类型限制与 JSON Schema 提示';
  docLink = '/amis/zh-CN/components/form/json-data-editor';
  scaffold = {type: 'json-data-editor', name: 'json', label: 'JSON', value: {}};
  previewSchema = {type: 'form', wrapWithPanel: false, body: [this.scaffold]};

  events: RendererPluginEvent[] = ['change', 'focus', 'blur'].map(
    eventName => ({
      eventName,
      eventLabel:
        eventName === 'change'
          ? '值变化'
          : eventName === 'focus'
          ? '获取焦点'
          : '失去焦点',
      description:
        eventName === 'change'
          ? '合法 JSON 值变化时触发'
          : '编辑器焦点变化时触发',
      dataSchema: [
        {
          type: 'object',
          properties: {
            data: {
              type: 'object',
              properties: {value: {title: '当前 JSON 值', type: valueTypes}}
            }
          }
        }
      ]
    })
  );

  panelBodyCreator = (context: BaseEventContext) =>
    getSchemaTpl('tabs', [
      {
        title: '属性',
        body: getSchemaTpl('collapseGroup', [
          {
            title: '基本',
            body: [
              getSchemaTpl('layout:originPosition', {value: 'left-top'}),
              getSchemaTpl('formItemName', {required: true}),
              getSchemaTpl('label'),
              {
                type: 'select',
                name: 'allowValueTypes',
                label: '允许类型',
                multiple: true,
                joinValues: false,
                extractValue: true,
                value: ['object'],
                options: valueTypes.map(value => ({label: value, value})),
                pipeIn: (value: string | string[]) =>
                  typeof value === 'string'
                    ? value.split(',').map(type => type.trim())
                    : value
              },
              getSchemaTpl('valueFormula', {
                rendererSchema: {
                  type: 'json-data-editor',
                  allowValueTypes: valueTypes
                },
                mode: 'vertical'
              }),
              {
                type: 'json-data-editor',
                name: 'jsonSchema',
                label: 'JSON Schema',
                description: '用于当前编辑器的提示和诊断'
              },
              getSchemaTpl('switch', {
                name: 'allowFullscreen',
                label: '可全屏',
                value: true
              }),
              getSchemaTpl('labelRemark'),
              getSchemaTpl('remark'),
              getSchemaTpl('description')
            ]
          },
          getSchemaTpl('status', {isFormItem: true}),
          getSchemaTpl('validation', {tag: ValidatorTag.Code})
        ])
      },
      {
        title: '外观',
        body: getSchemaTpl('collapseGroup', [
          getSchemaTpl('theme:formItem'),
          getSchemaTpl('style:classNames')
        ])
      },
      {
        title: '事件',
        className: 'p-none',
        body: [
          getSchemaTpl('eventControl', {
            name: 'onEvent',
            ...getEventControlConfig(this.manager, context)
          })
        ]
      }
    ]);
}

registerEditorPlugin(JsonDataEditorControlPlugin);
