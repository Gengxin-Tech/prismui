import React from 'react';
import {observer} from 'mobx-react';

export function observeComponent<T extends React.ComponentType<any>>(
  component: T
): T {
  if (component.prototype?.isReactComponent) {
    // Reflect.construct also supports native consumer classes in our ES5 build.
    const ObservedComponent = function ObservedComponent(
      this: React.Component,
      ...args: any[]
    ) {
      return Reflect.construct(component, args, new.target);
    };
    // MobX mutates the observed prototype. Keep the consumer's class intact.
    Object.setPrototypeOf(ObservedComponent, component);
    Object.setPrototypeOf(ObservedComponent.prototype, component.prototype);
    // MobX recognizes PureComponent by its immediate constructor parent.
    if (component.prototype.isPureReactComponent) {
      Object.setPrototypeOf(ObservedComponent, React.PureComponent);
    }
    const observed = observer(ObservedComponent as unknown as T);
    Object.setPrototypeOf(ObservedComponent, component);
    return observed;
  }
  return observer(component);
}
