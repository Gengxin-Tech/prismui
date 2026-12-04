import {snapShotTest} from '../snapShotTest';

test('bold', async () => {
  await snapShotTest('./docx/simple/bold.xml');
});
