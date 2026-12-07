import eslint from '@eslint/js';
import {defineConfig} from 'eslint/config';
import tseslint from 'typescript-eslint';

export const errorContractRules = {
  'no-throw-literal': 'error',
  'prefer-promise-reject-errors': 'error'
};

export default defineConfig(
  eslint.configs.recommended,
  tseslint.configs.recommended,
  {rules: errorContractRules}
);
