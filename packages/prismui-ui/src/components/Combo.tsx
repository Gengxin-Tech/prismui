/**
 * 纯组件版本的 combo 实现
 *
 * 只能用在 <Form> 里面。
 *
 * 示例:
 *
 * <Form
 *   defaultValues={{a: 1, b: 2, arr: [{a: 1, b: 2}]}}
 *   onSubmit={values => console.log(values)}
 * >
 *   {({control, getValues, setValue, handleSubmit}) => (
 *     <>
 *       <Combo
 *         name="arr"
 *         control={control}
 *         label="Combo"
 *         mode="horizontal"
 *         itemRender={({
 *           control,
 *           getValues,
 *           setValue,
 *           handleSubmit
 *         }) => (
 *           <>
 *             <Controller
 *               name="a"
 *               label="A"
 *               mode="horizontal"
 *               horizontal={{justify: true}}
 *               control={control}
 *               rules={{maxLength: 20}}
 *               render={({field, fieldState}) => (
 *                 <InputBox
 *                   {...field}
 *                   hasError={fieldState.error}
 *                   disabled={false}
 *                 />
 *               )}
 *             />
 *
 *             <Controller
 *               name="b"
 *               control={control}
 *               rules={{maxLength: 20}}
 *               render={({field, fieldState}) => (
 *                 <InputBox
 *                   {...field}
 *                   hasError={fieldState.error}
 *                   disabled={false}
 *                 />
 *               )}
 *             />
 *           </>
 *         )}
 *       />
 *     </>
 *   )}
 * </Form>
 */

import {
  ClassNamesFn,
  localeable,
  LocaleProps,
  themeable,
  ThemeProps,
  TranslateFn
} from 'prismui-core';
import React from 'react';
import {
  Control,
  RegisterOptions,
  useFieldArray,
  UseFieldArrayProps,
  useFormContext,
  UseFormReturn,
  get,
  useFormState
} from 'react-hook-form';
import useSubForm from '../hooks/use-sub-form';
import {validateFormValue} from '../hooks/use-validation-resolver';
import Button from './Button';
import FormField, {FormFieldProps} from './FormField';
import {Icon} from './icons';

export interface ComboProps<T = any>
  extends ThemeProps,
    LocaleProps,
    Omit<FormFieldProps, 'children' | 'errors' | 'hasError' | 'className'>,
    UseFieldArrayProps {
  itemRender: (
    methods: UseFormReturn,
    index: number
  ) => React.JSX.Element | null;
  control: Control<any>;
  fieldClassName?: string;

  rules?: Omit<
    RegisterOptions,
    'valueAsNumber' | 'valueAsDate' | 'setValueAs' | 'disabled'
  > & {
    [propName: string]: any;
  };

  /**
   * 要不要包裹 label 之类的
   */
  wrap?: boolean;

  /**
   * 是否多行模式
   */
  multiLine?: boolean;

  itemsWrapperClassName?: string;
  itemClassName?: string;

  scaffold?: Record<string, any>;
  addButtonClassName?: string;
  addButtonText?: string;
  addButtonLevel?: string;
  addButtonSize?: string;
  addable?: boolean;
  // draggable?: boolean;
  // draggableTip?: string;
  maxLength?: number;
  minLength?: number;
  removable?: boolean;
}

