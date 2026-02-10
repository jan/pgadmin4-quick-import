# Architecture

**Analysis Date:** 2026-02-10

## Pattern Overview

**Overall:** Modular Web Application with Plugin System

pgAdmin 4 follows a **modular, layered architecture** with a plugin-based system for extensibility. The application is structured as Flask Blueprint modules that can register themselves dynamically at startup. It supports both server-mode (web deployment) and desktop-mode (Electron runtime) operations.

**Key Characteristics:**
- **Plugin/Module Architecture:** Features are implemented as self-contained modules that register with the framework
- **Hierarchical Node System:** Browser tree represents PostgreSQL objects as hierarchical nodes with collection nodes
- **Dual Frontend:** React-based frontend with multiple UI components and modal workflows
- **Multi-Authentication System:** Pluggable authentication sources (Internal, LDAP, OAuth2, Kerberos, Webserver)
- **Dynamic Feature Discovery:** Modules self-register their capabilities, endpoints, and UI preferences at startup

## Layers

**Presentation Layer (Frontend):**
- Purpose: React-based user interface with real-time interactions
- Location: `web/pgadmin/static/js/`, `web/pgadmin/templates/`
- Contains: React components (.jsx), Bootstrap modals, utilities, custom hooks
- Depends on: Flask API endpoints via axios/socket.io
- Used by: End users through browser

