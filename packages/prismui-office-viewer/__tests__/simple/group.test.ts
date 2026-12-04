import {snapShotTest} from '../snapShotTest';

test('group', async () => {
  await snapShotTest('./docx/simple/group.docx');
});

test('group-in-group', async () => {
  await snapShotTest('./docx/simple/group-in-group.docx');
});

test('shape-group', async () => {
  await snapShotTest('./docx/simple/shape-group.docx');
});
