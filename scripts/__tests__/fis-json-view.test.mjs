import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../../', import.meta.url));
const fis = require('fis3');

fis.project.setProjectRoot(root);
fis.project.currentMedia('gh-pages');
require('../../fis-conf.js');
fis.util.pipe('hook', (processor, settings) => processor(fis, settings));

const importer = fis.file(
  fileURLToPath(
    new URL(
      '../../packages/prismui-core/src/components/JsonView.tsx',
      import.meta.url
    )
  )
);

for (const entry of ['', '/editor', '/light', '/dark', '/monokai', '/vscode']) {
  const id = `@uiw/react-json-view${entry}`;

  test(`documentation builds resolve the JSON viewer entry ${id}`, () => {
    const result = fis.project.lookup(id, importer);

    assert.ok(result.file, `${id} must be included in the FIS resource map`);
    assert.equal(result.file.fullname, require.resolve(id));
  });
}
