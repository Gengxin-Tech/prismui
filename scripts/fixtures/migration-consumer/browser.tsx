import React from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {observable, runInAction} from 'mobx';
import {destroy, getSnapshot} from 'mobx-state-tree';
import {
  registerRenderer,
  ServiceStore,
  render as renderSchema
} from 'prismui-core';
import 'prismui-framework';
import 'prismui-framework/lib/renderers/Form/InputText';
import 'prismui-framework/lib/renderers/Form/Combo';
import 'prismui-framework/lib/renderers/Table';
import Form from 'prismui-ui/lib/components/Form';
import Combo from 'prismui-ui/lib/components/Combo';
import InputTable from 'prismui-ui/lib/components/InputTable';
import PopUp from 'prismui-ui/lib/components/PopUp';
import InputJSONSchema from 'prismui-ui/lib/components/json-schema';
import {MainStore} from 'prismui-editor-core/lib/store/editor';
import {EditorManager} from 'prismui-editor-core/lib/manager';
import {EditorDNDManager} from 'prismui-editor-core/dnd';
import {EditorDNDManager as LegacyEditorDNDManager} from 'prismui-editor-core/lib/dnd';

const results: string[] = [];
const host = document.body.appendChild(document.createElement('main'));
const root = createRoot(host);
const status = document.body.appendChild(document.createElement('output'));
async function check(condition: () => unknown, message: string) {
  const deadline = performance.now() + 5000;
  while (!condition()) {
    if (performance.now() >= deadline) throw new Error(message);
    await new Promise(resolve => requestAnimationFrame(resolve));
  }
  results.push(message);
}
async function show(element: React.ReactNode) {
  await update(async () => {
    root.render(element);
  });
  await update(async () => {
    await new Promise(resolve => requestAnimationFrame(resolve));
  });
}
async function update(callback: () => Promise<void>) {
  if (
    process.env.NODE_ENV !== 'production' &&
    typeof React.act === 'function'
  ) {
    await React.act(callback);
  } else {
    let pending: Promise<void> | undefined;
    flushSync(() => {
      pending = callback();
    });
    await pending;
  }
}
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

