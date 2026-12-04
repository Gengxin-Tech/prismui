import {copyFile, mkdir, rm} from 'node:fs/promises';
import {rollup} from 'rollup';
import commonjs from '@rollup/plugin-commonjs';
import {nodeResolve} from '@rollup/plugin-node-resolve';
import replace from '@rollup/plugin-replace';

await rm('lib', {recursive: true, force: true});
await mkdir('lib', {recursive: true});
const bundle = await rollup({
  input: 'src/index.js',
  plugins: [
    nodeResolve({browser: true, preferBuiltins: false}),
    commonjs(),
    replace({
      'process.env.NODE_ENV': JSON.stringify('production'),
      'preventAssignment': true
    })
  ]
});
try {
  await bundle.write({
    file: 'lib/index.min.js',
    format: 'cjs',
    exports: 'named'
  });
  await copyFile('src/index.d.ts', 'lib/index.d.ts');
} finally {
  await bundle.close();
}
