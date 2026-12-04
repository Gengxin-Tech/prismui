import {snapShotTest} from '../snapShotTest';

test('textbox-behindDoc', async () => {
  await snapShotTest('./docx/simple/textbox-behindDoc.xml');
});
