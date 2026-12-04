import React from 'react';
import {act, fireEvent, render} from '@testing-library/react';
import type {RegisterOptions, UseFormReturn} from 'react-hook-form';
import Form, {FormHandle} from '../src/components/Form';
import Combo from '../src/components/Combo';
import InputTable from '../src/components/InputTable';
import {snapshotFormValues} from '../src/hooks/use-validation-resolver';

it('snapshots nested values and dates while preserving browser file objects', () => {
  const file = new File(['text'], 'test.txt');
  const values = {nested: {date: new Date(0), file, empty: undefined}};
  const snapshot = snapshotFormValues(values);
  values.nested.date.setTime(100);
  expect(snapshot.nested.date.getTime()).toBe(0);
  expect(snapshot.nested.file).toBe(file);
  expect(snapshot.nested).toHaveProperty('empty', undefined);
});

it('validates nested row arrays from the same submission snapshot', async () => {
  const ref = React.createRef<FormHandle>();
  const started = deferred(),
    gate = deferred();
  const submitted = jest.fn();
  let nested!: UseFormReturn;
  render(
    <Form
      ref={ref}
      defaultValue={{items: [{children: [{name: 'invalid'}]}]}}
      onSubmit={submitted}
    >
      {parent => (
        <Combo
          name="items"
          control={parent.control}
          rules={{
            validate: async () => {
              started.resolve();
              await gate.promise;
              return true;
            }
          }}
          itemRender={row => (
            <Combo
              name="children"
              control={row.control}
              itemRender={child => {
                nested = child;
                return (
                  <input
                    {...child.register('name', {
                      validate: value => value === 'valid'
                    })}
                  />
                );
              }}
            />
          )}
        />
      )}
    </Form>
  );
  let pending!: Promise<any>;
  await act(async () => {
    pending = ref.current!.submit();
    await started.promise;
  });
  await act(async () => {
    nested.setValue('name', 'valid');
    gate.resolve();
    await pending;
  });
  expect(submitted).not.toHaveBeenCalled();
});

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>(done => (resolve = done));
  return {promise, resolve};
}

it('does not invoke a submit callback after unmount during validation', async () => {
  const ref = React.createRef<FormHandle>();
  const gate = deferred();
  const submitted = jest.fn();
  const view = render(
    <Form ref={ref} defaultValue={{name: 'valid'}} onSubmit={submitted}>
      {methods => (
        <input
          {...methods.register('name', {
            validate: async () => {
              await gate.promise;
              return true;
            }
          })}
        />
      )}
    </Form>
  );
  let pending!: Promise<any>;
  await act(async () => {
    pending = ref.current!.submit();
  });
  view.unmount();
  gate.resolve();
  await expect(pending).resolves.toBe(false);
  expect(submitted).not.toHaveBeenCalled();
});

it('keeps effect cleanup cancellation after a StrictMode remount', async () => {
  const gate = deferred();
  const submitted = jest.fn();
  let pending!: Promise<any>;
  function Consumer() {
    const ref = React.useRef<FormHandle>(null);
    const started = React.useRef(false);
    React.useEffect(() => {
      if (started.current) return;
      started.current = true;
      pending = ref.current!.submit();
    }, []);
    return (
      <Form ref={ref} defaultValue={{name: 'valid'}} onSubmit={submitted}>
        {methods => (
          <input
            {...methods.register('name', {
              validate: async () => {
                await gate.promise;
                return true;
              }
            })}
          />
        )}
      </Form>
    );
  }
  render(
    <React.StrictMode>
      <Consumer />
    </React.StrictMode>
  );
  await act(async () => {
    gate.resolve();
    await expect(pending).resolves.toBe(false);
  });
  expect(submitted).not.toHaveBeenCalled();
});

