import type {
  SchemaObject,
  SchemaRegistry,
  ActionRegistry
} from 'prismui-framework';
import type {AMISAction, AMISSchemaRegistry} from 'prismui-core';
import type {SchemaRegistry as DeepRegistry} from 'prismui-core/lib/schema.js';

declare module 'prismui-core/lib/schema.js' {
  interface SchemaRegistry {
    'esm-card': {type: 'esm-card'; documentId: string};
  }
  interface ActionRegistry {
    'esm.print': {actionType: 'esm.print'; args: {id: number}};
  }
}

const card = {type: 'esm-card', documentId: 'invoice'} as const;
const schema: SchemaObject = card;
const aggregate: AMISSchemaRegistry['esm-card'] = card;
const registry: SchemaRegistry['esm-card'] = card;
const deep: DeepRegistry['esm-card'] = card;
const action: AMISAction = {actionType: 'esm.print', args: {id: 1}};
const actionRegistry: ActionRegistry['esm.print'] = action;
const page: SchemaObject = {
  type: 'page',
  body: card,
  onEvent: {click: {actions: [action]}}
};
// @ts-expect-error ESM extensions retain required fields.
const missing: SchemaObject = {type: 'esm-card'};
// @ts-expect-error ESM actions retain argument types.
const wrong: AMISAction = {actionType: 'esm.print', args: {id: 'one'}};
export {schema, aggregate, registry, deep, actionRegistry, page};
