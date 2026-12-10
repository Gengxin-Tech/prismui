import type {AMISAction, AMISSchema} from 'prismui-core';
import type {SchemaObject, SchemaCollection} from 'prismui-framework';
import type {AMISSchemaRegistry} from 'prismui-core/lib/schema';

declare module 'prismui-core/lib/schema' {
  interface AMISSchemaRegistry {
    'legacy-card': {type: 'legacy-card'; title: string};
  }
  interface AMISActionRegistry {
    printDocument: {actionType: 'printDocument'; args: {templateId: string}};
  }
}

const card = {type: 'legacy-card', title: 'Invoice'} as const;
const schema: AMISSchema = card;
const publicSchema: SchemaObject = card;
const collection: SchemaCollection = [card];
const direct: AMISSchemaRegistry['legacy-card'] = card;
const action: AMISAction = {
  actionType: 'printDocument',
  args: {templateId: 'invoice'}
};
const page: SchemaObject = {
  type: 'page',
  body: card,
  onEvent: {click: {actions: [action]}}
};
// @ts-expect-error Legacy extensions retain required fields.
const missing: AMISSchema = {type: 'legacy-card'};
// @ts-expect-error Legacy actions retain nested argument types.
const wrong: AMISAction = {actionType: 'printDocument', args: {templateId: 1}};
// @ts-expect-error Unknown renderer names remain invalid.
const unknown: SchemaObject = {type: 'not-registered'};
// @ts-expect-error Unknown event actions remain invalid.
const unknownAction: AMISAction = {actionType: 'not-registered'};
export {schema, publicSchema, collection, direct, page};
