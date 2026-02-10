# Codebase Structure

**Analysis Date:** 2026-02-10

## Directory Layout

```
pgadmin4-quick-import/
├── .planning/                  # GSD planning documents
├── .github/                    # GitHub configuration, workflows, templates
├── docs/                       # Documentation (Sphinx RST files)
├── pkg/                        # Packaging configurations for all platforms
│   ├── debian/                 # Debian package build files
│   ├── docker/                 # Docker build configuration
│   ├── helm/                   # Kubernetes Helm charts
│   ├── linux/                  # Linux packaging
│   ├── mac/                    # macOS AppBundle generation
│   ├── pip/                    # Python wheel packaging
│   ├── redhat/                 # RedHat/CentOS RPM packaging
│   └── win32/                  # Windows MSI installer
├── runtime/                    # Electron-based desktop runtime
│   ├── src/                    # Electron main process & UI scripts
│   └── assets/                 # Application icons, assets
├── tools/                      # Development and build tools
├── web/                        # Flask web application (core)
│   ├── config.py               # Application configuration
│   ├── pgAdmin4.py             # WSGI entry point / dev server launcher
│   ├── pgAdmin4.wsgi           # WSGI middleware wrapper
│   ├── setup.py                # Database initialization and migration
│   ├── package.json            # Frontend dependencies (React, webpack)
│   ├── webpack.config.js       # Frontend bundling configuration
│   ├── jest.config.js          # Frontend testing configuration
│   ├── migrations/             # Alembic database schema migrations
│   ├── pgacloud/               # Cloud provider integration (Azure, GCP, RDS, BigAnimal)
│   ├── pgadmin/                # Main application package
│   ├── regression/             # Integration and regression test suite
│   └── requirements.txt        # Python dependencies
├── Makefile                    # Build automation (install-node, bundle, docs)
├── Dockerfile                  # Docker image build
├── README.md                   # Project overview
└── LICENSE                     # PostgreSQL License

```

## Directory Purposes

**`web/pgadmin/`** - Core application modules:

- **`authenticate/`** - Multi-source authentication framework
  - `__init__.py` - Auth module registration
  - `internal.py` - Built-in user/password authentication
  - `ldap.py` - LDAP directory integration
  - `oauth2.py` - OAuth2 provider support
  - `kerberos.py` - Kerberos/GSSAPI authentication
  - `webserver.py` - Web server (nginx) authentication
  - `mfa/` - Multi-factor authentication (TOTP)
  - `registry.py` - Authentication source discovery system

- **`browser/`** - Main browser tree and UI module
  - `__init__.py` - Browser module, routes for index, nodes, authentication
  - `server_groups/` - Server groups node hierarchy
    - `servers/` - Servers node, contains:
      - `databases/` - Databases collection
        - `schemas/` - Schemas in database
          - `tables/`, `functions/`, `views/`, etc. - Database objects
      - Connection management and server properties
  - `utils.py` - Browser utilities (node generation, underscore escaping)
  - `collection.py` - Collection node abstractions
  - `register_*_preferences.py` - Browser and editor preference definitions
  - `static/js/` - Browser tree React components
  - `templates/` - Browser HTML templates

- **`tools/`** - Feature tooling modules (each a PgAdminModule):
  - `sqleditor/` - SQL query editor with execution, formatting, explain plans
  - `backup/` - pg_dump backup interface
  - `restore/` - pg_restore restore interface
  - `import_export/` - CSV import/export for tables
  - `import_export_servers/` - Server configuration import/export
  - `schema_diff/` - Schema comparison and difference viewing
  - `erd/` - Entity Relationship Diagram generator
  - `debugger/` - PL/pgSQL function debugger
  - `psql/` - Terminal-like psql interface
  - `maintenance/` - ANALYZE, VACUUM, REINDEX operations
  - `grant_wizard/` - Permission management wizard
  - `search_objects/` - Full-text object search
  - `user_management/` - User/role/permission management

- **`model/`** - SQLAlchemy ORM models
  - `__init__.py` - All database models (User, Role, Server, Database, Version, etc.)

