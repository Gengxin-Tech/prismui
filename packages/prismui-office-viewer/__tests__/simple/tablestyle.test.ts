import {snapShotTest} from '../snapShotTest';

test('tablestyle', async () => {
  await snapShotTest('./docx/simple/tablestyle.xml');
});
