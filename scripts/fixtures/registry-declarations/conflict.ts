import type {} from 'prismui-core/lib/schema';
declare module 'prismui-core/lib/schema' {
  interface SchemaRegistry {
    'conflicting-card': {type: 'conflicting-card'; value: number};
  }
  interface AMISSchemaRegistry {
    'conflicting-card': {type: 'conflicting-card'; value: string};
  }
  interface ActionRegistry {
    'conflicting-action': {
      actionType: 'conflicting-action';
      args: {id: number};
    };
  }
  interface AMISActionRegistry {
    'conflicting-action': {
      actionType: 'conflicting-action';
      args: {id: string};
    };
  }
}
