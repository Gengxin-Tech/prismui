import {snapShotTest} from '../snapShotTest';

test('pinyin', async () => {
  await snapShotTest('./docx/simple/pinyin.xml');
});
