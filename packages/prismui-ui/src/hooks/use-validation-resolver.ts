/**
 * @file 用 amis 内置的验证来验证 react-hook-form 里面的表单数据
 */
import pick from 'lodash/pick';
import cloneDeep from 'lodash/cloneDeep';
import isPlainObject from 'lodash/isPlainObject';
import toPath from 'lodash/toPath';
import React from 'react';
import {
  filter,
  validate as validateValue,
  validateMessages,
  validations
} from 'prismui-core';
import {get, set, UseFormReturn} from 'react-hook-form';

type ValidationErrors = Record<string, Array<{rule: string; msg: string}>>;

class CanceledFormValidation extends Error {
  constructor() {
    super('Form validation was superseded');
    Object.setPrototypeOf(this, CanceledFormValidation.prototype);
  }
}

// Capture composite validators before any field starts awaiting user code.
export const validationCaptures = new WeakMap<
  Function,
  (value: any, values: any) => () => Promise<any>
>();

export function snapshotFormValues(value: any): any {
  if (value instanceof Date) return new Date(value);
  if (Array.isArray(value)) return value.map(snapshotFormValues);
  if (!isPlainObject(value)) return value;
  return Object.fromEntries(
    Object.keys(value).map(key => [key, snapshotFormValues(value[key])])
  );
}

function captureValidator(validator: any, value: any, values: any): any {
  if (typeof validator === 'function') {
    return validationCaptures.get(validator)?.(value, values) || validator;
  }
  return (
    validator &&
    Object.fromEntries(
      Object.keys(validator).map(key => [
        key,
        captureValidator(validator[key], value, values)
      ])
    )
  );
}

export function getFormErrorMessage(error: unknown, fallback: string) {
  return (
    (error instanceof Error
      ? error.message
      : error == null
      ? ''
      : String(error)) || fallback
  );
}

export async function validateFormValue(
  validator: any,
  value: any,
  values: Record<string, any>,
  __: (key: string) => string
) {
  const validators =
    typeof validator === 'function' ? {custom: validator} : validator || {};
  for (const rule of Object.keys(validators)) {
    let result: unknown;
    try {
      result = await validators[rule](value, values);
    } catch (error) {
      result = getFormErrorMessage(error, __('Form.validateFailed'));
    }
    if (
      result === false ||
      typeof result === 'string' ||
      Array.isArray(result)
    ) {
      const message = Array.isArray(result) ? result.join(', ') : result;
      return {
        rule,
        msg:
          typeof message === 'string' && message
            ? message
            : __('Form.validateFailed')
      };
    }
  }
  return undefined;
}

function getRule(rule: any) {
  return rule && typeof rule === 'object' && 'value' in rule
    ? rule
    : {value: rule, message: typeof rule === 'string' ? rule : ''};
}

function getFieldNames(fields: any): string[] {
  return Object.values(fields).flatMap((field: any) =>
    field?.name
      ? [field.name]
      : field && typeof field === 'object'
      ? getFieldNames(field)
      : []
  );
}

function validateField(
  value: any,
  values: any,
  field: any,
  __: (key: string) => string
) {
  const rules = pick(field, Object.keys(validations));
  delete rules.minLength;
  delete rules.maxLength;
  const errors: Array<{rule: string; msg: string}> = [];
  const add = (rule: string, messageKey: string, ruleValue: any) => {
    const {message} = getRule(field[rule]);
    errors.push({rule, msg: message || filter(__(messageKey), {1: ruleValue})});
  };
  const required = getRule(field.required);
  if (
    required.value &&
    (!validations.isRequired(values, value) || value === false)
  ) {
    add('required', 'validate.isRequired', true);
  }
  for (const rule of ['minLength', 'maxLength']) {
    const limit = getRule(field[rule]).value;
    if (limit == null || (typeof value !== 'string' && !Array.isArray(value)))
      continue;
    if (!Array.isArray(value) && !value.length) continue;
    if (rule === 'minLength' ? value.length < limit : value.length > limit) {
      add(
        rule,
        validateMessages[Array.isArray(value) ? `${rule}Array` : rule],
        limit
      );
    }
  }
  for (const rule of ['min', 'max']) {
    const limit = getRule(field[rule]).value;
    if (limit == null || value == null || value === '') continue;
    const numeric = !isNaN(Number(value)) && !isNaN(Number(limit));
    const actual =
      value instanceof Date ? value.getTime() : numeric ? Number(value) : value;
    const boundary =
      value instanceof Date
        ? new Date(limit).getTime()
        : numeric
        ? Number(limit)
        : limit;
    if (rule === 'min' ? actual < boundary : actual > boundary) {
      add(
        rule,
        rule === 'min' ? 'validate.minimum' : 'validate.maximum',
        limit
      );
    }
  }
  const pattern = getRule(field.pattern);
  if (
    typeof value === 'string' &&
    value &&
    pattern.value instanceof RegExp &&
    !value.match(pattern.value)
  ) {
    add('pattern', 'validate.matchRegexp', pattern.value);
  }
  return errors.concat(validateValue(value, values, rules, undefined, __));
}

