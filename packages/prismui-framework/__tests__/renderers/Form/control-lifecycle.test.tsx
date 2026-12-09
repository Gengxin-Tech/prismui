import React from 'react';
import {isAlive} from 'mobx-state-tree';
import {act, render, waitFor} from '@testing-library/react';
import {
  clearStoresCache,
  registerFormItem,
  unRegisterRenderer,
  render as renderSchema
} from '../../../src';
import type {IScopedContext, FormControlProps} from 'prismui-core';
import type {FormRendererBase} from 'prismui-core/lib/renderers/Form';
import {makeEnv} from '../../helper';

it('keeps scope, public refs and validation on the live control after layout changes', async () => {
  const instances: LifecycleControl[] = [];
  class LifecycleControl extends React.Component<FormControlProps> {
    alive = false;
    validationCount = 0;

    constructor(props: FormControlProps) {
      super(props);
      instances.push(this);
    }

    componentDidMount() {
      this.alive = true;
    }

    componentWillUnmount() {
      this.alive = false;
    }

    validate() {
      this.validationCount += 1;
      if (!this.alive) return 'Validator belongs to an unmounted control';
      return this.props.value === 'invalid' ? 'Invalid expression' : '';
    }

    render() {
      return <input value={this.props.value ?? ''} readOnly />;
    }
  }

  const renderer = registerFormItem({
    type: 'control-lifecycle-probe',
    name: 'ControlLifecycleProbe',
    component: LifecycleControl,
    autoVar: true,
    strictMode: false
  });
  let scope!: IScopedContext;
  let mobile = false;
  let formScope: IScopedContext | undefined;
  const refEvents: Array<LifecycleControl | null> = [];
  const formItemRef = (value: LifecycleControl | null) => refEvents.push(value);
  const initial = {expression: 'valid', retained: 'untouched'};
  const env = makeEnv({
    session: 'control-lifecycle',
    useMobileUI: false,
    isMobile: () => mobile
  });
  const tree = (mode: 'normal' | 'horizontal', device: boolean) =>
    renderSchema(
      {
        type: 'form',
        name: 'lifecycleForm',
        actions: [],
        wrapWithPanel: false,
        mode,
        body: [
          {
            type: 'control-lifecycle-probe',
            name: 'expression',
            label: 'Expression',
            formItemRef
          }
        ]
      },
      {
        data: initial,
        mobileUI: device,
        schemaEnvironment: {device: device ? 'mobile' : 'pc'},
        scopeRef: (value: IScopedContext) => (scope = value)
      },
      env
    );
  const view = render(tree('normal', false));
  try {
    const layouts = [
      ['normal', false],
      ['normal', true],
      ['normal', false],
      ['horizontal', false],
      ['normal', false]
    ] as const;
    for (const [mode, device] of layouts) {
      mobile = device;
      view.rerender(tree(mode, device));
      await waitFor(() =>
        expect(instances.filter(instance => instance.alive)).toHaveLength(1)
      );
      const component = scope.getComponentByName('lifecycleForm');
      expect(component.props.type).toBe('form');
      const form = component as FormRendererBase;
      formScope = form.context as IScopedContext;
      const current = instances.find(instance => instance.alive)!;
      expect(current.props.mobileUI).toBe(device);
      expect(formScope!.getComponentByName('expression') === current).toBe(
        true
      );
      expect(
        formScope!
          .getComponents()
          .filter(item => item.props.type === 'control-lifecycle-probe')
      ).toHaveLength(1);
      expect(refEvents[refEvents.length - 1] === current).toBe(true);

      const previousChecks = instances.map(
        instance => instance.validationCount
      );
      await act(async () => {
        await expect(form.validate(true, false, false)).resolves.toBe(true);
      });
      instances.forEach((instance, index) =>
        expect(instance.validationCount - previousChecks[index]).toBe(
          instance === current ? 1 : 0
        )
      );

      await act(async () => {
        current.props.onChange('invalid');
        await form.flush();
      });
      await waitFor(() => expect(current.props.value).toBe('invalid'));
      await act(async () => {
        await expect(form.validate(true, false, false)).resolves.toBe(false);
      });
      expect(view.getByText('Invalid expression')).toBeInTheDocument();
      await act(async () => {
        current.props.onChange('valid');
        await form.flush();
      });
      await waitFor(() => expect(current.props.value).toBe('valid'));
      await act(async () => {
        await expect(form.validate(true, false, false)).resolves.toBe(true);
      });
      expect({...form.getValues()}).toEqual(initial);
    }
    expect(instances.length).toBeGreaterThan(2);
  } finally {
    view.unmount();
    expect(instances.some(instance => instance.alive)).toBe(false);
    expect(refEvents[refEvents.length - 1]).toBeNull();
    expect(formScope?.getComponentByName('expression')).toBeUndefined();
    clearStoresCache(env.session);
    unRegisterRenderer(renderer);
  }
});

