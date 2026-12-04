/**
 * @file 用 amis 内置的验证来验证 react-hook-form 里面的表单数据
 */
import pick from 'lodash/pick';
import React from 'react';
import {
  filter,
  validate as validateValue,
  validateMessages,
  validations
} from 'prismui-core';
import {get, set} from 'react-hook-form';

type ValidationErrors = Record<string, Array<{rule: string; msg: string}>>;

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
  return React.useCallback<any>(
    async (values: any, context: any, config: any) => {
      const errors: ValidationErrors = {};
      for (const name of config.names || getFieldNames(config.fields)) {
        const field = get(config.fields, name);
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
    },
    [__, validate]
  );
}

export default useValidationResolver;
