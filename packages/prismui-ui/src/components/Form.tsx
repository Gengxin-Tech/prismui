/**
 * @file 给组件用的，渲染器里面不要用这个
 */
import React from 'react';
import {themeable, ThemeProps} from 'prismui-core';
import {useForm, UseFormReturn, FormProvider} from 'react-hook-form';
import {
  getFormErrorMessage,
  useValidationResolver
} from '../hooks/use-validation-resolver';
import {localeable, LocaleProps} from 'prismui-core';
import debounce from 'lodash/debounce';
import {isObjectShallowModified} from 'prismui-core';

export interface FormHandle {
  submit: () => Promise<any>;
  validate: () => Promise<string>;
}

export type FormRef = React.MutableRefObject<FormHandle | undefined>;

// ConfirmBox and existing consumers may declare only the submit method.
type FormRefValue = Pick<FormHandle, 'submit'> &
  Partial<Pick<FormHandle, 'validate'>>;

export interface FormProps extends ThemeProps, LocaleProps {
  defaultValue?: any;
  value?: any;
  autoSubmit?: boolean;
  onValidate?: (errors: any, values: any) => Promise<void>;
  onChange?: (value: any) => void;
  onSubmit?: (value: any) => unknown;
  forwardRef?: React.Ref<FormRefValue | undefined>;
  children?: (
    methods: UseFormReturn & {
      onSubmit: (event?: React.BaseSyntheticEvent) => void | Promise<void>;
    }
  ) => React.JSX.Element | null;
  className?: string;
}

export function Form(props: FormProps) {
  const {classnames: cx, className, autoSubmit, value, onChange} = props;
  const defaultValues = props.value ?? props.defaultValue;
  const resolver = useValidationResolver(props.translate, props.onValidate);
  const methods = useForm({
    defaultValues: defaultValues,
    resolver
  });
  const {
    handleSubmit,
    trigger
  }: Pick<UseFormReturn, 'handleSubmit' | 'trigger'> = React.useMemo(
    () => resolver.bindMethods(methods),
    [resolver, methods]
  );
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
    () => async (event?: React.BaseSyntheticEvent) => {
      try {
        await handleSubmit(async values => {
          await latestCallbacks.current.onSubmit?.(values);
        })(event);
      } catch (error) {
        methods.setError('root.submit', {
          type: 'submit',
          message: getFormErrorMessage(error, props.translate('saveFailed'))
        });
      }
    },
    [handleSubmit, methods.setError, props.translate]
  );
  const debouncedSubmit = React.useMemo(
    () => debounce(submit, 250, {leading: false, trailing: true}),
    [submit]
  );
  const onSubmit = React.useCallback(
    (event?: React.BaseSyntheticEvent) => {
      event?.preventDefault();
      debouncedSubmit.cancel();
      return submit(event);
    },
    [submit, debouncedSubmit]
  );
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
        submit: async () => {
          debouncedSubmit.cancel();
          let result: any = false;
          await handleSubmit(
            async values => {
              await latestCallbacks.current.onSubmit?.(values);
              result = values;
            },
            errors => {
              result = errors.customValidate?.message || false;
            }
          )();
          return result;
        },
        validate: async () => {
          let result = props.translate('Form.validateFailed');
          await handleSubmit(
            () => {
              result = '';
            },
            errors => {
              result =
                (errors.customValidate?.message as string) ||
                props.translate('Form.validateFailed');
            }
          )();
          return result;
        }
      };
    },
    [handleSubmit, props.translate, debouncedSubmit]
  );

  return (
    <FormProvider {...methods} handleSubmit={handleSubmit} trigger={trigger}>
      <form className={cx('Form', className)} onSubmit={onSubmit} noValidate>
        {/* 实现回车自动提交 */}
        <input type="submit" style={{display: 'none'}} />
        {props.children?.({
          ...methods,
          handleSubmit,
          trigger,
          onSubmit
        })}
      </form>
    </FormProvider>
  );
}

const ThemedForm = themeable(localeable(Form));
type ThemedFormProps = Omit<
  React.JSX.LibraryManagedAttributes<
    typeof ThemedForm,
    React.ComponentProps<typeof ThemedForm>
  >,
  'children'
> &
  Pick<FormProps, 'children'>;

export default React.forwardRef<FormRefValue | undefined, ThemedFormProps>(
  (props, ref) => <ThemedForm {...props} forwardRef={ref} />
);