it.each([false, true])(
  'a pending field flush respects unmount and session cleanup (StrictMode %s)',
  async strictMode => {
    type PendingControlProps = FormControlProps & {
      onFlushChange: () => void;
    };
    let control!: React.Component<PendingControlProps>;
    class PendingControl extends React.Component<PendingControlProps> {
      constructor(props: PendingControlProps) {
        super(props);
        control = this;
      }

      render() {
        return <input readOnly value={this.props.value ?? ''} />;
      }
    }
    const emitted = jest.fn();
    const renderer = registerFormItem({
      type: 'pending-control-lifecycle',
      name: 'PendingControlLifecycle',
      component: PendingControl,
      autoVar: true,
      strictMode: false
    });
    const env = makeEnv({session: 'pending-control-lifecycle'});
    const form = renderSchema(
      {
        type: 'form',
        body: [
          {
            type: 'pending-control-lifecycle',
            name: 'value',
            onChange: emitted
          }
        ],
        actions: []
      },
      {},
      env
    );
    const view = render(
      strictMode ? <React.StrictMode>{form}</React.StrictMode> : form
    );
    try {
      await waitFor(() => expect(control.props.formInited).toBe(true));
      emitted.mockClear();
      act(() => control.props.onChange('committed'));
      expect(emitted).not.toHaveBeenCalled();
      act(() => control.props.onFlushChange());
      expect(emitted.mock.calls[0][0]).toBe('committed');

      act(() => control.props.onChange('discarded'));
      const model = control.props.formItem!;
      const flush = control.props.onFlushChange;
      view.unmount();
      clearStoresCache(env.session);
      emitted.mockClear();

      expect(isAlive(model)).toBe(false);
      expect(() => flush()).not.toThrow();
      expect(emitted).not.toHaveBeenCalled();
    } finally {
      view.unmount();
      clearStoresCache(env.session);
      unRegisterRenderer(renderer);
    }
  }
);

it('a field change callback can unmount and clear its session during a flush', async () => {
  let control!: React.Component<FormControlProps>;
  let view!: ReturnType<typeof render>;
  const env = makeEnv({session: 'unmount-during-field-flush'});
  view = render(
    renderSchema(
      {
        type: 'form',
        actions: [],
        body: [
          {
            type: 'input-text',
            name: 'value',
            formItemRef: (
              current: React.Component<FormControlProps> | null
            ) => {
              if (current) control = current;
            },
            onChange: (value: unknown) => {
              if (value === 'close') {
                view.unmount();
                clearStoresCache(env.session);
              }
            }
          }
        ]
      },
      {},
      env
    )
  );
  try {
    await waitFor(() => expect(control.props.formInited).toBe(true));
    act(() => control.props.onChange('close'));

    act(() => expect(() => control.props.onFlushChange()).not.toThrow());

    expect(view.container).toBeEmptyDOMElement();
  } finally {
    view.unmount();
    clearStoresCache(env.session);
  }
});
