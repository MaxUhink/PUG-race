// Prüft den Code auf typische Fehler (npm run lint). ESLint gehört nicht zum Spiel und wird nur im GitHub-Ablauf „Tests“ geladen.
// Lokal einmalig: npm install --no-save eslint@9 @eslint/js@9 globals@15
import js from '@eslint/js';
import globals from 'globals';
export default [
  { ignores: ['public/vendor/**', 'node_modules/**', '.gepackt/**'] },
  js.configs.recommended,
  { files: ['**/*.mjs'], languageOptions: { ecmaVersion: 2024, sourceType: 'module' }, rules: { 'no-empty': 'off', 'no-control-regex': 'off', 'no-self-compare': 'error', 'no-unreachable-loop': 'error', 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }] } },
  { files: ['public/src/client/**'], languageOptions: { globals: globals.browser } },
  { files: ['server.mjs', 'server/**', 'scripts/**', 'test/**', 'eslint.config.mjs'], languageOptions: { globals: globals.node } },
  { files: ['public/src/shared/**'], languageOptions: { globals: globals['shared-node-browser'] } }      // läuft im Browser und auf dem Server: nur, was es in beiden gibt
];
