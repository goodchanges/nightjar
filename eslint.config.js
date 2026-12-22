import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import sonarjs from 'eslint-plugin-sonarjs';
import ts from 'typescript-eslint';

export default defineConfig(
  js.configs.recommended,
  {
    files: ['**/*.ts'],
    extends: [ts.configs.recommended],
    rules: { '@typescript-eslint/consistent-type-imports': 'error' },
  },
  {
    files: ['src/**/*.ts', 'test/**/*.ts'],
    extends: [sonarjs.configs.recommended],
    languageOptions: { parserOptions: { project: './tsconfig.json', tsconfigRootDir: import.meta.dirname } },
    rules: {
      // Leave these five style and complexity judgements to review and the unchanged Cloud gate.
      'sonarjs/cognitive-complexity': 'off',
      'sonarjs/no-nested-conditional': 'off',
      'sonarjs/no-nested-template-literals': 'off',
      'sonarjs/function-return-type': 'off',
      'sonarjs/regex-complexity': 'off',
    },
  },
  {
    files: ['test/discord.test.ts'],
    // Deliberate HTTP webhook fixture: the test proves it is rejected without sending data.
    rules: { 'sonarjs/no-clear-text-protocols': 'off' },
  },
  {
    files: ['test/redact.test.ts'],
    // Deliberate synthetic password fixtures exercise the redactor without real credentials.
    rules: { 'sonarjs/no-hardcoded-passwords': 'off' },
  },
);
