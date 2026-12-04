import {snapShotTest} from '../snapShotTest';

test('svg', async () => {
  await snapShotTest('./docx/simple/svg.xml');
});