async function run() {
  await check(
    () => Object.is(EditorDNDManager, LegacyEditorDNDManager),
    'Editor aliases share the installed ESM entry'
  );
  const model = observable({label: 'first'});
  class Parent extends React.Component<any> {
    helper() {
      return model.label;
    }
    render() {
      return <span>{this.helper()}</span>;
    }
  }
  registerRenderer({
    type: 'consumer-parent',
    storeType: ServiceStore.name,
    component: Parent
  });
  class Child extends Parent {
    render() {
      return <section>{super.render()}</section>;
    }
  }
  registerRenderer({
    type: 'consumer-child',
    storeType: ServiceStore.name,
    component: Child
  });
  await show(renderSchema({type: 'consumer-child'}));
  await update(async () => {
    runInAction(() => {
      model.label = 'updated';
    });
  });
  await check(
    () => host.textContent === 'updated',
    'Renderer inheritance and observable updates'
  );

  const table = (column: object) =>
    renderSchema({
      type: 'table',
      data: {items: [{label: 'Browser row'}]},
      columns: [{name: 'label', label: 'Label', ...column}]
    });
  await show(table({}));
  await show(table({trackExpression: '${label}'}));
  await show(table({}));
  await check(
    () =>
      host.textContent?.includes('Browser row') &&
      !host.textContent.includes('Rendered fewer hooks'),
    'Dynamic table tracking expressions'
  );

  let scope: any;
  await show(
    renderSchema(
      {
        type: 'form',
        name: 'consumerForm',
        body: [
          {type: 'input-text', name: 'name'},
          {
            type: 'combo',
            name: 'profile',
            multiple: false,
            value: {email: ''},
            items: [{type: 'input-text', name: 'email'}]
          }
        ]
      },
      {key: 'consumerForm', scopeRef: (value: any) => (scope = value)},
      {session: 'consumer-browser'}
    )
  );
  await check(
    () =>
      scope?.getComponentByName('consumerForm') &&
      host.querySelector('[name="email"]'),
    'Form schema and nested fields are ready'
  );
  const form = scope.getComponentByName('consumerForm');
  const errors = Object.freeze({
    'name': Object.freeze(['Name error']),
    'profile.email': Object.freeze([
      {msg: 'Email required', rule: 'required'},
      {msg: 'Email duplicate', rule: 'unique'}
    ]),
    'missing': Object.freeze([{msg: 'Unknown field', rule: 'remote'}])
  });
  await update(async () => {
    form.setErrors(errors);
  });
  await check(
    () =>
      host.textContent?.includes('Email required') &&
      host.textContent.includes('Email duplicate'),
    'Nested structured form errors'
  );
  await check(
    () =>
      host.textContent?.includes('Unknown field') &&
      Object.keys(errors).length === 3,
    'Frozen caller error map and readable summary'
  );
  await update(async () => {
    form.clearErrors();
  });
  await check(
    () =>
      form.props.store.valid && !host.textContent?.includes('Unknown field'),
    'Error clearing restores form validity'
  );

  const submitted: string[] = [];
  const ref = React.createRef<any>();
  let methods: any;
  const child = (value: any) => {
    methods = value;
    return <span>UI form</span>;
  };
  await show(
    <Form ref={ref} onSubmit={() => submitted.push('old')}>
      {child}
    </Form>
  );
  await show(
    <Form
      ref={ref}
      autoSubmit
      onChange={() => {}}
      onSubmit={() => submitted.push('latest')}
    >
      {child}
    </Form>
  );
  await update(async () => {
    methods.setValue('name', 'pending');
  });
  await show(
    <Form
      ref={ref}
      autoSubmit
      onChange={() => {}}
      onSubmit={() => submitted.push('newest')}
    >
      {child}
    </Form>
  );
  await update(async () => {
    await new Promise(resolve => setTimeout(resolve, 300));
  });
  await check(
    () => submitted.join(',') === 'newest',
    'Queued autoSubmit uses latest callback'
  );
  await show(
    <Form ref={ref} onSubmit={() => submitted.push('manual')}>
      {child}
    </Form>
  );
  await update(async () => {
    await ref.current.submit();
  });
  await check(
    () => submitted.join(',') === 'newest,manual',
    'Dynamic autoSubmit and imperative submission'
  );

  let finish!: () => void;
  const waiting = new Promise<void>(resolve => {
    finish = resolve;
  });
  let completed = false;
  let formState: any;
  const stateChild = (value: any) => {
    formState = value.formState;
    return <span>{formState.isSubmitting ? 'Submitting' : 'Ready'}</span>;
  };
  await show(
    <Form key="async-form" ref={ref} onSubmit={() => waiting}>
      {stateChild}
    </Form>
  );
  let submission!: Promise<any>;
  await update(async () => {
    submission = ref.current.submit();
    submission.then(() => {
      completed = true;
    });
  });
  await check(
    () => host.textContent === 'Submitting' && !completed,
    'Imperative submit waits for the asynchronous callback'
  );
  await update(async () => {
    finish();
    await submission;
  });
  await check(
    () => completed && !formState.isSubmitting,
    'Asynchronous submission completes with settled form state'
  );
  const failure = new Error('Consumer submission failed');
  await show(
    <Form key="async-form" ref={ref} onSubmit={() => Promise.reject(failure)}>
      {stateChild}
    </Form>
  );
  let rejected: unknown;
  await update(async () => {
    try {
      await ref.current.submit();
    } catch (error) {
      rejected = error;
    }
  });
  await check(
    () => rejected === failure && !formState.isSubmitting,
    'Submission rejection reaches the imperative caller'
  );
  let invalidResult: unknown;
  await show(
    <Form key="validator-form" ref={ref} value={{name: 'invalid'}}>
      {value => {
        formState = value.formState;
        void formState.isSubmitting;
        value.register('name', {
          validate: async () => {
            throw new Error('Invalid consumer field');
          }
        });
        return <span>{formState.errors.name?.message as string}</span>;
      }}
    </Form>
  );
  await update(async () => {
    invalidResult = await ref.current.submit();
  });
  await check(
    () =>
      invalidResult === false &&
      !formState.isSubmitting &&
      host.textContent === 'Invalid consumer field',
    'Rejected field validation becomes a settled field error'
  );

  const changes: string[] = [];
  await show(
    <Form value={{name: 'first'}} onChange={() => changes.push('old')} />
  );
  changes.length = 0;
  await show(
    <Form
      value={{name: 'second'}}
      onChange={value => changes.push(value.name)}
    />
  );
  await check(
    () => changes.join(',') === 'second',
    'Controlled value changes use the latest callback'
  );

  for (const name of ['profile.name', 'items.0.name']) {
    let calls = 0;
    await show(
      <Form
        key={name}
        ref={ref}
        value={
          name.startsWith('profile')
            ? {profile: {name: ''}}
            : {items: [{name: ''}]}
        }
        onSubmit={() => calls++}
      >
        {value => <input {...value.register(name, {required: true})} />}
      </Form>
    );
    let outcome: unknown;
    await update(async () => {
      outcome = await ref.current.submit();
    });
    await check(
      () => outcome === false && calls === 0,
      `Required nested field ${name}`
    );
  }

  for (const kind of ['combo', 'input-table']) {
    let childMethods: any;
    let submittedValue: any;
    const field = (value: any) => {
      childMethods = value;
      return <input {...value.register('name')} />;
    };
    await show(
      <Form
        key={kind}
        ref={ref}
        value={{items: [{id: 'business-row-42', name: 'original'}]}}
        onSubmit={value => {
          submittedValue = value;
        }}
      >
        {value =>
          kind === 'combo' ? (
            <Combo name="items" control={value.control} itemRender={field} />
          ) : (
            <InputTable
              name="items"
              control={value.control}
              columns={[{tdRender: field}]}
            />
          )
        }
      </Form>
    );
    await update(async () => {
      childMethods.setValue('name', 'latest edit');
    });
    await update(async () => {
      await ref.current.submit();
    });
    await check(
      () =>
        submittedValue?.items?.[0]?.name === 'latest edit' &&
        submittedValue.items[0].id === 'business-row-42',
      `${kind} immediately submits current values and business ids`
    );
  }

  await show(
    <Form
      key="native-failure"
      onSubmit={async () => {
        throw new Error('Native save failed');
      }}
    >
      {value => {
        formState = value.formState;
        void formState.errors;
        return <span>{formState.errors.root?.submit?.message as string}</span>;
      }}
    </Form>
  );
  await update(async () => {
    host
      .querySelector('form')!
      .dispatchEvent(new Event('submit', {bubbles: true, cancelable: true}));
  });
  await check(
    () => host.textContent === 'Native save failed' && !formState.isSubmitting,
    'Native submission rejection is observable and settles'
  );

  const darkHost = document.body.appendChild(document.createElement('div'));
  const lightHost = document.body.appendChild(document.createElement('div'));
  darkHost.setAttribute('data-prismui-theme', 'dark');
  lightHost.setAttribute('data-prismui-theme', 'cxd');
  let portalHost = darkHost;
  const container = () => portalHost;
  await show(
    <PopUp isShow container={container}>
      <span>Portal content</span>
    </PopUp>
  );
  portalHost = lightHost;
  await show(
    <PopUp isShow container={container}>
      <span>Moved portal</span>
    </PopUp>
  );
  await check(
    () =>
      !darkHost.querySelector('.prismui-PopUp') &&
      lightHost
        .querySelector('.prismui-PopUp')
        ?.getAttribute('data-prismui-theme') === 'cxd',
    'PopUp moves with a stable container callback and synchronizes its theme'
  );
  await show(null);
  darkHost.remove();
  lightHost.remove();

  const pendingRequests: Array<(value: any) => void> = [];
  let lateCallbacks = 0;
  const service = ServiceStore.create(
    {id: 'installed-service', storeType: ServiceStore.name},
    {
      translate: (key: string) => key,
      fetcher: () => new Promise(resolve => pendingRequests.push(resolve))
    }
  );
  const oldRequest = service.fetchData(
    '/old',
    {},
    {onSuccess: () => lateCallbacks++}
  );
  const newRequest = service.fetchData('/new', {});
  if (pendingRequests.length !== 2)
    throw new Error('Service dropped the replacement request');
  pendingRequests[1]({ok: true, data: {request: 'new'}});
  await newRequest;
  pendingRequests[0]({ok: true, data: {request: 'old'}});
  await oldRequest;
  await check(
    () =>
      service.data.request === 'new' &&
      !service.fetching &&
      lateCallbacks === 0,
    'Service retains its latest result without fetcher cancellation support'
  );
  const disposedRequest = service.fetchData(
    '/disposed',
    {},
    {onSuccess: () => lateCallbacks++}
  );
  destroy(service);
  pendingRequests[2]({ok: true, data: {request: 'disposed'}});
  await disposedRequest;
  await check(
    () => lateCallbacks === 0,
    'Destroyed Service ignores late callbacks'
  );

  const formula = {
    header: 'Formula',
    locale: 'zh-CN',
    translate: (value: string) => value,
    classnames: (...values: any[]) => values.filter(Boolean).join(' '),
    classPrefix: 'prismui-',
    inputSettings: {type: 'text' as const}
  };
  await show(<InputJSONSchema schema={{type: 'string'}} />);
  await show(<InputJSONSchema schema={{type: 'string'}} formula={formula} />);
  await show(
    <InputJSONSchema
      schema={{type: 'object', properties: {}}}
      formula={formula}
    />
  );
  await show(<InputJSONSchema schema={{type: 'string'}} />);
  await check(
    () => !!host.querySelector('input'),
    'JSON schema formula and type transitions'
  );

  const store = MainStore.create({theme: 'cxd'}, {});
  const manager = new EditorManager({theme: 'cxd'} as any, store);
  store.setSchema({type: 'page', body: []});
  const node = store.root.addChild({
    id: store.schema.$$id,
    type: 'page',
    label: 'Page',
    path: 'page'
  });
  node.setInfo({
    plugin: {popOverBody: [{type: 'input-text', name: 'tpl'}]}
  } as any);
  manager.openNodePopOverForm(node);
  await check(
    () =>
      store.popOverForm?.node === node &&
      !('popOverForm' in getSnapshot(store)),
    'Editor popover retains live node outside snapshots'
  );
  manager.dispose();
  destroy(store);
  await update(async () => root.unmount());
  status.textContent = `${results.length} browser contracts passed`;
  (window as any).contractResults = {passed: true, results};
}
async function runNativeSubmit() {
  const submissions: any[] = [];
  (window as any).nativeSubmitResults = {submissions, url: location.href};
  await show(
    <Form
      autoSubmit
      defaultValue={{name: 'draft'}}
      onSubmit={values => {
        submissions.push(values);
      }}
    >
      {methods => (
        <>
          <input
            aria-label="Native submit value"
            {...methods.register('name')}
          />
          <button type="submit">Save native form</button>
        </>
      )}
    </Form>
  );
  status.textContent = 'Native submit fixture ready';
}

(new URLSearchParams(location.search).has('native-submit')
  ? runNativeSubmit()
  : run()
).catch(error => {
  status.textContent = error.stack || String(error);
  (window as any).contractResults = {
    passed: false,
    results,
    error: String(error)
  };
});
