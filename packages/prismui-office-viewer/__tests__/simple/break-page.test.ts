import {snapShotTest} from '../snapShotTest';

test('break-page', async () => {
  await snapShotTest('./docx/simple/break-page.xml');
});
