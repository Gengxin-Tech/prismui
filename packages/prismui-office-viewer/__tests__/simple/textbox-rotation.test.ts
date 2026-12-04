import {snapShotTest} from '../snapShotTest';

test('textbox-rotation', async () => {
  await snapShotTest('./docx/simple/textbox-rotation.xml');
});
