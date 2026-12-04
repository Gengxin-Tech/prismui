import {snapShotTest} from '../snapShotTest';

test('all-shape-1', async () => {
  await snapShotTest('./docx/simple/all-shape-1.xml');
});