**API/Route Layer:**
- Purpose: Flask Blueprint-based HTTP and WebSocket endpoints
- Location: `web/pgadmin/` (each module's `__init__.py`)
- Contains: Route handlers decorated with @bp.route, view functions returning JSON/HTML
- Depends on: Business logic layer, model layer, driver connections
- Used by: Frontend React components via HTTP/WebSocket

**Business Logic Layer:**
- Purpose: Core application workflows (authentication, database operations, tool execution)
- Location: `web/pgadmin/authenticate/`, `web/pgadmin/tools/`, `web/pgadmin/browser/`
- Contains: Feature implementations (import/export, schema diff, SQL editor, backup/restore)
- Depends on: Driver layer, model layer, utilities
- Used by: API layer, other business logic modules

**Data Access Layer (Model/ORM):**
- Purpose: Configuration database schema and relationships
- Location: `web/pgadmin/model/__init__.py`
- Contains: SQLAlchemy models (User, Role, Server, Database, etc.)
- Depends on: SQLAlchemy, database driver
- Used by: Entire application for user/server management

**Driver/Connection Layer:**
- Purpose: PostgreSQL connection management and query execution
- Location: `web/pgadmin/utils/driver/`
- Contains: Driver implementations, connection pooling, query execution
- Depends on: psycopg3 (PostgreSQL Python driver)
- Used by: Browser nodes, tools, SQL editor

**Utilities/Infrastructure:**
- Purpose: Cross-cutting concerns and helper functionality
- Location: `web/pgadmin/utils/`, `web/pgadmin/preferences/`
- Contains: CSRF protection, session management, preferences, path resolution, crypto
- Depends on: Flask, configuration
- Used by: All layers

## Data Flow

**User Login to Browser Access:**

1. User submits login credentials → `web/pgadmin/browser/__init__.py` (login handler)
2. Authenticate module resolves auth source (`web/pgadmin/authenticate/registry.py`) → Internal/LDAP/OAuth2/etc.
3. Credentials verified against model (User in `web/pgadmin/model/__init__.py`)
4. Session created, user logged in via Flask-Security
5. Frontend loads index → `browser.index` route returns base HTML
6. Frontend requests `/browser/nodes` → `get_nodes()` function in browser module
7. Browser tree renders server groups, servers, databases (via node collection modules)

**Execute Query (SQL Editor):**

1. Frontend sends SQL to `/tools/sqleditor/query_tool/` endpoint
2. Route handler in `web/pgadmin/tools/sqleditor/__init__.py` receives request
3. Gets driver connection from driver pool (`web/pgadmin/utils/driver/`)
4. Executes query against PostgreSQL
5. Formats results (rows, columns, execution time)
6. Returns JSON response to frontend
7. Frontend displays in grid/chart component

**Backup Operation:**

1. User selects database/table, chooses Backup tool
2. Frontend posts to `/tools/backup/backup/` with parameters
3. `web/pgadmin/tools/backup/__init__.py` validates and enqueues background job
4. Background process executor (`web/pgadmin/utils/driver/`) runs pg_dump with parameters
5. Progress tracked via `/misc/bgprocess/` endpoints
6. Results stored in file manager (`web/pgadmin/misc/file_manager/`)
7. Frontend polls for completion and offers download

**State Management:**

- **Server State:** PostgreSQL server connections stored in `config.CONFIG_DATABASE` (SQLite or PostgreSQL)
- **User State:** Session-based via Flask-Security, stored in `CONFIG_DATABASE`
- **Temporary State:** In-memory caches for connection pools, preferences stored in ORM
- **Frontend State:** React state in Zustand store (from package.json dependencies)

## Key Abstractions

**PgAdminModule:**
- Purpose: Base class for all feature modules; standardizes registration, routing, preferences
- Examples: `web/pgadmin/browser/__init__.py` (BrowserModule), `web/pgadmin/tools/sqleditor/__init__.py` (SQLEditorModule)
- Pattern: Extends Flask Blueprint; implements register(), get_exposed_url_endpoints(), get_own_messages()

**BrowserPluginModule:**
- Purpose: Abstract base for browser tree node implementations (tables, functions, etc.)
- Examples: `web/pgadmin/browser/server_groups/servers/databases/__init__.py` (DatabaseModule)
- Pattern: Extends PgAdminModule; implements node_type, node_path, get_nodes(); generates browser_node dictionaries

**CollectionNodeModule:**
- Purpose: Represents collections of objects in browser tree (e.g., "Databases", "Tables")
- Examples: Used by DatabaseModule, SchemaModule
- Pattern: Specialized BrowserPluginModule that generates collection nodes

**Node Objects:**
- Purpose: Represents browser tree items with metadata
- Structure: `{id, label, icon, inode, _type, _id, _pid, _module, ...}`
- Used throughout browser rendering to build hierarchical tree structure

**Driver (pgadmin.utils.driver):**
- Purpose: Abstracts PostgreSQL driver operations (connections, queries, info retrieval)
- Examples: Execute queries, get schema metadata, retrieve function definitions
- Pattern: Pluggable driver system supporting different PostgreSQL driver versions

## Entry Points

**Web Server:**
- Location: `web/pgAdmin4.py`
- Triggers: `python3 pgAdmin4.py` or WSGI app initialization
- Responsibilities: Initialize app, load configuration, set up database, start Flask development server or socketio server

**Application Factory:**
- Location: `web/pgadmin/__init__.py` (create_app() function)
- Triggers: Called from pgAdmin4.py during startup
- Responsibilities: Flask app initialization, Blueprint registration, module discovery, socket.io setup

**Module Registration:**
- Location: `web/pgadmin/__init__.py` (find_submodules() method)
- Triggers: Called during app initialization after create_app()
- Responsibilities: Dynamically discover and register all PgAdminModule instances in pgadmin package

**Frontend Entry:**
- Location: `web/pgadmin/browser/__init__.py` (index route, browser.index)
- Triggers: GET /browser/
- Responsibilities: Return main HTML template with React root div, load preferences

**API Entry Points:**
- Location: Scattered across module __init__.py files
- Examples: `/browser/nodes` (get_nodes), `/tools/sqleditor/query_tool/` (execute query)
- Pattern: Routes decorated with @bp.route(); each module defines its own endpoints

## Error Handling

**Strategy:** Layered error handling with graceful degradation

**Patterns:**

- **Route Level:** Flask view functions wrap logic in try/except, return `make_json_response()` with status codes
  - Example in `web/pgadmin/browser/__init__.py`: exceptions converted to JSON with 500/400/401 status
  - Logging via `app.logger.error()`

- **Business Logic Level:** Custom exceptions in `web/pgadmin/utils/exception.py` (CryptKeyMissing, etc.)
  - Specific exception types caught and handled appropriately
  - Pass-through to route handler for conversion

- **Database Level:** SQLAlchemy exceptions caught, logged, converted to user messages
  - Connection errors converted to user-friendly messages

- **Frontend Level:** Axios interceptors catch HTTP errors, toast notifications display to user
  - Timeout handling for long-running operations

- **Background Process:** Failed jobs marked in database, results available via `/misc/bgprocess/` polling

## Cross-Cutting Concerns

**Logging:**
- Framework: Python logging module configured in `web/config.py`
- Approach: File-based and console logging with rotation; DEBUG level in development, INFO in production
- Usage: `app.logger.error()`, `app.logger.debug()` throughout codebase

**Validation:**
- Framework: WTForms, custom validators in modules
- Approach: Request data validated in route handlers before processing
- Security: CSRF protection via `pgCSRFProtect` from `web/pgadmin/utils/csrf.py`

**Authentication:**
- Framework: Flask-Security for user/role management
- Approach: Multiple auth sources registered via `AuthSourceRegistry` in `web/pgadmin/authenticate/registry.py`
- Decorator: `@login_required` from Flask-Security on protected endpoints
- Session: User session stored in config database; checked on each request

**Authorization:**
- Framework: Role-based (Admin role implicit; custom permissions per module)
- Approach: Administrator role gets all permissions; other roles checked against module permissions
- Implementation: `web/pgadmin/model/__init__.py` (CustomUserMixin.has_permission())

**Security Headers:**
- Implementation: `web/pgadmin/utils/security_headers.py` adds X-Content-Type-Options, X-Frame-Options, etc.
- Applied via Flask middleware in app initialization

---

*Architecture analysis: 2026-02-10*
