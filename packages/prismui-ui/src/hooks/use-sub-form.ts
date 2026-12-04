import {TranslateFn} from 'prismui-core';
import {useForm, UseFormReturn} from 'react-hook-form';
import React from 'react';
import useValidationResolver from './use-validation-resolver';

const useSubForm = (
  defaultValue: any,
  translate: TranslateFn,
  onUpdate: (data: any) => void
): UseFormReturn => {
  const methods = useForm({
    defaultValues: defaultValue,
    mode: 'onChange', // 每次修改都验证
    shouldUnregister: true,
    resolver: useValidationResolver(translate)
  });

  const latest = React.useRef({defaultValue, onUpdate});
  React.useLayoutEffect(() => {
    latest.current = {defaultValue, onUpdate};
  }, [defaultValue, onUpdate]);

  // 监控数值变化，自动同步到上层
  React.useEffect(() => {
    const subscriber = methods.watch((data: any) => {
      // 因为 watch 只会触发有表单项的数值，而原始数据中可能包含其他属性，所以要合并一下
      latest.current.onUpdate({...latest.current.defaultValue, ...data});
    });
    return () => subscriber.unsubscribe();
  }, [methods.watch]);

  return methods;
};

export default useSubForm;
