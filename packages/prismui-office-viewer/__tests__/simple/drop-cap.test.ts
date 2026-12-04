import {snapShotTest} from '../snapShotTest';

test('drop-cap', async () => {
  await snapShotTest('./docx/simple/drop-cap.xml');
});