it.each(['flat', 'combo', 'input-table'])(
  '%s ignores an obsolete submit validation before RHF installs its errors',
  async kind => {
    const gates = [deferred(), deferred()];
    let calls = 0,
      methods!: UseFormReturn,
      row!: UseFormReturn;
    const ref = React.createRef<FormHandle>();
    const submitted = jest.fn();
    render(
      <Form
        ref={ref}
        defaultValue={
          kind === 'flat' ? {name: 'old'} : {items: [{name: 'old'}]}
        }
        onSubmit={submitted}
      >
        {parent => {
          methods = parent;
          void parent.formState.errors;
          const field = (child: UseFormReturn) => {
            row = child;
            return (
              <input
                {...child.register('name', {
                  validate: async value => {
                    const index = calls++;
                    await gates[index].promise;
                    return value === 'current' || 'Old invalid';
                  }
                })}
              />
            );
          };
          return kind === 'flat' ? (
            field(parent)
          ) : kind === 'combo' ? (
            <Combo name="items" control={parent.control} itemRender={field} />
          ) : (
            <InputTable
              name="items"
              control={parent.control}
              columns={[{tdRender: field}]}
            />
          );
        }}
      </Form>
    );
    let old!: Promise<any>, current!: Promise<any>;
    await act(async () => {
      old = ref.current!.submit();
    });
    await act(async () => {
      row.setValue('name', 'current');
      current = ref.current!.submit();
    });
    await act(async () => {
      gates[1].resolve();
      await current;
    });
    await act(async () => {
      gates[0].resolve();
      await expect(old).resolves.toBe(false);
    });
    expect(methods.formState.errors).toEqual({});
    expect(submitted).toHaveBeenCalledTimes(1);
  }
);

it.each(['combo', 'input-table'])(
  '%s keeps nested input identity during an external sibling update',
  async kind => {
    let parent!: UseFormReturn;
    const view = render(
      <Form
        defaultValue={{items: [{other: 'old', children: [{name: 'editing'}]}]}}
      >
        {methods => {
          parent = methods;
          const field = (row: UseFormReturn) => (
            <>
              <input {...row.register('other')} />
              <Combo
                name="children"
                control={row.control}
                itemRender={child => (
                  <input
                    aria-label="Nested editing"
                    {...child.register('name')}
                  />
                )}
              />
            </>
          );
          return kind === 'combo' ? (
            <Combo name="items" control={methods.control} itemRender={field} />
          ) : (
            <InputTable
              name="items"
              control={methods.control}
              columns={[{tdRender: field}]}
            />
          );
        }}
      </Form>
    );
    const input = view.getByLabelText('Nested editing') as HTMLInputElement;
    input.focus();
    input.setSelectionRange(2, 4);
    act(() => parent.setValue('items.0.other', 'external'));
    expect(view.getByLabelText('Nested editing')).toBe(input);
    expect(document.activeElement).toBe(input);
    expect([input.selectionStart, input.selectionEnd]).toEqual([2, 4]);
  }
);

it.each(['flat', 'combo', 'input-table'])(
  '%s shares validation ownership between trigger and handleSubmit',
  async kind => {
    const gates = [deferred(), deferred()];
    let calls = 0,
      methods!: UseFormReturn;
    const submitted = jest.fn();
    render(
      <Form
        defaultValue={
          kind === 'flat' ? {name: 'old'} : {items: [{name: 'old'}]}
        }
      >
        {parent => {
          const field = (row: UseFormReturn) => {
            methods = row;
            void row.formState.errors;
            void row.formState.isSubmitting;
            void row.formState.isValidating;
            return (
              <input
                {...row.register('name', {
                  validate: async value => {
                    const index = calls++;
                    await gates[index].promise;
                    return value === 'current' || 'Old invalid';
                  }
                })}
              />
            );
          };
          return kind === 'flat' ? (
            field(parent)
          ) : kind === 'combo' ? (
            <Combo name="items" control={parent.control} itemRender={field} />
          ) : (
            <InputTable
              name="items"
              control={parent.control}
              columns={[{tdRender: field}]}
            />
          );
        }}
      </Form>
    );
    let old!: Promise<any>, current!: Promise<any>;
    await act(async () => {
      old = methods.handleSubmit(submitted)();
    });
    await act(async () => {
      methods.setValue('name', 'current');
      current = methods.trigger();
    });
    await act(async () => {
      gates[1].resolve();
      await expect(current).resolves.toBe(true);
    });
    await act(async () => {
      gates[0].resolve();
      await old;
    });
    expect(methods.formState.errors).toEqual({});
    expect(methods.formState.isSubmitting).toBe(false);
    expect(methods.formState.isValidating).toBe(false);
    expect(submitted).not.toHaveBeenCalled();
  }
);

