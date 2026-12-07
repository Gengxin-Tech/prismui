const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {createRequire} = require('node:module');
// Vite is a Node plugin. Load it before the UI harness installs DOM globals.
const plugin = require('vite-plugin-prismui');
const harnessRequire = createRequire(
  process.env.PRISMUI_VERIFY_REPO + '/package.json'
);
const {JSDOM} = harnessRequire('jsdom');
const dom = new JSDOM('<!doctype html><body></body>', {
  url: 'http://localhost/',
  pretendToBeVisual: true
});
for (const key of [
  'window',
  'document',
  'navigator',
  'location',
  'localStorage',
  'HTMLElement',
  'HTMLAnchorElement',
  'Element',
  'getComputedStyle',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'MutationObserver'
]) {
  Object.defineProperty(globalThis, key, {
    value: dom.window[key],
    configurable: true,
    writable: true
  });
}
for (const key of Object.getOwnPropertyNames(dom.window).filter(key =>
  /^(HTML.*Element|.*Event)$/.test(key)
)) {
  globalThis[key] = dom.window[key];
}
// JSDOM lacks DragEvent. These import checks only evaluate its class metadata.
globalThis.DragEvent = dom.window.DragEvent || dom.window.MouseEvent;
// Visibility is covered in Chromium. JSDOM needs the observer API for RootLoader.
globalThis.IntersectionObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

