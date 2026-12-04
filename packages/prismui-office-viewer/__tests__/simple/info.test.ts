import {snapShotTest} from '../snapShotTest';

test('info', async () => {
  await snapShotTest('./docx/simple/info.xml');
});