- **`utils/`** - Infrastructure and utilities:
  - `__init__.py` - PgAdminModule base class, driver manager
  - `driver/` - PostgreSQL driver abstraction (connections, queries, metadata retrieval)
  - `session.py` - Session management, unauthorized handler
  - `preferences.py` - User preference system (per-user feature configuration)
  - `ajax.py` - JSON response helpers (make_json_response, internal_server_error)
  - `csrf.py` - CSRF token protection
  - `security_headers.py` - HTTP security headers
  - `master_password.py` - Encryption key management
  - `crypto.py` - Encryption/decryption utilities
  - `csv_lib.py` - CSV parsing and export
  - `routes.py` - Route registration helpers
  - `dynamic_registry.py` - Plugin registry metaclass system
  - `heartbeat.py` - Connection heartbeat monitoring
  - `constants.py` - Application-wide constants (auth types, node types)
  - `sqlautocomplete/` - SQL autocomplete for editor
  - `javascript/` - Utility JavaScript modules

- **`dashboard/`** - Server dashboard view
  - Status, activity, connections information

- **`preferences/`** - User preferences module
  - Preference saving/loading interface

- **`settings/`** - Server settings module
  - Global configuration management

- **`authenticate/`** - See above

- **`about/`** - About page with version info

- **`help/`** - Help/documentation links

- **`misc/`** - Miscellaneous utilities:
  - `bgprocess/` - Background process management (backup, restore, import jobs)
  - `file_manager/` - File upload/download handling
  - `cloud/` - Cloud provider connections (Azure, GCP, RDS, BigAnimal)
  - `properties/` - Object property viewers
  - `statistics/` - Database statistics display
  - `themes/` - UI theme selection
  - `workspaces/` - Workspace layout saving/loading

- **`static/`** - Frontend JavaScript and CSS:
  - `js/` - React components and utilities (.jsx, .js)
    - `tree/` - Browser tree components
    - `misc/` - Utility scripts
    - `SchemaView/` - Database object property viewer
    - `Explain/` - Query plan visualization
    - `UtilityView.jsx` - Utility panel component
    - `BrowserComponent.jsx` - Main browser tree component
    - `AppMenuBar.jsx` - Top menu bar
    - `ToolView.jsx`, `ToolErrorView.jsx` - Tool panel components
    - `custom_hooks.js` - Reusable React hooks
    - `api_instance.js` - Axios configuration
    - `socket_instance.js` - Socket.io client
    - `utils.js` - Helper functions
    - `validators.js` - Form validation
    - `clipboard.js` - Copy-to-clipboard utilities
    - `keyboard_shortcuts.js` - Keyboard handling
  - `css/` - Stylesheets

- **`templates/`** - Jinja2 HTML templates:
  - `base.html` - Root template with React div
  - `browser/` - Browser-specific templates

- **`redirects/`** - Request redirection module

- **`setup/`** - Database initialization utilities

- **`translations/`** - Internationalization (i18n) files

## Key File Locations

**Entry Points:**
- `web/pgAdmin4.py` - Main server entry point; initializes app and runs development server or socketio
- `web/pgAdmin4.wsgi` - WSGI wrapper for production servers (Gunicorn, uWSGI)
- `web/pgadmin/__init__.py` - create_app() factory function; module discovery

**Configuration:**
- `web/config.py` - Default configuration (database, security, logging, auth sources)
- `web/config_local.py` - User overrides (not committed; created manually)
- `web/setup.py` - Database schema initialization and upgrade logic
- `web/version.py` - Application version

**Core Logic:**
- `web/pgadmin/model/__init__.py` - All ORM models; SCHEMA_VERSION; database schema
- `web/pgadmin/authenticate/__init__.py`, `/registry.py` - Auth system
- `web/pgadmin/browser/__init__.py` - Browser routes and module
- `web/pgadmin/browser/server_groups/servers/databases/__init__.py` - Database node implementation
- `web/pgadmin/tools/sqleditor/__init__.py` - SQL editor routes

**Testing:**
- `web/regression/` - Python integration tests (pytest/Selenium)
  - `feature_tests/` - Feature-based test organization
  - `python_test_utils/` - Test fixtures and utilities
- `web/pgadmin/*/tests/` - Unit tests for each module

**Frontend:**
- `web/webpack.config.js` - Webpack bundler configuration
- `web/package.json` - npm/yarn dependencies
- `web/pgadmin/static/js/` - React component source

**Database:**
- `web/migrations/versions/` - Alembic migration files

