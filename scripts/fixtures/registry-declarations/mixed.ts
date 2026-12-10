import './legacy';
import './modern';
import type {SchemaRegistry, ActionRegistry} from 'prismui-framework';
import type {
  AMISSchemaType,
  AMISActionType,
  AMISSchemaRegistry
} from 'prismui-core';
import type {AMISActionRegistry} from 'prismui-core/lib/schema';

const oldRenderer: AMISSchemaType = 'legacy-card';
const newRenderer: AMISSchemaType = 'document-card';
const oldAction: AMISActionType = 'printDocument';
const newAction: AMISActionType = 'printFile';
const allRendererKeys: keyof AMISSchemaRegistry = oldRenderer;
const allActionKeys: keyof AMISActionRegistry = oldAction;
const newRendererKey: keyof SchemaRegistry = newRenderer;
const newActionKey: keyof ActionRegistry = newAction;
// The new interfaces contain extensions declared on them, not legacy members.
// @ts-expect-error Legacy-only keys are read through the aggregate registry.
const legacyRendererKey: keyof SchemaRegistry = oldRenderer;
// @ts-expect-error Legacy-only keys are read through the aggregate registry.
const legacyActionKey: keyof ActionRegistry = oldAction;
export {allRendererKeys, allActionKeys, newRendererKey, newActionKey};
