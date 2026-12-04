import {snapShotTest} from '../snapShotTest';

test('sym', async () => {
  await snapShotTest('./docx/simple/sym.xml');
});
