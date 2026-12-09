import assert from 'node:assert/strict';
import {test} from 'node:test';
import directives from '../sdk-build/rollup-fis-directives.js';

for (const source of [
  'function filterUrl(url: string) { return url; }',
  'function filterUrl(url) { return url; }'
]) {
  test(`SDK worker URLs preserve the directory separator in ${source}`, () => {
    const transformed = directives.rewriteSdkFilterUrl(
      source,
      'amis.sdkBasePath'
    );
    const filterUrl = new Function('amis', `${transformed}; return filterUrl;`)(
      {
        sdkBasePath: 'https://cdn.example.test/assets/prismui'
      }
    );
    for (const asset of [
      '/thirds/monaco-editor/min/vs/loader.js',
      '/thirds/monaco-editor/min/vs/language/css/cssWorker.js',
      '/thirds/pdfjs-dist/build/pdf.worker.min.mjs'
    ]) {
      assert.equal(
        filterUrl(asset),
        `https://cdn.example.test/assets/prismui${asset}`
      );
    }
  });
}
