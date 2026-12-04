import {snapShotTest} from '../snapShotTest';

test('br', async () => {
  await snapShotTest('./docx/simple/br.xml');
});
