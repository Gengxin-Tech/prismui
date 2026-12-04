import React from 'react';
import {act, cleanup, render} from '@testing-library/react';
import {observable, runInAction} from 'mobx';
import {
  registerRenderer,
  resolveRenderer,
  unRegisterRenderer
} from '../src/factory';
import {registerFormItem, render as renderSchema, ServiceStore} from '../src';

const registrations: string[] = [];
function register(
  type: string,
  component: React.ComponentType<any>,
  override = false
) {
  registrations.push(type);
  return registerRenderer({
    type,
    component,
    storeType: ServiceStore.name,
    override
  });
}

afterEach(() => {
  cleanup();
  registrations.splice(0).forEach(unRegisterRenderer);
});

it('preserves raw class inheritance, methods, getters and observable updates', () => {
  const model = observable({label: 'first'});
  class Parent extends React.Component<any> {
    helper() {
      return model.label;
    }
    get label() {
      return this.helper();
    }
    render() {
      return <span>{this.label}</span>;
    }
  }
  register('inherit-parent', Parent);
  class Child extends Parent {
    render() {
      return <section>{super.render()}</section>;
    }
  }
  register('inherit-child', Child);
  expect(Object.getPrototypeOf(Child.prototype)).toBe(Parent.prototype);
  expect(Child.prototype instanceof Parent).toBe(true);
  const view = render(renderSchema({type: 'inherit-child'}));
  expect(view.getByText('first')).toBeInTheDocument();
  act(() =>
    runInAction(() => {
      model.label = 'second';
    })
  );
  expect(view.getByText('second')).toBeInTheDocument();
});

it('registers one raw class under multiple types', () => {
  class Raw extends React.Component<any> {
    render() {
      return <span>shared renderer</span>;
    }
  }
  register('shared-first', Raw);
  register('shared-second', Raw);
  expect(
    render(renderSchema({type: 'shared-second'})).getByText('shared renderer')
  ).toBeInTheDocument();
});

it('preserves PureComponent equality and observable updates during registration', () => {
  const model = observable({label: 'first'});
  const rendered = jest.fn();
  let instance!: React.PureComponent<any, {value: number}>;
  class PureRenderer extends React.PureComponent<any, {value: number}> {
    static marker = 'inherited static';
    constructor(props: any) {
      super(props);
      this.state = {value: 1};
      instance = this;
    }
    render() {
      rendered();
      return <span>{model.label}</span>;
    }
  }
  const errors = jest.spyOn(console, 'error');
  register('pure-renderer', PureRenderer);
  const view = render(renderSchema({type: 'pure-renderer'}));
  const initial = rendered.mock.calls.length;
  act(() => instance.setState({value: 1}));
  expect(rendered).toHaveBeenCalledTimes(initial);
  act(() =>
    runInAction(() => {
      model.label = 'updated';
    })
  );
  expect(view.getByText('updated')).toBeInTheDocument();
  expect(errors.mock.calls.flat().join(' ')).not.toContain(
    'shouldComponentUpdate should not be used'
  );
  expect(PureRenderer.marker).toBe('inherited static');
  errors.mockRestore();
});

it('registers one store-backed form control under multiple types', () => {
  class Raw extends React.Component<any> {
    render() {
      return <span>shared form control</span>;
    }
  }
  for (const type of ['shared-control-first', 'shared-control-second']) {
    registrations.push(type);
    registerFormItem({type, component: Raw, storeType: ServiceStore.name});
  }
  expect(
    render(renderSchema({type: 'shared-control-second'})).getByText(
      'shared form control'
    )
  ).toBeInTheDocument();
});

it('preserves a working registration when an override cannot be wrapped', () => {
  class Raw extends React.Component<any> {
    render() {
      return <span>original renderer</span>;
    }
  }
  const original = register('atomic-override', Raw);
  const component = original.component;
  class Invalid extends React.Component<any> {
    render = () => <span>invalid</span>;
  }
  expect(() => register('atomic-override', Invalid, true)).toThrow();
  expect(
    resolveRenderer('atomic-override', {type: 'atomic-override'})?.component
  ).toBe(component);
  expect(
    render(renderSchema({type: 'atomic-override'})).getByText(
      'original renderer'
    )
  ).toBeInTheDocument();
});
