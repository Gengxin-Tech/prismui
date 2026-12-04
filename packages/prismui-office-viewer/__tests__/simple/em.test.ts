import {snapShotTest} from '../snapShotTest';

test('em', async () => {
  await snapShotTest('./docx/simple/em.xml');
});