function formatErrors(errors: any) {
  const formated: any = {};
  Object.keys(errors).forEach(key => {
    const origin = errors[key][0];
    if (origin) {
      set(formated, key, {
        type: origin.rule,
        message: origin.msg
      });
    }
  });
  return formated;
}

export function useValidationResolver(
  __ = (str: string) => str,
  validate?: (
    error: {
      [propName: string]: {
        rule: string;
        msg: string;
      }[];
    },
    values: Record<string, any>,
    context: any,
    config: any
  ) => Promise<void>
) {
  const submissions = React.useRef({
    mounted: true,
    latest: 0,
    active: 0,
    operations: new Map<number, {names?: string[]; current: boolean}>(),
    submitting: new Set<number>(),
    validating: new Set<object>()
  });
  React.useEffect(() => {
    submissions.current.mounted = true;
    return () => {
      submissions.current.mounted = false;
      submissions.current.operations.forEach(operation => {
        operation.current = false;
      });
      ++submissions.current.latest;
    };
  }, []);
  return React.useMemo<any>(() => {
    function capture(currentValues: any, context: any, config: any) {
      const values = snapshotFormValues(currentValues);
      const fields = (config.names || getFieldNames(config.fields)).map(
        (name: string) => {
          const source = get(config.fields, name);
          const field = source && {
            ...cloneDeep(
              pick(source, [
                ...Object.keys(validations),
                'required',
                'min',
                'max',
                'minLength',
                'maxLength',
                'pattern'
              ])
            ),
            disabled: source.disabled,
            validate: captureValidator(
              source.validate,
              get(values, name),
              values
            )
          };
          return {name, field};
        }
      );
      return async () => {
        const errors: ValidationErrors = {};
        for (const {name, field} of fields) {
          if (!field || field.disabled) continue;
          const value = get(values, name);
          errors[name] = validateField(value, values, field, __);
          const error = await validateFormValue(
            field.validate,
            value,
            values,
            __
          );
          if (error) errors[name].push(error);
        }

        try {
          await validate?.(errors, values, context, config);
        } catch (e) {
          errors.customValidate = [
            {
              rule: 'custom',
              msg: getFormErrorMessage(e, __('Form.validateFailed'))
            }
          ];
        }

        return {
          values,
          errors: formatErrors(errors)
        };
      };
    }
    return Object.assign(
      async (values: any, context: any, config: any) => {
        const submission = submissions.current.active;
        const validation = {};
        submissions.current.validating.add(validation);
        try {
          const result = await capture(values, context, config)();
          if (
            submission &&
            (!submissions.current.mounted ||
              !submissions.current.operations.get(submission)?.current)
          ) {
            throw new CanceledFormValidation();
          }
          return result;
        } finally {
          submissions.current.validating.delete(validation);
        }
      },
      {
        capture,
        bindMethods(methods: UseFormReturn) {
          async function run<T>(
            submit: boolean,
            callback: (current: () => boolean) => Promise<T>,
            canceled: T,
            names?: string[]
          ): Promise<Awaited<T>> {
            const id = ++submissions.current.latest;
            const operation = {
              names: names?.map(name => toPath(name).join('.')),
              current: true
            };
            submissions.current.operations.forEach(previous => {
              if (
                !operation.names ||
                !previous.names ||
                operation.names.some(name =>
                  previous.names!.some(
                    other =>
                      name === other ||
                      name.startsWith(`${other}.`) ||
                      other.startsWith(`${name}.`)
                  )
                )
              )
                previous.current = false;
            });
            submissions.current.operations.set(id, operation);
            const current = () =>
              submissions.current.mounted && operation.current;
            if (!current()) {
              submissions.current.operations.delete(id);
              return await canceled;
            }
            if (submit) submissions.current.submitting.add(id);
            const previous = submissions.current.active;
            let pending: Promise<T>;
            try {
              submissions.current.active = id;
              pending = callback(current);
            } finally {
              submissions.current.active = previous;
            }
            try {
              return await pending;
            } catch (error) {
              if (!(error instanceof CanceledFormValidation)) throw error;
              return await canceled;
            } finally {
              submissions.current.operations.delete(id);
              submissions.current.submitting.delete(id);
              if (submissions.current.mounted) {
                // RHF does not finalize state when its resolver is canceled.
                if (!submissions.current.validating.size)
                  methods.control._updateIsValidating();
                methods.control._subjects.state.next({
                  isSubmitting: submissions.current.submitting.size > 0
                });
              }
            }
          }
          const handleSubmit: UseFormReturn['handleSubmit'] =
            (onValid, onInvalid) => event => {
              return run(
                true,
                current =>
                  methods.handleSubmit(
                    (...args) => (current() ? onValid(...args) : undefined),
                    (...args) => (current() ? onInvalid?.(...args) : undefined)
                  )(event),
                undefined
              );
            };
          const trigger: UseFormReturn['trigger'] = (...args) => {
            const names =
              args[0] === undefined
                ? undefined
                : typeof args[0] === 'string'
                ? [args[0]]
                : [...args[0]];
            return run(false, () => methods.trigger(...args), false, names);
          };
          return {handleSubmit, trigger};
        }
      }
    );
  }, [__, validate]);
}

export default useValidationResolver;