it.each(['combo', 'input-table'])(
  '%s keeps current row errors when public handleSubmit completes out of order',
  async kind => {
    const gates = [deferred(), deferred()];
    let calls = 0,
      methods!: UseFormReturn;
    const submitted = jest.fn();
    render(
      <Form defaultValue={{items: [{name: 'old'}]}}>
        {parent => {
          const field = (row: UseFormReturn) => {
            methods = row;
            void row.formState.errors;
            return (
              <input
                {...row.register('name', {
                  validate: async value => {
                    const index = calls++;
                    await gates[index].promise;
                    return value === 'current' || 'Old invalid';
                  }
                })}
              />
            );
          };
          return kind === 'combo' ? (
            <Combo name="items" control={parent.control} itemRender={field} />
          ) : (
            <InputTable
              name="items"
              control={parent.control}
              columns={[{tdRender: field}]}
            />
          );
        }}
      </Form>
    );
    let old!: Promise<any>, current!: Promise<any>;
    await act(async () => {
      old = methods.handleSubmit(submitted)();
    });
    await act(async () => {
      methods.setValue('name', 'current');
      current = methods.handleSubmit(submitted)();
    });
    await act(async () => {
      gates[1].resolve();
      await current;
    });
    await act(async () => {
      gates[0].resolve();
      await old;
    });
    expect(methods.formState.errors).toEqual({});
    expect(submitted).toHaveBeenCalledTimes(1);
    expect(submitted.mock.calls[0][0]).toEqual({name: 'current'});
  }
);

it('preserves public handleSubmit callback results and pending submission state', async () => {
  const gates = [deferred(), deferred()];
  let calls = 0,
    methods!: UseFormReturn;
  render(
    <Form defaultValue={{name: 'valid'}}>
      {form => {
        methods = form;
        void form.formState.isSubmitting;
        void form.formState.isValidating;
        return (
          <input
            {...form.register('name', {
              validate: async () => {
                const index = calls++;
                await gates[index].promise;
                return true;
              }
            })}
          />
        );
      }}
    </Form>
  );
  let old!: Promise<any>, current!: Promise<any>;
  const submitted = jest.fn(() => ({accepted: true}));
  await act(async () => {
    old = methods.handleSubmit(submitted)();
    current = methods.handleSubmit(submitted)();
  });
  await act(async () => {
    gates[0].resolve();
    await expect(old).resolves.toBeUndefined();
  });
  expect(methods.formState.isSubmitting).toBe(true);
  await act(async () => {
    gates[1].resolve();
    await expect(current).resolves.toEqual({accepted: true});
  });
  expect(methods.formState.isSubmitting).toBe(false);
  expect(methods.formState.isValidating).toBe(false);
  expect(submitted).toHaveBeenCalledTimes(1);
});

