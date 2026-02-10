# Testing Patterns

**Analysis Date:** 2026-02-10

## Test Framework

**Runner:**
- Jest v30.2.0
- Config: `/web/jest.config.js`
- Environment: jsdom (browser-like environment for testing React components)

**Assertion Library:**
- Jest's built-in `expect()` API
- `@testing-library/jest-dom` for DOM matchers (e.g., `.toHaveTextContent()`)

**Run Commands:**
```bash
yarn run test:js-once              # Run all tests once
yarn run test:js                   # Watch mode for tests
yarn run test:js-file              # Run specific test file by pattern
yarn run test:js-coverage          # Generate coverage report
```

**Additional test scripts:**
```bash
yarn run test:feature              # Feature tests via Python
yarn run test                       # Full test suite (JS + Python + regression)
yarn run pep8                       # Python code style check
```

## Test File Organization

**Location:**
- Colocated near source: Tests are separate in `/web/regression/javascript/` directory structure
- Not in same directories as source code

**Naming:**
- Pattern: `[ComponentName].spec.js` or `[ComponentName].test.js`
- All JavaScript tests use `.spec.js` extension

**Structure:**
```
/web/regression/javascript/
├── SchemaView/
│   ├── SchemaDialogView.spec.js
│   ├── SchemaPropertiesView.spec.js
│   └── TestSchema.ui.js
├── components/
│   ├── Menu.spec.js
│   ├── TabPanel.spec.js
│   └── Loader.spec.js
├── processes/
│   ├── BgProcessNotify.spec.js
│   └── BgProcessManager.spec.js
└── SecurityPages/
    ├── LoginPage.spec.js
    └── MfaValidatePage.spec.js
```

**Total test files:** 109+ spec files across the regression/javascript directory

## Test Structure

**Suite Organization:**

```javascript
// /web/regression/javascript/SchemaView/SchemaDialogView.spec.js

describe('SchemaView', () => {
  const SchemaViewWithBrowser = withBrowser(SchemaView);
  const user = userEvent.setup();
  let confirmSpy;

  beforeAll(() => {
    jest.spyOn(pgAdmin.Browser.notifier, 'alert').mockImplementation(() => {});
    confirmSpy = jest.spyOn(pgAdmin.Browser.notifier, 'confirm');
  });

  describe('SchemaDialogView', () => {
    describe('form fields', () => {
      beforeEach(async () => {
        await ctrlMount({
          getInitData: () => Promise.resolve({}),
        });
      });

      it('init', () => {
        expect(ctrl.container.querySelectorAll('[data-testid="form-input"]').length).toBe(5);
      });
    });
  });
});
```

**Patterns:**
- Outer `describe()` wraps entire test suite
- Nested `describe()` blocks for logical grouping (e.g., 'form fields', 'DataGridView', 'SQL tab')
- `beforeAll()` for global setup (spying on notifier)
- `beforeEach()` for test-specific setup (mounting component)
- `it()` blocks for individual assertions

## Mocking

**Framework:** Jest built-in mocking via `jest.fn()`, `jest.spyOn()`, and manual mock files

**Mock file locations:**
- `/web/regression/javascript/__mocks__/` - Jest auto-mocks for node_modules substitution
- `/web/regression/javascript/fake_*.js` - Custom fake/mock implementations
- Examples:
  - `fake_pgadmin.js` - Mock pgAdmin global object
  - `fake_gettext.js` - Mock translation function
  - `fake_theme.js` - Mock theme provider
  - `fake_endpoints.js` - Mock API endpoints
  - `__mocks__/@mui/material.jsx` - Mock MUI components
  - `__mocks__/zustand.js` - Mock Zustand store

**Patterns:**

```javascript
// Spying on existing methods
jest.spyOn(pgAdmin.Browser.notifier, 'alert').mockImplementation(() => {});
confirmSpy = jest.spyOn(pgAdmin.Browser.notifier, 'confirm');

// Creating mock functions
let onSave = jest.fn(() => Promise.resolve());
let onClose = jest.fn();
let getSQLValue = jest.fn(() => Promise.resolve('select 1;'));

// Checking mock calls
expect(onSave.mock.calls[0][0]).toBe(true);
expect(confirmSpy.mock.calls[0][0]).toBe('Custom delete title');

// Clearing mocks between tests
onSave.mockClear();
confirmSpy.mockClear();
```

**What to Mock:**
- Browser APIs: window.matchMedia, ResizeObserver, IntersectionObserver
- Global objects: pgAdmin, localStorage, navigation
- External services: API calls, socket connections
- UI notifications: pgAdmin.Browser.notifier methods

**What NOT to Mock:**
- React components from component libraries (use manual mocks in `__mocks__/`)
- Database connections (use test data fixtures instead)
- File system (use memory-based mocks)

## Fixtures and Factories

**Test Data:**

Test schema definitions used across SchemaView tests:

```javascript
// /web/regression/javascript/SchemaView/TestSchema.ui.js
function getSchema() {
  return new TestSchema();
}
```

Fixtures for complex components:

```javascript
// Helper functions in test file
const simulateValidData = async () => {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 500));
  });
  await user.type(ctrl.container.querySelector('[name="field1"]'), 'val1');
  await user.type(ctrl.container.querySelector('[name="field2"]'), '2');
  // ... additional setup
};
```

