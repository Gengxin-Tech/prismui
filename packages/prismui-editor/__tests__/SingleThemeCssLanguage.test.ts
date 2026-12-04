import fs from 'fs';
import path from 'path';
import vm from 'vm';
import ts from 'typescript';

it('compiles the actual Monarch delimiter rule and recognizes operators', () => {
  const filename = path.join(
    __dirname,
    '../src/renderer/style-control/SingleThemeCssCode.tsx'
  );
  const source = ts.createSourceFile(
    filename,
    fs.readFileSync(filename, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );
  let initializer: ts.Expression | undefined;
  source.forEachChild(node => {
    if (ts.isVariableStatement(node)) {
      initializer ||= node.declarationList.declarations.find(
        declaration => declaration.name.getText(source) === 'conf'
      )?.initializer;
    }
  });
  expect(initializer).toBeDefined();
  const language = vm.runInNewContext('(' + initializer!.getText(source) + ')');
  const [pattern] = language.tokenizer.term.find(
    (rule: unknown[]) => rule[1] === 'delimiter'
  );
  const delimiter = new RegExp(`^(?:${pattern})$`);
  for (const symbol of '-<>=+*/^|~,') {
    expect(delimiter.test(symbol)).toBe(true);
  }
  expect(delimiter.test('a')).toBe(false);
});