it('retains independent named trigger results when they complete out of order', async () => {
  const gates = [deferred(), deferred()];
  let methods!: UseFormReturn;
  render(
    <Form defaultValue={{a: 'invalid', b: 'invalid'}}>
      {form => {
        methods = form;
        void form.formState.errors;
        void form.formState.isValidating;
        return (
          <>
            {['a', 'b'].map((name, index) => (
              <input
                key={name}
                {...form.register(name, {
                  validate: async () => {
                    await gates[index].promise;
                    return `${name} invalid`;
                  }
                })}
              />
            ))}
          </>
        );
      }}
    </Form>
  );
  let first!: Promise<boolean>, second!: Promise<boolean>;
  await act(async () => {
    first = methods.trigger('a');
    second = methods.trigger('b');
  });
  await act(async () => {
    gates[1].resolve();
    await expect(second).resolves.toBe(false);
  });
  await act(async () => {
    gates[0].resolve();
    await expect(first).resolves.toBe(false);
  });
  expect(methods.formState.errors.a?.message).toBe('a invalid');
  expect(methods.formState.errors.b?.message).toBe('b invalid');
  expect(methods.formState.isValidating).toBe(false);
});

it.each([undefined, 'items.0.name'])(
  'replaces overlapping trigger results for %s across path aliases',
  async original => {
    const gates = [deferred(), deferred()];
    let methods!: UseFormReturn,
      calls = 0;
    render(
      <Form defaultValue={{items: [{name: 'old'}]}}>
        {form => {
          methods = form;
          void form.formState.errors;
          return (
            <input
              {...form.register('items.0.name', {
                validate: async value => {
                  const index = calls++;
                  await gates[index].promise;
                  return value === 'current' || 'Old invalid';
                }
              })}
            />
          );
        }}
      </Form>
    );
    let first!: Promise<boolean>, second!: Promise<boolean>;
    await act(async () => {
      first = methods.trigger(original);
    });
    await act(async () => {
      methods.setValue('items.0.name', 'current');
      second = methods.trigger('items[0].name');
    });
    await act(async () => {
      gates[1].resolve();
      await expect(second).resolves.toBe(true);
    });
    await act(async () => {
      gates[0].resolve();
      await expect(first).resolves.toBe(false);
    });
    expect(methods.formState.errors).toEqual({});
  }
);

it.each(['combo', 'input-table'])(
  '%s clears omitted external defaults without replacing nested input identity',
  kind => {
    let parent!: UseFormReturn, child!: UseFormReturn;
    const view = render(
      <Form
        defaultValue={{items: [{name: 'old', children: [{name: 'editing'}]}]}}
      >
        {form => {
          parent = form;
          const field = (row: UseFormReturn) => {
            child = row;
            return (
              <>
                <input {...row.register('name')} />
                <Combo
                  name="children"
                  control={row.control}
                  itemRender={nested => (
                    <input
                      aria-label="Nested editing"
                      {...nested.register('name')}
                    />
                  )}
                />
              </>
            );
          };
          return kind === 'combo' ? (
            <Combo name="items" control={form.control} itemRender={field} />
          ) : (
            <InputTable
              name="items"
              control={form.control}
              columns={[{tdRender: field}]}
            />
          );
        }}
      </Form>
    );
    const input = view.getByLabelText('Nested editing');
    input.focus();
    act(() => parent.setValue('items.0', {children: [{name: 'editing'}]}));
    act(() => child.resetField('name'));
    expect(parent.getValues('items.0.name')).toBeUndefined();
    expect(view.getByLabelText('Nested editing')).toBe(input);
    expect(document.activeElement).toBe(input);
    act(() =>
      parent.setValue('items.0.children', [{name: 'first'}, {name: 'second'}])
    );
    expect(view.getAllByLabelText('Nested editing')).toHaveLength(2);
    expect(parent.getValues('items.0.children')).toEqual([
      {name: 'first'},
      {name: 'second'}
    ]);
  }
);

