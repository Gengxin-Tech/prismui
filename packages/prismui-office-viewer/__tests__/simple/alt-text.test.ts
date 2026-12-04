import {snapShotTest} from '../snapShotTest';

test('alt-text', async () => {
  await snapShotTest('./docx/simple/alt-text.xml');
});
