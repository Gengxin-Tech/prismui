import {snapShotTest} from '../snapShotTest';

test('sdt', async () => {
  await snapShotTest('./docx/simple/sdt.xml');
});
