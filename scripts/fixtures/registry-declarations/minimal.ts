import type {} from 'prismui-framework/lib/SchemaMinimal';
import type {
  SchemaObject,
  SchemaCollection
} from 'prismui-framework/lib/Schema';
import type {AMISAction} from 'prismui-core/lib/schema';

declare module 'prismui-core/lib/schema' {
  interface SchemaRegistry {
    'minimal-card': {type: 'minimal-card'; value: number};
  }
  interface ActionRegistry {
    'minimal.save': {actionType: 'minimal.save'; args: {id: number}};
  }
}
const card: SchemaObject = {type: 'minimal-card', value: 1};
const collection: SchemaCollection = [card];
const save: AMISAction = {actionType: 'minimal.save', args: {id: 1}};
const page: SchemaObject = {
  type: 'page',
  body: card,
  onEvent: {click: {actions: [save]}}
};
// @ts-expect-error Minimal schemas retain custom required properties.
const missing: SchemaObject = {type: 'minimal-card'};
// @ts-expect-error Minimal schemas retain strict action arguments.
const wrong: AMISAction = {actionType: 'minimal.save', args: {id: 'one'}};
export {card, collection, page};