**Location:**
- Inline in test files (helpers defined within describe blocks)
- Shared test utilities: `/web/regression/javascript/genericFunctions.jsx`
  - `withBrowser()` - HOC that wraps components with Theme and PgAdminProvider
  - `getEditView()` - Factory for edit mode forms
  - `getCreateView()` - Factory for create mode forms
  - `getPropertiesView()` - Factory for properties views

**Example factory:**
```javascript
export function withBrowser(WrappedComp) {
  return (props) => {
    return <Theme>
      <PgAdminProvider value={fakePgAdmin}>
        <WrappedComp {...props}/>
      </PgAdminProvider>
    </Theme>;
  };
}
```

## Coverage

**Requirements:** No coverage threshold enforced (coverage rules not found in jest.config.js)

**View Coverage:**
```bash
yarn run test:js-coverage
```

Generates coverage reports visible in terminal and typically in `coverage/` directory (if generated)

## Test Types

**Unit Tests:**
- Scope: Individual functions and components
- Approach: Test single responsibility in isolation
- Example: `validators.spec.js` tests validator functions with various inputs
- Setup: Mock external dependencies (pgAdmin object, API calls)

**Integration Tests:**
- Scope: Component interactions, form submissions, state changes
- Approach: Mount full component with mocked dependencies, simulate user interactions
- Example: `SchemaDialogView.spec.js` tests form field interactions, data entry, and save operations
- Setup: Use `withBrowser()` HOC to provide full context

**E2E Tests:**
- Framework: Python-based regression tests via pytest
- Location: `/web/pgadmin/*/tests/` directories
- Command: `python regression/runtests.py`
- Not implemented as browser automation; backend API tests instead

## Common Patterns

**Async Testing:**

Using `act()` to wrap async operations:

```javascript
// /web/regression/javascript/SchemaView/SchemaDialogView.spec.js
await act(async () => {
  ctrl = await render(
    <SchemaViewWithBrowser
      formType='dialog'
      schema={getSchema()}
      // ... props
    />
  );
});
```

Waiting for component updates and focus:
```javascript
await act(async () => {
  await new Promise(resolve => setTimeout(resolve, 500));
});
```

User interaction with `userEvent`:
```javascript
const user = userEvent.setup();
await user.type(ctrl.container.querySelector('[name="field1"]'), 'val1');
await user.click(ctrl.container.querySelector('button[data-test="add-row"]'));
```

**Error Testing:**

Testing error states and notifications:
```javascript
it('change text', async () => {
  await user.type(ctrl.container.querySelector('[name="field2"]'), '2');
  // Error should come for field1 as it is empty
  expect(ctrl.container.querySelector('[data-test="notifier-message"]'))
    .toHaveTextContent('\'Field1\' cannot be empty.');
  expect(ctrl.container.querySelector('[data-test="Save"]').hasAttribute('disabled'))
    .toBe(true);
});
```

**Mocking Confirmations:**

For modal/confirmation dialogs:
```javascript
confirmSpy.mockClear();
await user.click(ctrl.container.querySelector('[data-test="delete-row"]'));
await act(async () => {
  await new Promise(resolve => setTimeout(resolve));
  confirmSpy.mock.calls[0][2](); // Call OK callback
});
expect(confirmSpy.mock.calls[0][0]).toBe('Custom delete title');
```

## Setup and Configuration

**Jest Setup File:** `/web/regression/javascript/setup-jest.js`

```javascript
import '@testing-library/jest-dom';

// Global mocks for browser APIs
global.matchMedia = (query) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: jest.fn(),
  removeListener: jest.fn(),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  dispatchEvent: jest.fn(),
});

// Observer mocks
global.IntersectionObserver = class GeneralObserver {
  observe() { return null; }
  unobserve() { return null; }
  disconnect() { return null; }
};
global.ResizeObserver = GeneralObserver;

// Module resolution
global._ = lodash; // Lodash available globally

// Timeout configuration
jest.setTimeout(18000);

// Console error validation
global.beforeEach(() => {
  console.error.mockClear();
});
global.afterEach(() => {
  expect(console.error).not.toHaveBeenCalled();
});
```

**Module Mapping:**
- Jest moduleNameMapper in `jest.config.js` handles path aliases
- Maps webpack aliases to filesystem paths for test resolution
- Example: `'^sources/(.*)$'` → `'<rootDir>/pgadmin/static/js/$1'`

## Test Execution Flow

1. Jest loads `jest.config.js` configuration
2. Setup file `/web/regression/javascript/setup-jest.js` runs once globally
3. Test files matched by pattern `<rootDir>/regression/javascript/**/*{spec,test}.{js,jsx,ts,tsx}`
4. Each test file:
   - Module imports resolved via moduleNameMapper
   - beforeAll hooks run once
   - Each it() block:
     - beforeEach hooks run
     - Assertions execute
     - Spies/mocks clear (if called manually)
   - afterAll hooks run (if defined)

## Best Practices in Codebase

1. **Use data-testid for element selection** rather than class names or element types (more resilient)
2. **Clear mocks between tests** to prevent test pollution: `jest.fn().mockClear()`
3. **Wrap async renders in act()** to satisfy React's warnings about state updates
4. **Wait for async operations** with `act()` and `setTimeout()` before assertions
5. **Use userEvent over fireEvent** for more realistic user interactions
6. **Keep test descriptions simple** but specific about what's being tested
7. **Group related tests** in nested describe blocks by feature/component

---

*Testing analysis: 2026-02-10*
