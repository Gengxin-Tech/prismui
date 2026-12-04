import {snapShotTest} from '../snapShotTest';

test('link', async () => {
  await snapShotTest('./docx/simple/link.xml');
});