it.each(['combo', 'input-table'])(
  '%s removes explicitly unregistered values and retains hidden metadata',
  async kind => {
    let child!: UseFormReturn, hide!: () => void;
    const submitted = jest.fn();
    const ref = React.createRef<FormHandle>();
    function Fields({methods}: {methods: UseFormReturn}) {
      const [visible, setVisible] = React.useState(true);
      hide = () => setVisible(false);
      return (
        <>
          {visible ? <input {...methods.register('profile.name')} /> : null}
          <input {...methods.register('other')} />
        </>
      );
    }
    render(
      <Form
        ref={ref}
        defaultValue={{
          items: [
            {
              id: 'business',
              profile: {name: 'remove', token: 'hidden'},
              other: 'keep'
            }
          ]
        }}
        onSubmit={submitted}
      >
        {parent => {
          const field = (row: UseFormReturn) => {
            child = row;
            return <Fields methods={row} />;
          };
          return kind === 'combo' ? (
            <Combo name="items" control={parent.control} itemRender={field} />
          ) : (
            <InputTable
              name="items"
              control={parent.control}
              columns={[{tdRender: field}]}
            />
          );
        }}
      </Form>
    );
    act(hide);
    act(() => child.unregister('profile.name'));
    await act(async () => {
      await ref.current!.submit();
    });
    expect(submitted).toHaveBeenCalledWith({
      items: [{id: 'business', profile: {token: 'hidden'}, other: 'keep'}]
    });
  }
);

it('prevents native autoSubmit immediately and cancels queued automatic work', async () => {
  jest.useFakeTimers();
  const submitted = jest.fn();
  let methods!: UseFormReturn;
  const view = render(
    <Form autoSubmit onSubmit={submitted}>
      {form => {
        methods = form;
        return <input {...form.register('name')} />;
      }}
    </Form>
  );
  act(() => methods.setValue('name', 'draft'));
  const event = new Event('submit', {bubbles: true, cancelable: true});
  await act(async () => {
    view.container.querySelector('form')!.dispatchEvent(event);
  });
  expect(event.defaultPrevented).toBe(true);
  expect(submitted).toHaveBeenCalledTimes(1);
  await act(async () => jest.advanceTimersByTime(300));
  expect(submitted).toHaveBeenCalledTimes(1);
  view.unmount();
  jest.useRealTimers();
});

it.each(['flat', 'combo', 'input-table'])(
  '%s submits the values captured before asynchronous validation',
  async kind => {
    const started = deferred();
    const gate = deferred();
    const submitted = jest.fn();
    const ref = React.createRef<FormHandle>();
    let child!: UseFormReturn;
    render(
      <Form
        ref={ref}
        defaultValue={
          kind === 'flat' ? {name: 'valid'} : {items: [{name: 'valid'}]}
        }
        onSubmit={submitted}
      >
        {parent => {
          const field = (methods: UseFormReturn) => {
            child = methods;
            return (
              <input
                {...methods.register('name', {
                  validate: async value => {
                    started.resolve();
                    await gate.promise;
                    return value === 'valid';
                  }
                })}
              />
            );
          };
          return kind === 'flat' ? (
            field(parent)
          ) : kind === 'combo' ? (
            <Combo name="items" control={parent.control} itemRender={field} />
          ) : (
            <InputTable
              name="items"
              control={parent.control}
              columns={[{tdRender: field}]}
            />
          );
        }}
      </Form>
    );
    let pending!: Promise<any>;
    await act(async () => {
      pending = ref.current!.submit();
      await started.promise;
    });
    await act(async () => {
      child.setValue('name', 'invalid');
      gate.resolve();
      await pending;
    });
    expect(submitted).toHaveBeenCalledWith(
      kind === 'flat' ? {name: 'valid'} : {items: [{name: 'valid'}]}
    );
  }
);

