import assert from 'node:assert/strict';
import {mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {test} from 'node:test';

const require = createRequire(import.meta.url);
require('ts-node').register({
  transpileOnly: true,
  compilerOptions: {module: 'commonjs', target: 'es2020', composite: false}
});
const {RegistryNodeParser} = require('../build-schemas.ts');
const {
  createProgram,
  createParser,
  createFormatter,
  SchemaGenerator,
  CircularReferenceNodeParser
} = require('ts-json-schema-generator');

function generateSchema(t, source, additionalProperties) {
  const directory = mkdtempSync(
    path.join(tmpdir(), 'prismui-schema-registry-')
  );
  t.after(() => rmSync(directory, {recursive: true, force: true}));
  const file = path.join(directory, 'schema.ts');
  const tsconfig = path.join(directory, 'tsconfig.json');
  writeFileSync(
    tsconfig,
    JSON.stringify({compilerOptions: {types: [], lib: ['ES5']}})
  );
  writeFileSync(file, source);
  const config = {
    path: file,
    tsconfig,
    type: 'Schema',
    skipTypeCheck: true,
    additionalProperties
  };
  const program = createProgram(config);
  const parser = createParser(program, config, chain => {
    chain.addNodeParser(
      new CircularReferenceNodeParser(
        new RegistryNodeParser(program.getTypeChecker(), chain, false)
      )
    );
  });
  return new SchemaGenerator(
    program,
    parser,
    createFormatter(config),
    config
  ).createSchema('Schema');
}

for (const [registry, aggregate, discriminant] of [
  ['SchemaRegistry', 'AMISSchemaRegistry', 'type'],
  ['ActionRegistry', 'AMISActionRegistry', 'actionType']
]) {
  for (const inheritance of ['direct', 'generic', 'mapped', 'transitive']) {
    for (const additionalProperties of [false, true]) {
      test(`${registry} ${inheritance} inheritance (additionalProperties=${additionalProperties})`, t => {
        const modern = `{${discriminant}: 'modern'; documentId: string}`;
        const bases = {
          direct: `interface ${registry} {modern: ${modern}}`,
          generic: `interface Common<T> {modern: T}; interface ${registry} extends Common<${modern}> {}`,
          mapped: `type Common = {[K in 'modern']: ${modern}}; interface ${registry} extends Common {}`,
          transitive: `interface Common<T> {modern: T}; interface Wrapper<T> extends Common<T> {}; interface ${registry} extends Wrapper<${modern}> {}`
        };
        const schema = generateSchema(
          t,
          `
          ${bases[inheritance]}
          interface ${aggregate} extends ${registry} {
            builtin: {${discriminant}: 'builtin'; label: string};
          }
          interface ${registry} {
            modernMerged: {${discriminant}: 'modern-merged'; count: number};
          }
          interface ${aggregate} {
            legacy: {${discriminant}: 'legacy'; enabled: boolean};
          }
          export type Schema = ${aggregate}[keyof ${aggregate}];
        `,
          additionalProperties
        );
        const union = schema.anyOf;
        assert.equal(union.length, 4);
        const byType = Object.fromEntries(
          union.map(member => [member.properties[discriminant].const, member])
        );
        assert.deepEqual(Object.keys(byType).sort(), [
          'builtin',
          'legacy',
          'modern',
          'modern-merged'
        ]);
        assert.equal(byType.modern.properties.documentId.type, 'string');
        assert.deepEqual(byType.modern.required, [discriminant, 'documentId']);
        assert.equal(byType['modern-merged'].properties.count.type, 'number');
        assert.equal(byType.legacy.properties.enabled.type, 'boolean');
      });
    }
  }
}

test('component value types named Registry keep the configured additional properties', t => {
  const schema = generateSchema(
    t,
    `
    interface DocumentRegistry {type: 'modern'; documentId: string}
    interface SchemaRegistry {modern: DocumentRegistry}
    interface AMISSchemaRegistry extends SchemaRegistry {
      legacy: {type: 'legacy'; enabled: boolean}
    }
    export type Schema = AMISSchemaRegistry[keyof AMISSchemaRegistry];
  `,
    true
  );
  const modern = schema.anyOf.find(
    member => member.properties.type.const === 'modern'
  );
  assert.notEqual(modern.additionalProperties, false);
  assert.equal(modern.properties.documentId.type, 'string');
  assert.deepEqual(modern.required, ['type', 'documentId']);
});
