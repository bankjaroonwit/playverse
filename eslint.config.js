import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'coverage'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    // Route table holds lazy() page constants, not components.
    files: ['src/app/router.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    // Module boundary rule (docs/ARCHITECTURE.md §7): games may only depend on the
    // game contract, core services, the UI kit and games/_shared.
    files: ['src/games/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^@/(pages|features|app)(/|$)',
              message: 'Games must not import platform pages/features/app.',
            },
            {
              regex: '^@/core/(?!game/contract$|services(/|$)|score$)',
              message: 'Games may only import @/core/game/contract, @/core/services and @/core/score from core.',
            },
            {
              regex: '^@/games/(?!_shared(/|$))',
              message: 'Games must not import other games (use relative imports inside your own game).',
            },
            { regex: '^@/stores(/|$)', message: 'Games must not import platform stores; use GameContext.' },
          ],
        },
      ],
    },
  },
);
