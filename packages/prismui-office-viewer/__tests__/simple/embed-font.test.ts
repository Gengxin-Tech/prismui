import {snapShotTest} from '../snapShotTest';

test('embed-font', async () => {
  await snapShotTest('./docx/simple/embed-font.xml');
});
