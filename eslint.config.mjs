import js from '@eslint/js';
import globals from 'globals';

// As páginas são scripts simples que publicam um módulo Lethe* cada.
export default [
  { ignores: ['docs/exemplo/dados.js'] },
  js.configs.recommended,
  {
    rules: {
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }],
      'no-var': 'error',
      'prefer-const': 'error',
      'no-console': 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      // O conteúdo de um ficheiro nunca entra na página como HTML.
      'no-restricted-properties': ['error',
        ...['innerHTML', 'outerHTML', 'insertAdjacentHTML'].map((property) => ({ property, message: 'Usa textContent.' })),
        { object: 'document', property: 'write', message: 'Usa textContent.' }],
      'no-restricted-globals': ['error',
        ...['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'localStorage', 'sessionStorage', 'indexedDB']
          .map((name) => ({ name, message: 'Nada sai do browser nem fica guardado.' }))],
    },
  },
  { files: ['docs/js/**/*.js'], languageOptions: { sourceType: 'script', globals: globals.browser } },
  { files: ['tests/js/**/*.js', 'scripts/**/*.js'], languageOptions: { sourceType: 'commonjs', globals: globals.node }, rules: { 'no-console': 'off' } },
];
