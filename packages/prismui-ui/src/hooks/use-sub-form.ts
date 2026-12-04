import {TranslateFn} from 'prismui-core';
import {get, set, useForm, UseFormReturn} from 'react-hook-form';
import React from 'react';
import isEqual from 'lodash/isEqual';
import mergeWith from 'lodash/mergeWith';
import has from 'lodash/has';
import unset from 'lodash/unset';
import useValidationResolver, {
  snapshotFormValues,
  validateFormValue,
  validationCaptures
} from './use-validation-resolver';

const subFormValidations = new WeakMap<
  UseFormReturn,
  (values: any) => () => Promise<boolean>
>();

export function useArrayValidation(
  forms: React.MutableRefObject<Record<string, UseFormReturn>>,
  rowIds: React.MutableRefObject<string[]>,
  validator: any,
  translate: TranslateFn
) {
  return React.useMemo(() => {
    const capture = (items: any[], values: any) => {
      const rows = rowIds.current.map((id, index) =>
        subFormValidations.get(forms.current[id])?.(items?.[index] ?? {})
      );
      return async () => {
        const error = await validateFormValue(
          validator,
          items,
          values,
          translate
        );
        if (error) return error.msg;
        for (const validate of rows) {
          if (validate && !(await validate()))
            return translate('validateFailed');
        }
      };
    };
    const validate = (items: any[], values: any) => capture(items, values)();
    validationCaptures.set(validate, capture);
    return validate;
  }, [forms, rowIds, validator, translate]);
}

const useSubForm = (
  defaultValue: any,
  translate: TranslateFn,
  onUpdate: (data: any) => void,
  getCurrentValue?: () => any
): UseFormReturn => {
  const resolver = useValidationResolver(translate);
  const methods = useForm({
    defaultValues: defaultValue,
    mode: 'onChange', // 每次修改都验证
    shouldUnregister: true,
    resolver
  });
  const validationMethods = React.useMemo(
    () => resolver.bindMethods(methods),
    [resolver, methods]
  );
  const form = {...methods, ...validationMethods};

  const latest = React.useRef({onUpdate, getCurrentValue});
  const currentRow = React.useRef(defaultValue);
  const synchronizing = React.useRef(false);
  const mounted = React.useRef(true);
  const validationId = React.useRef(0);
  const registeredNames = React.useRef(new Set<string>());
  subFormValidations.set(form, values => {
    const id = ++validationId.current;
    const names = Array.from(methods.control._names.mount);
    const fields = {};
    names.forEach(name =>
      set(fields, name, get(methods.control._fields, name)?._f)
    );
    const run = resolver.capture(values, undefined, {names, fields});
    return async () => {
      const result = await run();
      if (
        mounted.current &&
        id === validationId.current &&
        names.every(name =>
          isEqual(get(methods.getValues(), name), get(values, name))
        )
      ) {
        methods.clearErrors(names);
        names.forEach(name => {
          const error = get(result.errors, name);
          if (error) methods.setError(name, error);
        });
      }
      return !Object.keys(result.errors).length;
    };
  });
  React.useLayoutEffect(() => {
    latest.current = {onUpdate, getCurrentValue};
    const names = Array.from(methods.control._names.mount);
    registeredNames.current = new Set(names);
    if (
      names.every(name =>
        isEqual(get(methods.getValues(), name), get(defaultValue, name))
      )
    ) {
      currentRow.current = defaultValue;
      return;
    }
    currentRow.current = defaultValue;
    synchronizing.current = true;
    names.forEach(name => {
      const value = get(defaultValue, name);
      if (isEqual(methods.getValues(name), value)) return;
      // RHF treats an undefined resetField default as "reuse the old default".
      if (value === undefined) unset(methods.control._defaultValues, name);
      methods.resetField(name, {
        defaultValue: snapshotFormValues(value),
        keepDirty: true,
        keepTouched: true,
        keepError: true
      });
    });
    synchronizing.current = false;
    ++validationId.current;
  }, [defaultValue, onUpdate, getCurrentValue]);

  // 监控数值变化，自动同步到上层
  React.useEffect(() => {
    mounted.current = true;
    const subscriber = methods.watch((data: any, info) => {
      if (synchronizing.current) return;
      ++validationId.current;
      const next = snapshotFormValues(
        latest.current.getCurrentValue?.() ?? currentRow.current
      );
      if (info.name) {
        set(next, info.name, snapshotFormValues(get(data, info.name)));
      } else {
        // Batch resets retain unregistered metadata. Arrays are replaced as values.
        mergeWith(next, data, (_: any, value: any) =>
          Array.isArray(value) ? snapshotFormValues(value) : undefined
        );
        registeredNames.current.forEach(name => {
          if (!has(data, name)) unset(next, name);
        });
      }
      registeredNames.current = new Set(methods.control._names.mount);
      currentRow.current = next;
      latest.current.onUpdate(next);
    });
    return () => {
      mounted.current = false;
      subscriber.unsubscribe();
    };
  }, [methods.watch]);

  return form;
};

export default useSubForm;
