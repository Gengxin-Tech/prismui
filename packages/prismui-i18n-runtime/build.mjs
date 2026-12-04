import {copyFile, mkdir, rm} from 'node:fs/promises';
import {rollup} from 'rollup';

await rm('lib', {recursive: true, force: true});
await mkdir('lib', {recursive: true});
const bundle = await rollup({input: 'es/index.js', external: ['prismui-core']});
try {
  await bundle.write({file: 'lib/index.js', format: 'cjs', exports: 'named'});
  await copyFile('es/index.d.ts', 'lib/index.d.ts');
} finally {
  await bundle.close();
}
