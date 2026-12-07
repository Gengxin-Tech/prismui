import {act, fireEvent, render} from '@testing-library/react';
import {clearStoresCache, render as renderSchema} from '../../src';
import {makeEnv} from '../helper';

afterEach(() => clearStoresCache());

it('preserves a template click target across a React commit after mouseup', async () => {
  const env = makeEnv({filterHtml: value => value});
  const tree = (revision: number) =>
    renderSchema(
      {
        type: 'tpl',
        tpl: 'Department <span data-testid="target">(example.Department)</span>',
        className: `revision-${revision}`
      },
      {data: {revision}},
      env
    );
  const view = render(tree(0));
  await act(async () => {});
  const target = view.getByTestId('target');
  const clicked = jest.fn();
  target.addEventListener('click', clicked);

  fireEvent.mouseDown(target);
  fireEvent.mouseUp(target);
  view.rerender(tree(1));
  await act(async () => {});

  expect(view.container.querySelector('.revision-1')).toBeInTheDocument();
  expect(view.getByTestId('target') === target).toBe(true);
  expect(target.isConnected).toBe(true);
  fireEvent.click(target);
  expect(clicked).toHaveBeenCalledTimes(1);
});

it('updates the HTML when the evaluated template changes', async () => {
  const env = makeEnv({filterHtml: value => value});
  const tree = (label: string) =>
    renderSchema(
      {type: 'tpl', tpl: '<span data-testid="target">${label}</span>'},
      {data: {label}},
      env
    );
  const view = render(tree('Before'));
  await act(async () => {});
  const target = view.getByTestId('target');

  view.rerender(tree('After'));
  await act(async () => {});

  expect(view.getByTestId('target')).toHaveTextContent('After');
  expect(target.isConnected).toBe(false);
});

it('reevaluates the HTML filter when its output changes', async () => {
  let label = 'Before';
  const env = makeEnv({
    filterHtml: () => `<span data-testid="target">${label}</span>`
  });
  const tree = (revision: number) =>
    renderSchema(
      {type: 'tpl', raw: 'Unchanged input', className: `revision-${revision}`},
      {},
      env
    );
  const view = render(tree(0));
  await act(async () => {});

  label = 'After';
  view.rerender(tree(1));
  await act(async () => {});

  expect(view.getByTestId('target')).toHaveTextContent('After');
});
