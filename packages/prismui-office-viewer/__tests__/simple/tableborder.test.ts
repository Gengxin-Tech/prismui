import {snapShotTest} from '../snapShotTest';

test('tableborder', async () => {
  await snapShotTest('./docx/simple/tableborder.xml');
});
