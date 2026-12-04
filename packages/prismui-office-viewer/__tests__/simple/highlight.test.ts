import {snapShotTest} from '../snapShotTest';

test('highlight', async () => {
  await snapShotTest('./docx/simple/highlight.xml');
});
