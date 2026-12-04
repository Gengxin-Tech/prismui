import {snapShotTest} from '../snapShotTest';

test('list', async () => {
  await snapShotTest('./docx/simple/list.xml');
});
