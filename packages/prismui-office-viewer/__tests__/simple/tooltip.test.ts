import {snapShotTest} from '../snapShotTest';

test('tooltip', async () => {
  await snapShotTest('./docx/simple/tooltip.xml');
});