export function Combo({
  control,
  name,
  wrap,
  mode,
  label,
  labelAlign,
  labelClassName,
  description,
  fieldClassName,
  className,
  style,
  multiLine,
  itemsWrapperClassName,
  itemClassName,
  addButtonClassName,
  addButtonLevel,
  addButtonSize,
  itemRender,
  translate: __,
  classnames: cx,
  addable,
  scaffold,
  addButtonText,
  removable,
  rules,
  isRequired,
  minLength,
  maxLength
}: ComboProps) {
  const subForms = React.useRef<Record<any, UseFormReturn>>({});
  const subFormRef = React.useCallback(
    (subform: UseFormReturn | null, index: number, rowId?: string) => {
      const key = rowId ?? index;
      if (subform) {
        subForms.current[key] = subform;
      } else {
        delete subForms.current[key];
      }
    },
    [subForms]
  );
  let finalRules: any = {...rules};

  if (isRequired) {
    finalRules.required = true;
  }

  if (minLength) {
    finalRules.minLength = minLength;
  }

  if (maxLength) {
    finalRules.maxLength = maxLength;
  }

  finalRules.validate = React.useCallback(
    async (items: Array<any>, values: any) => {
      const map = subForms.current;

      const error = await validateFormValue(rules?.validate, items, values, __);
      if (error) return error.msg;

      for (const methods of Object.values(map)) {
        let valid = false;
        await methods.handleSubmit(() => {
          valid = true;
        })();

        if (!valid) {
          return __('validateFailed');
        }
      }
    },
    [rules?.validate, __]
  );
  const {fields, append, update, remove} = useFieldArray({
    control,
    name: name,
    shouldUnregister: true,
    rules: finalRules
  });

  const {getValues, setValue} = useFormContext();

  // useFieldArray 的 update 会更新行 id，导致重新渲染
  // 正在编辑中的元素失去焦点，所以自己写一个
  const lightUpdate = React.useCallback(
    (index: number, value: any) => {
      setValue(`${name}.${index}`, value);
    },
    [name, setValue]
  );

  function renderBody() {
    return (
      <div
        className={cx(
          `Combo Combo--multi`,
          className,
          multiLine ? `Combo--ver` : `Combo--hor`
        )}
        // style={style}
      >
        <div className={cx(`Combo-items`, itemsWrapperClassName)}>
          {fields.map((field, index) => (
            <div key={field.id} className={cx(`Combo-item`, itemClassName)}>
              <ComboItem
                control={control}
                update={lightUpdate}
                index={index}
                value={get(getValues(), `${name}.${index}`)}
                rowId={field.id}
                itemRender={itemRender}
                translate={__}
                classnames={cx}
                formRef={subFormRef}
              />
              <a
                onClick={() => remove(index)}
                key="delete"
                className={cx(
                  `Combo-delBtn ${
                    removable === false ||
                    (minLength && fields.length <= minLength)
                      ? 'is-disabled'
                      : ''
                  }`
                )}
                data-tooltip={__('delete')}
                data-position="bottom"
              >
                <Icon icon="status-close" className="icon" />
              </a>
            </div>
          ))}
        </div>
        {addable !== false && (!maxLength || fields.length < maxLength) ? (
          <div className={cx(`Combo-toolbar`)}>
            <Button
              className={cx(`Combo-addBtn`, addButtonClassName)}
              level={addButtonLevel ?? 'primary'}
              onClick={() => append({...scaffold})}
              size={(addButtonSize as any) ?? 'sm'}
            >
              <Icon icon="plus" className="icon" />
              <span>{__(addButtonText || 'add')}</span>
            </Button>
          </div>
        ) : null}
      </div>
    );
  }

  const {errors} = useFormState({
    control
  });

  return wrap === false ? (
    renderBody()
  ) : (
    <FormField
      className={fieldClassName}
      style={style}
      label={label}
      labelAlign={labelAlign}
      labelClassName={labelClassName}
      description={description}
      mode={mode}
      isRequired={isRequired}
      hasError={!!errors[name]?.message}
      errors={errors[name]?.message as any}
    >
      {renderBody()}
    </FormField>
  );
}

export interface ComboItemProps {
  value: any;
  control: Control<any>;
  itemRender: (
    methods: UseFormReturn,
    index: number
  ) => React.JSX.Element | null;
  update: (index: number, data: Record<string, any>) => void;
  index: number;
  translate: TranslateFn;
  classnames: ClassNamesFn;
  formRef: (form: UseFormReturn | null, index: number, rowId?: string) => void;
  rowId?: string;
}

export function ComboItem({
  value,
  itemRender,
  index,
  translate,
  update,
  classnames: cx,
  formRef,
  rowId
}: ComboItemProps) {
  const indexRef = React.useRef(index);
  React.useLayoutEffect(() => {
    indexRef.current = index;
  }, [index]);
  const methods = useSubForm(value, translate, (data: any) =>
    update(indexRef.current!, data)
  );
  React.useEffect(() => {
    formRef?.(methods, index, rowId);
    return () => {
      formRef?.(null, index, rowId);
    };
  }, [methods, index, rowId, formRef]);

  let child: any = itemRender(methods, index);
  if (child?.type === React.Fragment) {
    child = child.props.children;
  }
  if (Array.isArray(child)) {
    child = (
      <div className={cx('Form-row')}>
        {child.map((child, index) => (
          <div
            className={cx('Form-col', child?.props.columnClassName)}
            key={child.key || index}
          >
            {child}
          </div>
        ))}
      </div>
    );
  }

  return <div className={cx('Combo-itemInner')}>{child}</div>;
}

export default themeable(localeable(Combo));
