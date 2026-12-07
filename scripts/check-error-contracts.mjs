import {ESLint} from 'eslint';
import tseslint from 'typescript-eslint';
import {errorContractRules} from '../eslint.config.mjs';

const files = ['packages/*/{src,__tests__}/**/*.{js,jsx,ts,tsx}'];
const eslint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: [
    // The bundled upstream parser retains its original lint directives.
    {ignores: ['packages/prismui-office-viewer/src/util/saxes.ts']},
    {
      files,
      languageOptions: {
        parser: tseslint.parser,
        parserOptions: {ecmaFeatures: {jsx: true}}
      },
      linterOptions: {reportUnusedDisableDirectives: false},
      rules: errorContractRules
    }
  ]
});
const results = await eslint.lintFiles(files);
const formatter = await eslint.loadFormatter('stylish');
process.stdout.write(formatter.format(results));
process.exitCode = results.some(result => result.errorCount > 0) ? 1 : 0;
