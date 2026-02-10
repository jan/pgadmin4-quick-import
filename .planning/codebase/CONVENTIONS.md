# Coding Conventions

**Analysis Date:** 2026-02-10

## Naming Patterns

**Files:**
- Component files: PascalCase with .jsx extension (e.g., `Statistics.jsx`, `Menu.jsx`)
- Utility/helper files: camelCase with .js extension (e.g., `validators.js`, `socket_instance.js`)
- Test files: match component/module name + `.spec.js` or `.test.js` (e.g., `SchemaDialogView.spec.js`)
- React hooks: camelCase prefixed with `use` (e.g., `useFieldValue.js`)

**Functions:**
- Regular functions: camelCase (e.g., `openSocket()`, `socketApiGet()`, `getColumn()`)
- Validator functions: suffixed with `Validator` (e.g., `minMaxValidator()`, `integerValidator()`)
- Helper/utility functions: descriptive camelCase (e.g., `createSingleLineStatistics()`, `getTableData()`)

**Variables:**
- Local variables: camelCase (e.g., `socketObj`, `nodeStats`, `colData`)
- Constants: UPPER_SNAKE_CASE when truly constant (e.g., via `const` declarations)
- Private/internal variables: prefixed with underscore if convention observed (e.g., `_` for unused params via ignore pattern)
- Object properties: camelCase (e.g., `enableSorting`, `enableResizing`)

**Types:**
- TypeScript component types: PascalCase (e.g., interfaces and custom types follow React conventions)
- Props interfaces: `[ComponentName]Props`
- State/context types: Descriptive PascalCase names

## Code Style

**Formatting:**
- Indentation: 2 spaces (enforced by ESLint)
- Line breaks: Unix style (linebreak-style: 0 - not enforced but standardized)
- Quotes: Single quotes for strings (enforced by ESLint rule `quotes: ['error', 'single']`)
- Semicolons: Always required at end of statements (enforced by ESLint rule `semi: ['error', 'always']`)
- Trailing commas: Only in multiline constructs (enforced by ESLint rule `comma-dangle: ['error', 'only-multiline']`)

**Linting:**
- Tool: ESLint v9.39.2 with Babel parser support
- Config files:
  - Web: `/web/.eslintrc.js` (flat config format)
  - Runtime: `/runtime/.eslintrc.js` (flat config format)
- Key rules:
  - Unused imports must be removed (enforced via `eslint-plugin-unused-imports`)
  - Unused variables: warn for all, but ignore patterns starting with `_` (e.g., unused destructuring params)
  - No console output except `.warn()` and `.error()`
  - React: JSX runtime mode (no need to import React in JSX files)

**TypeScript:**
- Parser: `@babel/eslint-parser` with TypeScript preset
- Rules for .ts/.tsx files:
  - `@typescript-eslint/no-explicit-any`: off (permissive)
  - `@typescript-eslint/no-unused-vars`: error
  - `@typescript-eslint/no-this-alias`: off
- Compilation: via Babel with TypeScript preset

## Import Organization

**Order:**
1. External library imports (react, lodash, etc.)
2. Path-aliased imports (sources/*, pgadmin/*, browser/*, etc.)
3. Relative imports (./, ../)
4. Type/interface imports if using TypeScript

**Example from codebase:**
```javascript
// /web/pgadmin/misc/statistics/static/js/Statistics.jsx
import _ from 'lodash';
import { styled } from '@mui/material/styles';
import React, { useEffect } from 'react';
import PgTable from 'sources/components/PgTable';
import gettext from 'sources/gettext';
import PropTypes from 'prop-types';
import getApiInstance from 'sources/api_instance';
import { getURL } from '../../../static/utils/utils';
import Loader from 'sources/components/Loader';
```

**Path Aliases:**
- `sources/` → `/web/pgadmin/static/js/` (webpack alias)
- `browser/` → `/web/pgadmin/browser/static/js/`
- `pgadmin.schema.dir/` → `/web/pgadmin/browser/server_groups/servers/databases/schemas/static/js/`

## Error Handling

**Patterns:**
- Promise rejection: Use `reject(new Error(message))` with descriptive error messages
- Try/catch: Not prominently used; Promise-based error handling preferred
- Error formatting: Use imported `gettext()` for user-facing error messages
- Example from `socket_instance.js`:

```javascript
socketObj.on('connect_error', (err) => {
  reject(err instanceof Error ? err : Error(gettext('Something went wrong')));
});
```

**Error propagation:** Via Promise rejection chains; caller responsible for handling via `.catch()` or `await try/catch`

## Logging

**Framework:** Native `console` object (not a dedicated logging library)

**Patterns:**
- `console.log()`: Not allowed in production code
- `console.warn()`: Allowed for warnings; use via imports
- `console.error()`: Allowed for errors; use via imports
- `console.trace()`: For debugging stack traces
- Test setup: Jest spies on console.error to prevent console pollution

**Example from test setup:**
```javascript
// /web/regression/javascript/setup-jest.js
global.beforeEach(() => {
  console.error.mockClear();
});

global.afterEach(() => {
  expect(console.error).not.toHaveBeenCalled();
});
```

## Comments

**When to Comment:**
- Above function declarations that perform non-obvious operations
- For algorithmic complexity or business logic reasoning
- NOT for obvious code (e.g., "increment counter")
- Comments in test files explain test purpose or mocking approach

**JSDoc/TSDoc:**
- Not systematically used in codebase
- Some functions have single-line block comments describing purpose
- Example: `/* Validate value for min max range */`

## Function Design

**Size:**
- Functions typically 10-50 lines
- Validation functions are compact (5-15 lines)
- Component rendering functions can be longer (50-100+ lines)

**Parameters:**
- Prefer named parameters when 3+ params needed
- React props: Passed as single object destructured in function signature
- Example:

```javascript
export function minMaxValidator(label, value, minValue, maxValue) {
  // validates range with 4 named params
}

function getColumn(data, singleLineStatistics, prettifyFields=[]) {
  // Optional params with defaults
}
```

**Return Values:**
- Validators return `null` for success, error string for failure
- Data transformers return new objects/arrays (immutability pattern)
- Async functions return Promises
- Void functions explicit in JSDoc when applicable

## Module Design

**Exports:**
- Named exports preferred for utility functions (e.g., `export function minMaxValidator()`)
- Default exports for React components
- Multiple exports allowed from single file if related functionality

**Example from `validators.js`:**
```javascript
export function minMaxValidator(label, value, minValue, maxValue) { }
export function numberValidator(label, value) { }
export function integerValidator(label, value) { }
export function emptyValidator(label, value) { }
export function isEmptyString(value) { }
export function checkUniqueCol(rows, uniqueCols) { }
```

**Barrel Files:**
- Index files with `export * from` statements used in SchemaView modules
- Example: `/web/pgadmin/static/js/SchemaView/utils/index.js` re-exports utilities
- Location: `/web/pgadmin/static/js/SchemaView/*/index.js` directories

## Code Patterns

**Null/undefined handling:**
- Lodash used extensively: `_.isUndefined()`, `_.isNull()`, `_.isEqual()`
- Pattern: Check undefined/null/empty string in one expression
- Example: `if((_.isUndefined(value) || _.isNull(value) || String(value) === ''))`

**Data immutability:**
- Object spread operator used: `{ ...row, icon: '' }`
- Lodash utilities for object manipulation: `_.pick()`, `_.isEqual()`

**Async operations:**
- Promises and async/await
- No callback-based async (except legacy code)

---

*Convention analysis: 2026-02-10*