it.each(['combo', 'input-table'])(
  '%s validates child values from the parent snapshot after an awaited array rule',
  async kind => {
    const started = deferred(),
      gate = deferred();
    const ref = React.createRef<FormHandle>();
    const submitted = jest.fn();
    const checked: any[] = [];
    let child!: UseFormReturn;
    render(
      <Form
        ref={ref}
        defaultValue={{items: [{name: 'invalid'}]}}
        onSubmit={submitted}
      >
        {parent => {
          const field = (methods: UseFormReturn) => {
            child = methods;
            return (
              <input
                {...methods.register('name', {
                  validate: value => {
                    checked.push(value);
                    return value === 'valid';
                  }
                })}
              />
            );
          };
          const rules = {
            validate: async () => {
              started.resolve();
              await gate.promise;
              return true;
            }
          };
          return kind === 'combo' ? (
            <Combo
              name="items"
              control={parent.control}
              rules={rules}
              itemRender={field}
            />
          ) : (
            <InputTable
              name="items"
              control={parent.control}
              rules={rules}
              columns={[{tdRender: field}]}
            />
          );
        }}
      </Form>
    );
    let pending!: Promise<any>;
    await act(async () => {
      pending = ref.current!.submit();
      await started.promise;
    });
    await act(async () => {
      child.setValue('name', 'valid');
      gate.resolve();
      await pending;
    });
    expect(checked).toEqual(['invalid']);
    expect(submitted).not.toHaveBeenCalled();
  }
);

it.each(['combo', 'input-table'])(
  '%s synchronizes parent edits and preserves hidden nested data during rapid child edits',
  async kind => {
    let child!: UseFormReturn, parent!: UseFormReturn;
    const ref = React.createRef<FormHandle>();
    const submitted = jest.fn();
    const view = render(
      <Form
        ref={ref}
        defaultValue={{
          items: [
            {
              id: 'business',
              profile: {
                name: 'old',
                tags: ['a', 'b'],
                nullable: 'old',
                token: 'hidden'
              }
            }
          ]
        }}
        onSubmit={submitted}
      >
        {methods => {
          parent = methods;
          const field = (row: UseFormReturn) => {
            child = row;
            row.register('profile.tags');
            row.register('profile.nullable');
            return <input {...row.register('profile.name')} />;
          };
          return kind === 'combo' ? (
            <Combo name="items" control={methods.control} itemRender={field} />
          ) : (
            <InputTable
              name="items"
              control={methods.control}
              columns={[{tdRender: field}]}
            />
          );
        }}
      </Form>
    );
    act(() => parent.setValue('items.0.profile.name', 'external'));
    expect(
      view.container.querySelector('input[name="profile.name"]')
    ).toHaveValue('external');
    act(() => {
      parent.setValue('items.0.profile.name', 'same-tick');
      child.setValue('profile.tags', ['new']);
      child.setValue('profile.nullable', null);
    });
    await act(async () => {
      await ref.current!.submit();
    });
    expect(submitted).toHaveBeenCalledWith({
      items: [
        {
          id: 'business',
          profile: {
            name: 'same-tick',
            tags: ['new'],
            nullable: null,
            token: 'hidden'
          }
        }
      ]
    });
  }
);

it.each(['combo', 'input-table'])(
  '%s displays nested array errors from submit and trigger',
  async kind => {
    let parent!: UseFormReturn;
    const ref = React.createRef<FormHandle>();
    const view = render(
      <Form ref={ref} defaultValue={{profile: {items: [{name: 'row'}]}}}>
        {methods => {
          parent = methods;
          const rules = {minLength: {value: 2, message: 'Need two rows'}};
          return kind === 'combo' ? (
            <Combo
              name="profile.items"
              control={methods.control}
              rules={rules}
              itemRender={() => null}
            />
          ) : (
            <InputTable
              name="profile.items"
              control={methods.control}
              rules={rules}
              columns={[]}
            />
          );
        }}
      </Form>
    );
    await act(async () => {
      await ref.current!.submit();
    });
    expect(view.getByText('Need two rows')).toBeInTheDocument();
    await act(async () => {
      parent.clearErrors();
      await parent.trigger('profile.items');
    });
    expect(view.getByText('Need two rows')).toBeInTheDocument();
  }
);

it.each([
  ['profile.name', {profile: {name: ''}}],
  ['items.0.name', {items: [{name: ''}]}]
])('validates required fields at %s', async (name, value) => {
  const ref = React.createRef<FormHandle>();
  const submitted = jest.fn();
  const view = render(
    <Form ref={ref} value={value} onSubmit={submitted}>
      {methods => (
        <input {...methods.register(name as string, {required: 'Required'})} />
      )}
    </Form>
  );
  await act(async () => {
    await expect(ref.current!.submit()).resolves.toBe(false);
  });
  expect(submitted).not.toHaveBeenCalled();
  view.unmount();
});

