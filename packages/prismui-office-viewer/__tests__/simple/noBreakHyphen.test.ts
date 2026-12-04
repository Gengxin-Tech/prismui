import {snapShotTest} from '../snapShotTest';

test('noBreakHyphen', async () => {
  await snapShotTest('./docx/simple/noBreakHyphen.xml');
});
