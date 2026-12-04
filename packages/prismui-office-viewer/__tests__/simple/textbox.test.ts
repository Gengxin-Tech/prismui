import {snapShotTest} from '../snapShotTest';

test('textbox', async () => {
  await snapShotTest('./docx/simple/textbox.xml');
});
