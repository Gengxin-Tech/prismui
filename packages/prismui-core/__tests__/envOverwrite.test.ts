import {envOverwrite, projectSchema} from '../src/envOverwrite';

it('projects the root and composes device before locale', () => {
  const raw = {
    'type': 'page',
    'title': 'Base',
    'mobile': {'title': 'Mobile', 'en-US': {title: 'English mobile'}},
    'en-US': {title: 'English'},
    'body': [
      {
        'type': 'tpl',
        'tpl': 'Base',
        'mobile': {tpl: 'Mobile'},
        'en-US': {tpl: 'English'}
      }
    ]
  };
  expect(envOverwrite(raw, 'en-US', 'mobile')).toEqual({
    type: 'page',
    title: 'English mobile',
    body: [{type: 'tpl', tpl: 'English'}]
  });
  expect(raw.title).toBe('Base');
  expect(raw.mobile['en-US'].title).toBe('English mobile');
});

it('honors explicit pc on a narrow viewport and resolves default device per call', () => {
  const matchMedia = window.matchMedia;
  let mobile = true;
  window.matchMedia = jest.fn().mockImplementation(() => ({matches: mobile}));
  try {
    const raw = {
      type: 'tpl',
      tpl: 'Base',
      mobile: {tpl: 'Mobile'},
      pc: {tpl: 'Desktop'}
    };
    expect(envOverwrite(raw, undefined, 'pc').tpl).toBe('Desktop');
    expect(envOverwrite(raw).tpl).toBe('Mobile');
    mobile = false;
    expect(envOverwrite(raw).tpl).toBe('Desktop');
  } finally {
    window.matchMedia = matchMedia;
  }
});

it('preserves business data, defaults, values, API inputs and static records', () => {
  const record = Object.freeze({
    'mobile': {enabled: true},
    'en-US': {currency: 'USD'},
    'name': 'Raw'
  });
  const raw = Object.freeze({
    type: 'table',
    data: record,
    defaultData: record,
    defaultParams: record,
    value: record,
    items: [record],
    rows: [record],
    scaffold: record,
    copyData: record,
    api: {url: '/api', data: record},
    columns: [{'name': 'name', 'label': 'Name', 'en-US': {label: 'English'}}]
  });
  const projected = envOverwrite(raw, 'en-US', 'mobile');
  for (const key of [
    'data',
    'defaultData',
    'defaultParams',
    'value',
    'items',
    'rows',
    'scaffold',
    'copyData',
    'api'
  ]) {
    expect(projected[key]).toBe((raw as any)[key]);
  }
  expect(projected.columns[0].label).toBe('English');
});

it('projects option labels and standard custom renderer slots while retaining unknown metadata', () => {
  const value = {'mobile': {business: true}, 'en-US': {business: 'English'}};
  const raw = {
    type: 'custom-picker',
    settings: {'label': 'Base', 'en-US': {label: 'English'}},
    body: {'type': 'tpl', 'tpl': 'Base', 'en-US': {tpl: 'English'}},
    options: [
      {
        'label': 'Base',
        value,
        'en-US': {label: 'English'},
        'children': [{label: 'Child', value, mobile: {label: 'Mobile child'}}]
      }
    ]
  };
  const result = envOverwrite(raw, 'en-US', 'mobile');
  expect(result.settings).toBe(raw.settings);
  expect(result.body.tpl).toBe('English');
  expect(result.options[0].label).toBe('English');
  expect(result.options[0].children[0].label).toBe('Mobile child');
  expect(result.options[0].value).toBe(value);
});

it('preserves action arguments while projecting legacy dialog and drawer schemas', () => {
  const value = {mobile: {business: true}};
  const raw = {
    type: 'button',
    actionType: 'dialog',
    args: {
      value,
      dialog: {
        'title': 'Base',
        'en-US': {title: 'English'},
        'body': {type: 'tpl', tpl: 'Content'}
      }
    }
  };
  const result = envOverwrite(raw, 'en-US', 'pc');
  expect(result.args.value).toBe(value);
  expect(result.args.dialog.title).toBe('English');
});

it('applies replaceText once after overrides and preserves its ignore predicate', () => {
  const raw = {'type': 'tpl', 'tpl': 'A', 'en-US': {tpl: 'B'}, 'name': 'B'};
  expect(
    projectSchema(raw, {
      locale: 'en-US',
      device: 'pc',
      replaceText: {B: 'BB'},
      replaceTextIgnoreKeys: key => key === 'name'
    })
  ).toEqual({type: 'tpl', tpl: 'BB', name: 'B'});
  expect(raw.tpl).toBe('A');
});

