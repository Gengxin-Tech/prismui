import {observe} from 'mobx';
import {destroy} from 'mobx-state-tree';
import {ComboStore, UniqueGroup} from '../../src/store/combo';
import {FormItemStore} from '../../src/store/formItem';
import {addStore, removeStore} from '../../src/store/manager';

it('removes unique references locally while preserving sibling order', () => {
  const group = UniqueGroup.create({
    name: 'field',
    itemsRef: ['same', 'left', 'same', 'right', 'same']
  });
  const item = FormItemStore.create({
    id: 'same',
    storeType: 'FormItemStore',
    name: 'field'
  });
  const changes: Array<{removed: number; added: number}> = [];
  const stop = observe(group.itemsRef, change => {
    if (change.type === 'splice')
      changes.push({removed: change.removedCount, added: change.addedCount});
  });

  group.removeItem(item);
  group.removeItem(item);

  expect(Array.from(group.itemsRef)).toEqual(['left', 'right']);
  expect(changes).toEqual([
    {removed: 1, added: 0},
    {removed: 1, added: 0},
    {removed: 1, added: 0}
  ]);
  stop();
  destroy(group);
  destroy(item);
});

it('removes each unique reference once during batch disposal', () => {
  const items = Array.from({length: 256}, (_, index) =>
    FormItemStore.create({
      id: `unique-${index}`,
      storeType: 'FormItemStore',
      name: 'field'
    })
  );
  const group = UniqueGroup.create({
    name: 'field',
    itemsRef: items.map(item => item.id)
  });
  let removed = 0;
  let added = 0;
  const stop = observe(group.itemsRef, change => {
    if (change.type === 'splice') {
      removed += change.removedCount;
      added += change.addedCount;
    }
  });

  items.forEach(item => group.removeItem(item));

  expect(group.itemsRef).toHaveLength(0);
  expect({removed, added}).toEqual({removed: items.length, added: 0});
  stop();
  destroy(group);
  items.forEach(destroy);
});

it('keeps remaining unique members and tolerates repeated unbinding', () => {
  const combo = ComboStore.create(
    {id: 'unique-combo', storeType: 'ComboStore'},
    {}
  );
  const first = FormItemStore.create({
    id: 'unique-first',
    storeType: 'FormItemStore',
    name: 'field',
    options: [{value: 'first'}, {value: 'last'}],
    selectedOptions: [{value: 'first'}]
  });
  const last = FormItemStore.create({
    id: 'unique-last',
    storeType: 'FormItemStore',
    name: 'field',
    options: [{value: 'first'}, {value: 'last'}],
    selectedOptions: [{value: 'last'}]
  });
  [first, last].forEach(addStore);
  combo.bindUniuqueItem(first);
  combo.bindUniuqueItem(last);
  expect(combo.addable).toBe(false);

  combo.unBindUniuqueItem(first);
  expect(combo.uniques.get('field')!.items).toEqual([last]);
  expect(combo.addable).toBe(true);
  combo.unBindUniuqueItem(last);
  expect(combo.uniques.size).toBe(0);
  expect(() => combo.unBindUniuqueItem(last)).not.toThrow();

  [first, last].forEach(removeStore);
  destroy(combo);
});
