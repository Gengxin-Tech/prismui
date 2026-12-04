import {snapShotTest} from '../snapShotTest';

test('hideMark', async () => {
  await snapShotTest('./docx/simple/hideMark.xml');
});