it.each<[string, RegisterOptions, unknown, boolean]>([
  ['false', {validate: () => false}, 'invalid', false],
  ['named validator', {validate: {remote: () => 'Rejected'}}, 'invalid', false],
  [
    'sibling values',
    {validate: (value, values) => value === values.confirm},
    'valid',
    true
  ],
  ['required message', {required: 'Required'}, '', false],
  [
    'disabled required rule',
    {required: {value: false, message: 'Required'}},
    '',
    true
  ],
  [
    'pattern',
    {pattern: {value: /^good$/, message: 'Bad pattern'}},
    'bad',
    false
  ],
  ['numeric minimum', {min: {value: 2, message: 'Too small'}}, 1, false]
])('preserves %s validation semantics', async (_, rules, name, valid) => {
  const ref = React.createRef<FormHandle>();
  const submitted = jest.fn();
  let methods!: UseFormReturn;
  render(
    <Form ref={ref} value={{name, confirm: 'valid'}} onSubmit={submitted}>
      {form => {
        methods = form;
        void form.formState.errors;
        return <input {...form.register('name', rules)} />;
      }}
    </Form>
  );
  await act(async () => {
    const result = await ref.current!.submit();
    expect(Boolean(result)).toBe(valid);
  });
  expect(submitted).toHaveBeenCalledTimes(valid ? 1 : 0);
  if (typeof rules.required === 'string') {
    expect(methods.formState.errors.name?.message).toBe('Required');
  }
});

it.each(['combo', 'input-table'])(
  '%s immediately submits current values and preserves business ids',
  async kind => {
    const ref = React.createRef<FormHandle>();
    const submitted = jest.fn();
    let child!: UseFormReturn;
    render(
      <Form
        ref={ref}
        value={{items: [{id: 'business-42', name: 'original'}]}}
        onSubmit={submitted}
      >
        {parent => {
          const field = (methods: UseFormReturn) => {
            child = methods;
            return <input {...methods.register('name')} />;
          };
          return kind === 'combo' ? (
            <Combo name="items" control={parent.control} itemRender={field} />
          ) : (
            <InputTable
              name="items"
              control={parent.control}
              columns={[{tdRender: field}]}
            />
          );
        }}
      </Form>
    );
    act(() => child.setValue('name', 'latest'));
    await act(async () => {
      await ref.current!.submit();
    });
    expect(submitted).toHaveBeenCalledWith({
      items: [{id: 'business-42', name: 'latest'}]
    });
  }
);

it.each(['combo', 'input-table'])(
  '%s validates remaining rows after deleting the first and adding a row',
  async kind => {
    const ref = React.createRef<FormHandle>();
    const submitted = jest.fn();
    const view = render(
      <Form
        ref={ref}
        value={{items: [{name: 'removed'}, {name: ''}]}}
        onSubmit={submitted}
      >
        {parent => {
          const field = (methods: UseFormReturn) => (
            <input {...methods.register('name', {required: true})} />
          );
          return kind === 'combo' ? (
            <Combo
              name="items"
              control={parent.control}
              scaffold={{name: 'valid'}}
              itemRender={field}
            />
          ) : (
            <InputTable
              name="items"
              control={parent.control}
              scaffold={{name: 'valid'}}
              addable
              removable
              columns={[{tdRender: field}]}
            />
          );
        }}
      </Form>
    );
    fireEvent.click(
      view.container.querySelector(
        '[class*="Combo-delBtn"], [class*="Table-delBtn"]'
      )!
    );
    fireEvent.click(
      view.container.querySelector(
        '[class*="Combo-addBtn"], [class*="InputTable-toolbar"] button'
      )!
    );
    await act(async () => {
      await expect(ref.current!.submit()).resolves.toBe(false);
    });
    expect(submitted).not.toHaveBeenCalled();
  }
);