## Naming Conventions

**Files:**
- Python: `snake_case.py` (e.g., `utils.py`, `registry.py`, `master_password.py`)
- JavaScript/React: `camelCase.js` or `PascalCase.jsx` (e.g., `custom_hooks.js`, `BrowserComponent.jsx`)
- Templates: `snake_case.html` (e.g., `base.html`)

**Directories:**
- Module packages: lowercase (e.g., `authenticate`, `browser`, `tools`)
- Feature tools: lowercase (e.g., `sqleditor`, `schema_diff`)
- Sub-features: lowercase (e.g., `server_groups`, `schemas`, `tables`)

**Python Classes:**
- Module classes: PascalCase + "Module" suffix (e.g., `BrowserModule`, `SQLEditorModule`)
- Node classes: PascalCase + "Node" (e.g., `DatabaseNode`) - used as variable names
- Model classes: PascalCase (e.g., `User`, `Server`, `Role`)

**Python Functions:**
- Route handlers: `index()`, `get_nodes()`, `create()`, `update()`, `delete()` - RESTful naming
- Utility functions: `snake_case()` (e.g., `parse_priv_from_db()`, `get_driver()`)

**Constants:**
- UPPER_CASE (e.g., `MODULE_NAME = 'browser'`, `SCHEMA_VERSION = 49`)

## Where to Add New Code

**New Feature (Complete Tool):**
- Primary code: `web/pgadmin/tools/[feature_name]/`
  - Create `__init__.py` with module class extending `PgAdminModule`
  - Add routes using Flask decorators (@bp.route)
  - Add templates in `templates/` subdirectory
- Frontend: `web/pgadmin/static/js/tools/[feature_name]/` (create directory) or inline in static/js
- Tests: `web/pgadmin/tools/[feature_name]/tests/`
- Configuration: Add preferences in module's `register_preferences()` method

**New Browser Node Type (Database Object):**
- Implementation: `web/pgadmin/browser/server_groups/servers/databases/[object_type]/`
  - Create `__init__.py` with class extending `BrowserPluginModule`
  - Implement node_type, node_path properties
  - Implement get_nodes() to generate node objects
  - Add CRUD route handlers
- Model: Update `web/pgadmin/model/__init__.py` if new configuration data needed
- Frontend: Add React component for properties panel if needed

**New API Endpoint:**
- Add route to relevant module's `__init__.py` or create new module
- Use `@bp.route()` decorator with HTTP method
- Return JSON via `make_json_response()` helper
- Use `@login_required` decorator for authentication
- Add request validation before processing

**Shared Utilities:**
- General helpers: `web/pgadmin/utils/` (new file or add to existing)
- Database-related utilities: `web/pgadmin/browser/utils.py` or new file in browser/
- Driver-related: `web/pgadmin/utils/driver/`

**Frontend Components:**
- Page-level: `web/pgadmin/static/js/[feature].jsx`
- Reusable components: Create separate .jsx files in appropriate subdirectory
- Hooks: Add to `web/pgadmin/static/js/custom_hooks.js`

**Tests:**
- Unit tests: `web/pgadmin/[module]/tests/test_[feature].py`
- Frontend tests: `web/pgadmin/static/js/` (Jest configured in jest.config.js)
- Integration: `web/regression/feature_tests/`

## Special Directories

**`web/pgadmin/static/`:**
- Purpose: Frontend assets bundled by webpack into `pgadmin/static/js/generated/`
- Generated: Yes (webpack output)
- Committed: Source files (.jsx, .js) committed; bundles not committed

**`web/migrations/`:**
- Purpose: Alembic database schema migration files
- Generated: Yes (created by `flask db revision` command)
- Committed: Yes - migrations are versioned with code

**`web/pgadmin/translations/`:**
- Purpose: Babel i18n translation files (.po, .mo)
- Generated: Yes (compiled from .po source)
- Committed: .po source files committed; .mo compiled versions not committed

**`web/regression/`:**
- Purpose: Test suite with feature tests and utilities
- Generated: No
- Committed: Yes

**`build/`, `dist/`, `.dist-info/`** (in project root):
- Purpose: Build artifacts
- Generated: Yes (during make pip, make src)
- Committed: No

---

*Structure analysis: 2026-02-10*
