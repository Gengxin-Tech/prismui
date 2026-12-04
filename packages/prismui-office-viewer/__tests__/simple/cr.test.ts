import {snapShotTest} from '../snapShotTest';

test('cr', async () => {
  await snapShotTest('./docx/simple/cr.xml');
});
