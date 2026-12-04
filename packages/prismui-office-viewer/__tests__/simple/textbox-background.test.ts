import {snapShotTest} from '../snapShotTest';

test('textbox-background', async () => {
  await snapShotTest('./docx/simple/textbox-background.xml');
});