async function verify() {
  const coreRequire = createRequire(require.resolve('prismui-core'));
  const jsonViewerRequire = createRequire(
    coreRequire.resolve('@uiw/react-json-view')
  );
  assert.equal(
    typeof jsonViewerRequire('@babel/runtime/helpers/regeneratorRuntime'),
    'function'
  );
  assert.equal(typeof plugin, 'function');
  assert.equal(plugin().name, 'vite-plugin-prismui');
  const resolveId = plugin().resolveId;
  const resolveContext = {resolve: async id => ({id})};
  assert.equal(await resolveId.call(resolveContext, './page.amis.json'), null);
  assert.equal(
    await resolveId.call(resolveContext, './page.amis.json?react'),
    '\0./page.amis.json.amisr.jsx'
  );
  const parser = require('prismui-postcss');
  assert.equal(parser.parse('.card { color: red }').nodes[0].selector, '.card');
  const browser = {exports: {}};
  vm.runInNewContext(
    fs.readFileSync(require.resolve('prismui-postcss'), 'utf8'),
    {exports: browser.exports, module: browser}
  );
  assert.equal(browser.exports.parse('').nodes.length, 0);
  assert.throws(() => browser.exports.parse('.card {'), /Unclosed block/);
  const i18n = require('prismui-i18n-runtime');
  assert.equal(typeof i18n.currentLocale(), 'string');
  assert.equal(
    i18n.translate('Hello {{name}}', {data: {name: 'PrismUI'}}),
    'Hello PrismUI'
  );

  for (const specifier of [
    'prismui-framework/lib/renderers/Table2',
    'prismui-core/lib/store',
    'prismui-core/lib/utils',
    'prismui-core/lib/actions',
    'prismui-core/lib/utils/helper.js',
    'prismui-framework/lib/renderers/Dialog.js',
    'prismui-editor-core/lib/store/editor',
    'prismui-editor-core/lib/util',
    'prismui-editor-core/lib/util.js',
    'prismui-ui/lib/components/Form.js',
    'prismui-editor-core/lib/dnd',
    'prismui-editor-core/lib/layout',
    'prismui-editor-core/lib/locale',
    'prismui-editor-core/lib/icons',
    'prismui-ui/lib/components',
    'prismui-ui/lib/components/json-schema',
    'prismui-ui/lib/components/condition-builder',
    'prismui-ui/lib/components/schema-editor',
    'prismui-ui/lib/components/virtual-list',
    'prismui-ui/lib/components/menu',
    'prismui-ui/lib/components/table',
    'prismui-ui/lib/hooks',
    'prismui-ui/lib/utils',
    'prismui-ui/lib/helper.css',
    'prismui-ui/lib/themes/cxd.css',
    'prismui-ui/scss/_functions.scss',
    'prismui-editor-core/scss/editor.scss',
    'prismui-office-viewer/dist/office.css'
  ]) {
    assert.ok(fs.existsSync(require.resolve(specifier)), specifier);
  }
  assert.equal(
    typeof require('prismui-core/lib/store').FormStore.create,
    'function'
  );
  assert.equal(
    typeof require('prismui-core/lib/utils').createObject,
    'function'
  );
  assert.equal(
    typeof require('prismui-core/lib/actions').registerAction,
    'function'
  );
  assert.equal(
    typeof require('prismui-editor-core/lib/store/editor').MainStore.create,
    'function'
  );
  assert.equal(
    typeof require('prismui-framework/lib/renderers/Table2').TableRenderer,
    'function'
  );
  for (const name of ['dnd', 'layout', 'locale', 'icons']) {
    const short = `prismui-editor-core/${name}`;
    const long = `prismui-editor-core/lib/${name}`;
    assert.equal(require.resolve(short), require.resolve(long));
    assert.strictEqual(require(short), require(long));
  }

  const React = require('react');
  const {createRoot} = require('react-dom/client');
  const {observer} = require('mobx-react');
  const {observable, observe, runInAction} = require('mobx');
  const {destroy} = require('mobx-state-tree');
  const {
    StoreNode,
    TableStore,
    ServiceStore,
    registerRenderer,
    render: renderSchema
  } = require('prismui-core');
  const core = require('prismui-core');
  require('prismui-ui/lib/locale/zh-CN');
  const translate = core.makeTranslator('zh-CN');
  assert.equal(translate('JsonDataEditor.syntaxError'), 'JSON 格式错误');
  assert.equal(translate('validate.notEquals'), '输入的数据不能与 $1 相同');
  const rawSchema = {
    'type': 'tpl',
    'tpl': 'Base',
    'mobile': {tpl: 'Mobile'},
    'en-US': {tpl: 'English'}
  };
  assert.equal(
    core.projectSchema(rawSchema, {locale: 'en-US', device: 'mobile'}).tpl,
    'English'
  );
  assert.equal(rawSchema.tpl, 'Base');
  const form = core.FormStore.create(
    {id: 'installed-external-errors', storeType: core.FormStore.name},
    {
      translate: key => key
    }
  );
  form.setExternalErrors({late: 'Remote error'}, 'remote');
  assert.equal(form.valid, false);
  assert.deepEqual(form.errors.late, ['Remote error']);
  form.clearExternalErrors('remote');
  assert.equal(form.valid, true);
  destroy(form);
  require('prismui-framework');
  assert.ok(core.getRendererByName('json-data-editor'));
  const childIds = Array.from(
    {length: 256},
    (_, index) => `installed-child-${index}`
  );
  const parent = StoreNode.create({
    id: 'installed-parent',
    storeType: 'test',
    childrenIds: childIds
  });
  let removedChildren = 0;
  let addedChildren = 0;
  const stopObservingChildren = observe(parent.childrenIds, change => {
    if (change.type === 'splice') {
      removedChildren += change.removedCount;
      addedChildren += change.addedCount;
    }
  });
  childIds.forEach(id => parent.removeChildId(id));
  assert.equal(parent.childrenIds.length, 0);
  assert.equal(removedChildren, childIds.length);
  assert.equal(addedChildren, 0);
  stopObservingChildren();
  destroy(parent);
  const {UniqueGroup} = require('prismui-core/lib/store/combo');
  const unique = UniqueGroup.create({name: 'installed', itemsRef: childIds});
  let removedUnique = 0;
  let addedUnique = 0;
  const stopUnique = observe(unique.itemsRef, change => {
    if (change.type === 'splice') {
      removedUnique += change.removedCount;
      addedUnique += change.addedCount;
    }
  });
  childIds.forEach(id => unique.removeItem({id}));
  assert.equal(unique.itemsRef.length, 0);
  assert.equal(removedUnique, childIds.length);
  assert.equal(addedUnique, 0);
  stopUnique();
  destroy(unique);
  const {
    addStore,
    getStoreById,
    removeStore
  } = require('prismui-core/lib/store/manager');
  const managed = addStore(
    StoreNode.create({id: 'installed-managed', storeType: 'test'})
  );
  removeStore(managed);
  removeStore(managed);
  assert.equal(getStoreById('installed-managed'), undefined);
  const {
    TableBodyBase
  } = require('prismui-framework/lib/renderers/Table/TableBody');
  const model = observable({label: 'first'});
  class CustomBody extends TableBodyBase {
    render() {
      return React.createElement(
        React.Fragment,
        null,
        super.render(),
        React.createElement('caption', null, model.label)
      );
    }
  }
  const Custom = observer(CustomBody);
  const store = TableStore.create({id: 'packed', storeType: 'table'}, {});
  const root = createRoot(
    document.body.appendChild(document.createElement('div'))
  );
  React.act(() =>
    root.render(
      React.createElement(
        'table',
        null,
        React.createElement(Custom, {
          store,
          rows: [],
          columns: [],
          classnames: value => value
        })
      )
    )
  );
  assert.match(document.body.textContent, /first/);
  React.act(() =>
    runInAction(() => {
      model.label = 'updated';
    })
  );
  assert.match(document.body.textContent, /updated/);
  React.act(() => root.unmount());

  // CommonJS consumption loads the renderers used by the root synchronously.
  for (const file of [
    'Tpl',
    'Spinner',
    'Form/Group',
    'Container',
    'DropDownButton',
    'Plain',
    'Alert'
  ]) {
    require('prismui-framework/lib/renderers/' + file);
  }
  for (const [file, name] of [
    ['Dialog', 'DialogRendererBase'],
    ['Drawer', 'DrawerRendererBase'],
    ['CRUD', 'CRUDRendererBase'],
    ['Service', 'ServiceRendererBase'],
    ['Form/InputTable', 'TableControlRendererBase'],
    ['Table', 'TableRendererBase']
  ]) {
    assert.equal(
      typeof require('prismui-framework/lib/renderers/' + file)[name],
      'function'
    );
  }

  class NativeParent extends React.Component {
    get label() {
      return model.label;
    }
    render() {
      return React.createElement('span', null, this.label);
    }
  }
  registerRenderer({
    type: 'installed-native-parent',
    component: NativeParent,
    storeType: ServiceStore.name
  });
  class NativeChild extends NativeParent {
    render() {
      return React.createElement('section', null, super.render());
    }
  }
  for (const type of [
    'installed-native-child',
    'installed-native-child-again'
  ]) {
    registerRenderer({
      type,
      component: NativeChild,
      storeType: ServiceStore.name
    });
  }
  const nativeHost = document.body.appendChild(document.createElement('div'));
  const nativeRoot = createRoot(nativeHost);
  await React.act(async () =>
    nativeRoot.render(renderSchema({type: 'installed-native-child-again'}))
  );
  await React.act(async () => {
    await new Promise(resolve => requestAnimationFrame(resolve));
  });
  assert.equal(nativeHost.textContent, 'updated');
  React.act(() =>
    runInAction(() => {
      model.label = 'native updated';
    })
  );
  assert.equal(nativeHost.textContent, 'native updated');
  assert.equal(
    Object.getPrototypeOf(NativeChild.prototype),
    NativeParent.prototype
  );
  React.act(() => nativeRoot.unmount());

  const templateHost = document.body.appendChild(document.createElement('div'));
  const templateRoot = createRoot(templateHost);
  const templateTree = (revision, label = 'Department') =>
    renderSchema(
      {
        type: 'tpl',
        tpl: '<span data-click-target>${label}</span>',
        className: `revision-${revision}`
      },
      {data: {revision, label}},
      {session: 'template-dom-consumer'}
    );
  await React.act(async () => templateRoot.render(templateTree(0)));
  const clickTarget = templateHost.querySelector('[data-click-target]');
  assert.ok(clickTarget);
  let clicks = 0;
  clickTarget.addEventListener('click', () => clicks++);
  clickTarget.dispatchEvent(
    new window.MouseEvent('mousedown', {bubbles: true})
  );
  clickTarget.dispatchEvent(new window.MouseEvent('mouseup', {bubbles: true}));
  await React.act(async () => templateRoot.render(templateTree(1)));
  assert.ok(templateHost.querySelector('.revision-1'));
  assert.strictEqual(
    templateHost.querySelector('[data-click-target]'),
    clickTarget
  );
  assert.equal(clickTarget.isConnected, true);
  clickTarget.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
  assert.equal(clicks, 1);
  await React.act(async () => templateRoot.render(templateTree(2, 'Employee')));
  assert.equal(
    templateHost.querySelector('[data-click-target]').textContent,
    'Employee'
  );
  React.act(() => templateRoot.unmount());
  core.clearStoresCache('template-dom-consumer');
  dom.window.close();
  console.log(
    'Installed tarballs: parser, i18n, child and unique disposal, manager cleanup, editor aliases, renderer exports, super.render, observable updates and template DOM identity passed.'
  );
}
verify().catch(error => {
  console.error(error);
  dom.window.close();
  process.exitCode = 1;
});
