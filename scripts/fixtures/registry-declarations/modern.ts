import type {
  ActionRegistry,
  SchemaRegistry,
  AMISAction,
  AMISSchema,
  AMISActionRegistry,
  AMISSchemaRegistry
} from 'prismui-core';
import type {SchemaObject, SchemaType, Action} from 'prismui-framework';
import type {SchemaRegistry as DeepRegistry} from 'prismui-core/lib/schema';

declare module 'prismui-core' {
  interface SchemaRegistry {
    'document-card': {type: 'document-card'; documentId: string};
  }
}
declare module 'prismui-core/lib/schema' {
  interface ActionRegistry {
    printFile: {
      actionType: 'printFile';
      componentId: string;
      args: {copies: number};
    };
  }
}

const card = {type: 'document-card', documentId: 'invoice'} as const;
const schema: AMISSchema = card;
const publicSchema: SchemaObject = card;
const direct: AMISSchemaRegistry['document-card'] = card;
const modern: SchemaRegistry['document-card'] = card;
const deep: DeepRegistry['document-card'] = card;
const rendererType: SchemaType = 'document-card';
const action: AMISAction = {
  actionType: 'printFile',
  componentId: 'printer',
  args: {copies: 2}
};
const legacyAction: AMISActionRegistry['printFile'] = action;
const modernAction: ActionRegistry['printFile'] = action;
const page: SchemaObject = {
  type: 'page',
  body: card,
  onEvent: {click: {actions: [action]}}
};
// The existing Action type continues to describe a button action.
const button: Action = {type: 'button', actionType: 'submit'};
// @ts-expect-error New extensions retain required fields.
const missing: AMISSchema = {type: 'document-card'};
// @ts-expect-error Custom action componentId remains required.
const missingTarget: AMISAction = {actionType: 'printFile', args: {copies: 2}};
// @ts-expect-error Custom action arguments retain their types.
const wrong: AMISAction = {
  actionType: 'printFile',
  componentId: 'p',
  args: {copies: 'two'}
};
// @ts-expect-error Unknown renderer names remain invalid.
const unknown: SchemaObject = {type: 'not-registered'};
// @ts-expect-error Unknown event actions remain invalid.
const unknownAction: AMISAction = {actionType: 'not-registered'};
export {
  schema,
  publicSchema,
  direct,
  modern,
  deep,
  rendererType,
  legacyAction,
  modernAction,
  page,
  button
};
