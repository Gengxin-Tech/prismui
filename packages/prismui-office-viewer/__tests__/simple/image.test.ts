import {snapShotTest} from '../snapShotTest';

test('image', async () => {
  await snapShotTest('./docx/simple/image.xml');
});
