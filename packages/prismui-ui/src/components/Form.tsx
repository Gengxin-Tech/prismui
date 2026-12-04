/**
 * @file 给组件用的，渲染器里面不要用这个
 */
import React from 'react';
import {themeable, ThemeProps} from 'prismui-core';
import {useForm, UseFormReturn, FormProvider} from 'react-hook-form';
import {useValidationResolver} from '../hooks/use-validation-resolver';
import {localeable, LocaleProps} from 'prismui-core';
import debounce from 'lodash/debounce';
import {isObjectShallowModified} from 'prismui-core';

export type FormRef = React.MutableRefObject<
  | {
      submit: () => void;
    }
  | undefined
>;

export interface FormProps extends ThemeProps, LocaleProps {
  defaultValue?: any;
  value?: any;
  autoSubmit?: boolean;
  onValidate?: (errors: any, values: any) => Promise<void>;
  onChange?: (value: any) => void;
  onSubmit?: (value: any) => void;
  forwardRef?: FormRef;
  children?: (
    methods: UseFormReturn & {
      onSubmit: (value: any) => void;
    }
  ) => JSX.Element | null;
  className?: string;
}

export function Form(props: FormProps) {
  const {classnames: cx, className, autoSubmit, value, onChange} = props;
  const defaultValues = props.value ?? props.defaultValue;
  const methods = useForm({
    defaultValues: defaultValues,
    resolver: useValidationResolver(props.translate, props.onValidate)
  });
  const latestCallbacks = React.useRef({
    onSubmit: props.onSubmit,
    onChange,
    defaultValues
  });
  React.useLayoutEffect(() => {
    latestCallbacks.current = {
      onSubmit: props.onSubmit,
      onChange,
      defaultValues
    };
  }, [props.onSubmit, onChange, defaultValues]);
  const submit = React.useMemo(
    () =>
      methods.handleSubmit(values =>
        latestCallbacks.current.onSubmit?.(values)
      ),
    [methods.handleSubmit]
  );
  const debouncedSubmit = React.useMemo(
    () => debounce(submit, 250, {leading: false, trailing: true}),
    [submit]
  );
  const onSubmit = autoSubmit ? debouncedSubmit : submit;
  React.useEffect(() => {
    if (!autoSubmit) return;
    const subscriber = methods.watch(() => debouncedSubmit());
    return () => {
      subscriber.unsubscribe();
      debouncedSubmit.cancel();
    };
  }, [autoSubmit, methods.watch, debouncedSubmit]);
  React.useEffect(() => () => debouncedSubmit.cancel(), [debouncedSubmit]);
  React.useEffect(() => {
    if (value && isObjectShallowModified(value, methods.getValues(), false)) {
      Object.keys(value).forEach(key => {
        methods.setValue(key, value[key]);
      });
    }
  }, [value]);
  const hasChangeHandler = Boolean(onChange);
  React.useEffect(() => {
    if (hasChangeHandler) {
      const subscriber = methods.watch(value => {
        const {onChange, defaultValues} = latestCallbacks.current;
        onChange?.({...defaultValues, ...value});
      });
      return () => subscriber.unsubscribe();
    }
    return undefined;
  }, [hasChangeHandler, methods.watch]);

  React.useImperativeHandle(
    props.forwardRef,
    () => {
      return {
        submit: () =>
          new Promise<any>(resolve => {
            methods.handleSubmit(
              values => {
                latestCallbacks.current.onSubmit?.(values);
                resolve(values);
              },
              e => resolve(e.customValidate?.message || false)
            )();
          }),
        validate: () =>
          new Promise<any>(resolve => {
            methods.handleSubmit(
              () => {
                resolve('');
              },
              e =>
                resolve(
                  e.customValidate?.message ||
                    props.translate('Form.validateFailed')
                )
            )();
          })
      };
    },
    [methods.handleSubmit, props.translate]
  );

  return (
    <FormProvider {...methods}>
      <form className={cx('Form', className)} onSubmit={onSubmit} noValidate>
        {/* 实现回车自动提交 */}
        <input type="submit" style={{display: 'none'}} />
        {props.children?.({
          ...methods,
          onSubmit
        })}
      </form>
    </FormProvider>
  );
}

const ThemedForm = themeable(localeable(Form));
type ThemedFormProps = Omit<
  JSX.LibraryManagedAttributes<
    typeof ThemedForm,
    React.ComponentProps<typeof ThemedForm>
  >,
  'children'
> &
  Pick<FormProps, 'children'>;

export default React.forwardRef((props: ThemedFormProps, ref: FormRef) => (
  <ThemedForm {...props} forwardRef={ref} />
));
