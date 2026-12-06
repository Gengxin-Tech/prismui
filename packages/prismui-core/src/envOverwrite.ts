/**
 * @file 用于在移动端或不同语言环境下使用不同配置
 */
import isPlainObject from 'lodash/isPlainObject';
import {replaceText} from './utils/replaceText';

// 只沿已知配置位置解释变体，业务值和自定义元数据保持原样。
const configKeys = new Set([
  'body',
  'left',
  'right',
  'aside',
  'header',
  'footer',
  'title',
  'subTitle',
  'label',
  'description',
  'remark',
  'labelRemark',
  'placeholder',
  'toolbar',
  'headerToolbar',
  'footerToolbar',
  'columns',
  'rows',
  'items',
  'conditions',
  'trs',
  'tds',
  'children',
  'steps',
  'tabs',
  'tab',
  'links',
  'pages',
  'card',
  'listItem',
  'schema',
  'itemSchema',
  'activeItemSchema',
  'cardSchema',
  'itemTitleSchema',
  'nodeDisplayTpl',
  'onText',
  'offText',
  'item',
  'form',
  'filter',
  'controls',
  'addControls',
  'editControls',
  'addDialog',
  'editDialog',
  'addDrawer',
  'editDrawer',
  'dialog',
  'drawer',
  'popOver',
  'popover',
  'quickEdit',
  'quickEditOnUpdate',
  'pickerSchema',
  'detail',
  'options',
  'actions',
  'buttons',
  'bulkActions',
  'itemActions',
  'itemAction',
  'clickAction',
  'scheduleAction',
  'feedback',
  'footerAddBtn',
  'addButton',
  'editButton',
  'deleteButton',
  'submitButton',
  'expandIcon',
  'collapseIcon',
  'dropdown',
  'expendButton',
  'collapseButton',
  'overflowSuffix',
  'inTag',
  'addOn',
  'asideBefore',
  'asideAfter',
  'prefixRow',
  'affixRow'
]);
const dictionaryKeys = new Set(['definitions', 'mapping', 'onEvent']);
const recordRenderers = new Set([
  'table',
  'table2',
  'crud',
  'crud2',
  'list',
  'cards'
]);

export interface SchemaProjectionOptions {
  locale?: string;
  device?: string;
  replaceText?: Parameters<typeof replaceText>[1];
  replaceTextIgnoreKeys?: Parameters<typeof replaceText>[2];
}

export function envOverwrite(
  schema: any,
  locale?: string,
  device?: string
): any {
  const activeDevice =
    device === 'mobile' || device === 'pc'
      ? device
      : typeof window !== 'undefined' &&
        window.matchMedia?.('(max-width: 768px)').matches
      ? 'mobile'
      : 'pc';

  function visit(value: any): any {
    if (Array.isArray(value)) {
      const result = value.map(visit);
      return result.some((item, index) => item !== value[index])
        ? result
        : value;
    }
    if (!isPlainObject(value)) return value;

    let result = value;
    for (const key of [activeDevice, locale]) {
      if (
        key &&
        Object.prototype.hasOwnProperty.call(result, key) &&
        isPlainObject(result[key])
      ) {
        result = {...result, ...result[key]};
        delete result[key];
      }
    }
    for (const key of Object.keys(result)) {
      // 未选中的变体保留原始配置，以免在其它环境下使用时叠加覆写。
      if (
        key === 'mobile' ||
        key === 'pc' ||
        /^[a-z]{2,3}[-_][A-Z]{2}$/.test(key)
      )
        continue;
      let child = result[key];
      if (
        key === 'args' &&
        (result.actionType === 'dialog' || result.actionType === 'drawer') &&
        isPlainObject(child)
      ) {
        const slot = result.actionType;
        const projected = visit(child[slot]);
        if (projected !== child[slot]) child = {...child, [slot]: projected};
      } else if (
        (dictionaryKeys.has(key) ||
          (key === 'map' &&
            (result.type === 'mapping' || result.type === 'map'))) &&
        isPlainObject(child)
      ) {
        const entries = Object.entries(child).map(([name, item]) => [
          name,
          visit(item)
        ]);
        if (entries.some(([name, item]) => item !== child[name]))
          child = Object.fromEntries(entries);
      } else if (
        (configKeys.has(key) ||
          (key === 'overflow' && result.type === 'nav')) &&
        !(key === 'schema' && result.type === 'amis') &&
        !(
          (key === 'items' || key === 'rows') &&
          recordRenderers.has(result.type)
        )
      ) {
        child = visit(child);
      }
      if (child !== result[key]) {
        if (result === value) result = {...value};
        result[key] = child;
      }
    }
    return result;
  }
  return visit(schema);
}

/** 每个原始 schema 资源投影一次，业务显式文本映射沿用 replaceText 合同。 */
export function projectSchema(
  schema: any,
  options: SchemaProjectionOptions
): any {
  return replaceText(
    envOverwrite(schema, options.locale, options.device),
    options.replaceText,
    options.replaceTextIgnoreKeys
  );
}