it('returns unmodified references when there are no applicable overrides', () => {
  const raw = {type: 'tpl', tpl: 'Base'};
  expect(envOverwrite(raw, 'en-US', 'pc')).toBe(raw);
  expect(envOverwrite(null, 'en-US', 'pc')).toBeNull();
  expect(envOverwrite('Plain text', 'en-US', 'pc')).toBe('Plain text');
});

it('traverses each.items, vbox.rows and matrix row labels as configuration', () => {
  const variant = {'type': 'tpl', 'tpl': 'Base', 'en-US': {tpl: 'English'}};
  expect(
    envOverwrite({type: 'each', items: variant}, 'en-US', 'pc').items.tpl
  ).toBe('English');
  expect(
    envOverwrite({type: 'vbox', rows: [variant]}, 'en-US', 'pc').rows[0].tpl
  ).toBe('English');
  expect(
    envOverwrite(
      {
        type: 'matrix-checkboxes',
        rows: [{'label': 'Base', 'en-US': {label: 'English'}}]
      },
      'en-US',
      'pc'
    ).rows[0].label
  ).toBe('English');
});

const nestedTemplate = {
  'type': 'tpl',
  'tpl': 'Base',
  'mobile': {tpl: 'Phone'},
  'zh-CN': {tpl: 'Chinese'}
};

it.each([
  ['mapping', {type: 'mapping', map: {open: nestedTemplate}}, ['map', 'open']],
  ['map alias', {type: 'map', map: {open: nestedTemplate}}, ['map', 'open']],
  [
    'combo conditions',
    {type: 'combo', conditions: [{test: 'true', items: [nestedTemplate]}]},
    ['conditions', 0, 'items', 0]
  ],
  ['switch onText', {type: 'switch', onText: nestedTemplate}, ['onText']],
  ['switch offText', {type: 'switch', offText: nestedTemplate}, ['offText']],
  ['slider left', {type: 'slider', left: nestedTemplate}, ['left']],
  ['slider right', {type: 'slider', right: nestedTemplate}, ['right']],
  [
    'selected list option',
    {type: 'list-select', activeItemSchema: nestedTemplate},
    ['activeItemSchema']
  ],
  [
    'navigation overflow',
    {type: 'nav', overflow: {overflowSuffix: nestedTemplate}},
    ['overflow', 'overflowSuffix']
  ],
  [
    'table view cells',
    {type: 'table-view', trs: [{tds: [{body: nestedTemplate}]}]},
    ['trs', 0, 'tds', 0, 'body']
  ],
  [
    'tree node template',
    {type: 'input-tree', nodeDisplayTpl: nestedTemplate},
    ['nodeDisplayTpl']
  ],
  [
    'custom tree node template',
    {type: 'tree-editor', nodeDisplayTpl: nestedTemplate},
    ['nodeDisplayTpl']
  ]
])('projects supported nested schema in %s', (_name, schema, path) => {
  const read = (value: any) =>
    (path as Array<string | number>).reduce((node, key) => node[key], value);
  const original = JSON.stringify(schema);
  expect(read(envOverwrite(schema, 'en-US', 'mobile')).tpl).toBe('Phone');
  expect(read(envOverwrite(schema, 'zh-CN', 'pc')).tpl).toBe('Chinese');
  expect(JSON.stringify(schema)).toBe(original);
});

it('preserves mapping keys named after variants and business fields', () => {
  const keys = ['mobile', 'pc', 'data', 'value', 'map', 'zh-CN'];
  const schema = {
    type: 'mapping',
    map: Object.fromEntries(keys.map(key => [key, nestedTemplate]))
  };
  const result = envOverwrite(schema, 'zh-CN', 'mobile');
  expect(Object.keys(result.map)).toEqual(keys);
  for (const key of keys) {
    expect(result.map[key].tpl).toBe('Chinese');
  }
});

it('keeps configuration-like keys opaque in business values and unknown metadata', () => {
  const business = Object.freeze({
    map: {'mobile': nestedTemplate, 'zh-CN': nestedTemplate},
    conditions: [{items: [nestedTemplate]}],
    trs: [{tds: [{body: nestedTemplate}]}],
    nodeDisplayTpl: nestedTemplate,
    onText: nestedTemplate,
    offText: nestedTemplate
  });
  const schema = {
    type: 'custom',
    data: business,
    value: business,
    settings: business,
    map: business.map,
    api: {url: '/api', data: business},
    body: {type: 'switch', onText: nestedTemplate}
  };
  const result = envOverwrite(schema, 'zh-CN', 'mobile');
  expect(result.data).toBe(business);
  expect(result.value).toBe(business);
  expect(result.settings).toBe(business);
  expect(result.map).toBe(business.map);
  expect(result.api).toBe(schema.api);
  expect(result.body.onText.tpl).toBe('Chinese');
});