it.each(['combo', 'input-table'])(
  '%s runs child validation after a successful parent rule and uses the latest rule',
  async kind => {
    const ref = React.createRef<FormHandle>();
    const submitted = jest.fn();
    const latest = jest.fn(() => 'Latest rule failed');
    let child!: UseFormReturn;
    const form = (validate: () => string | boolean) => (
      <Form ref={ref} value={{items: [{name: ''}]}} onSubmit={submitted}>
        {parent => {
          const field = (methods: UseFormReturn) => {
            child = methods;
            return <input {...methods.register('name', {required: true})} />;
          };
          return kind === 'combo' ? (
            <Combo
              name="items"
              control={parent.control}
              rules={{validate}}
              itemRender={field}
            />
          ) : (
            <InputTable
              name="items"
              control={parent.control}
              rules={{validate}}
              columns={[{tdRender: field}]}
            />
          );
        }}
      </Form>
    );
    const view = render(form(() => true));
    await act(async () => {
      await expect(ref.current!.submit()).resolves.toBe(false);
    });
    act(() => child.setValue('name', 'valid'));
    view.rerender(form(latest));
    await act(async () => {
      await expect(ref.current!.submit()).resolves.toBe(false);
    });
    expect(latest).toHaveBeenCalled();
    expect(submitted).not.toHaveBeenCalled();
  }
);

it.each(['combo', 'input-table'])(
  '%s applies array limits to row counts',
  async kind => {
    const ref = React.createRef<FormHandle>();
    const form = (minLength: number) => (
      <Form ref={ref} value={{items: [{name: 'valid'}]}}>
        {parent =>
          kind === 'combo' ? (
            <Combo
              name="items"
              control={parent.control}
              minLength={minLength}
              maxLength={2}
              itemRender={() => null}
            />
          ) : (
            <InputTable
              name="items"
              control={parent.control}
              minLength={minLength}
              maxLength={2}
              columns={[]}
            />
          )
        }
      </Form>
    );
    const view = render(form(2));
    await act(async () => {
      await expect(ref.current!.submit()).resolves.toBe(false);
    });
    view.rerender(form(1));
    await act(async () => {
      await expect(ref.current!.submit()).resolves.toEqual({
        items: [{name: 'valid'}]
      });
    });
  }
);

it.each([null, undefined, 'Invalid form', new Error('Invalid form')])(
  'settles form validation after rejecting %s',
  async failure => {
    const ref = React.createRef<FormHandle>();
    let methods!: UseFormReturn;
    render(
      <Form
        ref={ref}
        translate={key => key}
        onValidate={async () => {
          throw failure;
        }}
      >
        {form => {
          methods = form;
          void form.formState.isSubmitting;
          return null;
        }}
      </Form>
    );
    await act(async () => {
      await expect(ref.current!.validate()).resolves.toBe(
        failure == null ? 'Form.validateFailed' : 'Invalid form'
      );
    });
    expect(methods.formState.isSubmitting).toBe(false);
  }
);

it.each(['native', 'automatic'])(
  'reports %s submission rejections in form state',
  async mode => {
    jest.useFakeTimers();
    let methods!: UseFormReturn;
    const failure = new Error('Save failed');
    const view = render(
      <Form
        autoSubmit={mode === 'automatic'}
        onSubmit={async () => {
          throw failure;
        }}
      >
        {form => {
          methods = form;
          void form.formState.errors;
          return <input {...form.register('name')} />;
        }}
      </Form>
    );
    await act(async () => {
      if (mode === 'automatic') {
        methods.setValue('name', 'edited');
        jest.advanceTimersByTime(300);
      } else fireEvent.submit(view.container.querySelector('form')!);
    });
    expect(methods.formState.errors.root?.submit?.message).toBe('Save failed');
    view.unmount();
    jest.useRealTimers();
  }
);
