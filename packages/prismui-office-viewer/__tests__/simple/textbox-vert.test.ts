import {snapShotTest} from '../snapShotTest';

test('text', async () => {
  await snapShotTest('./docx/simple/textbox-vert.xml');
});
