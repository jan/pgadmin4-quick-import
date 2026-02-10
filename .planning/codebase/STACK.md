# Technology Stack

**Analysis Date:** 2026-02-10

## Languages

**Primary:**
- Python 3.9+ - Backend web application, Flask framework
- JavaScript/TypeScript 5.9.2 - Frontend UI, React 19.2.3
- HTML/CSS - Web templates and styling

**Secondary:**
- Bash - Build scripts and shell automation

## Runtime

**Environment:**
- Python 3.9 or later (3.14.0 available)
- Node.js (in Docker: Alpine Linux latest)
- Electron 40.1.0 - Desktop runtime application

**Package Managers:**
- Python: pip
- Node/Frontend: Yarn 4.9.2 (exact version management)
- Lockfile: Both present (requirements.txt for Python, yarn.lock for Node)

## Frameworks

**Core Backend:**
- Flask 3.1.* - Python web framework at `web/pgAdmin4.py`
- Flask-SQLAlchemy 3.1.* - ORM and database abstraction at `web/pgadmin/model/__init__.py`
- Flask-Security-Too 5.4.*/5.7.* (Python version dependent) - User authentication and authorization
- Flask-SocketIO 5.6.* - Real-time bidirectional communication, configured in `web/pgadmin/__init__.py`

**Frontend Framework:**
- React 19.2.3 - Component-based UI library
- Material-UI 7.3.7 - UI component library (`@mui/material`)
- Webpack 5.103.0 - Module bundler

**Authentication & Security:**
- Flask-Security - User roles, permissions, CSRF protection at `web/pgadmin/authenticate/`
- Flask-Login 0.* - Session management
- Flask-Paranoid 0.* - Additional security measures
- Flask-WTF 1.2.* - CSRF protection integration
- Authlib 1.6.6 - OAuth2 client library at `web/pgadmin/authenticate/oauth2.py`

**Internationalization:**
- Flask-Babel 4.0.* - Translation framework at `web/pgadmin/__init__.py`

**Data Validation & Serialization:**
- WTForms 3.1.*/3.2.* (Python version dependent) - Form validation
- ajv 8.8.2 - JSON schema validation (frontend)

**Database Drivers:**
- psycopg 3.2.13/3.3.2 (Python version dependent) - PostgreSQL database connection driver
- SQLAlchemy 2.* - SQL toolkit and ORM

## Key Dependencies

**Critical Backend:**
- psycopg[c] 3.2.13/3.3.2 - PostgreSQL connectivity (primary database connection)
- SQLAlchemy 2.* - Data persistence and ORM queries
- Flask-Security-Too 5.4.*/5.7.* - Authentication core
- Flask-SQLAlchemy 3.1.* - Database ORM integration

**Infrastructure:**
- Flask-Mail 0.* - Email sending for password resets
- Flask-Migrate 4.* - Database schema migrations (Alembic-based)
- Flask-Compress 1.* - Response compression
- Werkzeug 3.1.* - WSGI application server
- python-dateutil 2.* - Date/time utilities
- pytz 2025.* - Timezone handling

**Authentication Methods:**
- ldap3 2.* - LDAP directory integration at `web/pgadmin/authenticate/ldap.py`
- gssapi 1.11.* - Kerberos/GSSAPI authentication support
- pyotp 2.* - One-time password (MFA) support
- qrcode[pil] 8.* - QR code generation for MFA setup

**Cloud Provider Integration:**
- boto3 1.42.* - AWS SDK (RDS integration)
- azure-identity 1.25.1 - Azure authentication
- azure-mgmt-rdbms 10.1.1 - Azure Database for PostgreSQL management
- azure-mgmt-resource 24.0.0 - Azure resource management
- azure-mgmt-subscription 3.1.1 - Azure subscription management
- google-api-python-client 2.* - Google Cloud integration
- google-auth-oauthlib 1.2.4 - Google OAuth2 support

**Security & Encryption:**
- cryptography 46.0.* - Cryptographic operations
- bcrypt 5.0.* - Password hashing
- passlib 1.* - Password utilities
- keyring 25.* - OS keyring integration for credentials

**SSH & Remote Access:**
- paramiko 3.5.1 - SSH protocol implementation
- sshtunnel 0.* - SSH tunnel support

**Command-line & Tools:**
- typer[all] 0.21.* - CLI framework (user management, database setup)
- rich - Rich terminal output and formatting

**Frontend Build & Assets:**
- Babel 7.28.3+ - JavaScript transpiler
- Terser 5.3.12 - JavaScript minification
- PostCSS 8.5.6 - CSS processing
- autoprefixer 10.4.23 - CSS vendor prefixing
- sql-formatter 15.6.10 - SQL query formatting (frontend)
- codemirror 6.0.1 - Code editor (SQL, JSON)

**Testing:**
- Jest 30.2.0 - JavaScript testing framework
- pytest (implicit in regression tests) - Python testing
- Selenium 4.40.0 - Browser automation for E2E tests
- @testing-library/react 16.3.2 - React component testing utilities

**Monitoring & Utilities:**
- psutil 7.2.* - System monitoring
- libgravatar 1.0.* - Gravatar image support
- user-agents 2.2.0 - User agent parsing
- jsonformatter ~0.3.4 - JSON formatting for logging

**Frontend State Management:**
- Zustand 5.0.9 - Lightweight state management
- @tanstack/react-query 5.90.19 - Server state management
- @tanstack/react-table 8.16.0 - Table component library
- @tanstack/react-virtual 3.13.13 - Virtual scrolling

**Development Tools:**
- ESLint 9.39.2 - JavaScript linting
- TypeScript 5.9.2 - Type safety for JavaScript
- Webpack 5.103.0 - Module bundling
- Babel 7.28.3+ - JavaScript transpilation
- Sharp 0.34.4 (optional) - Image processing

## Configuration

**Environment:**
- Configuration stored in `web/config.py` (main config file)
- Environment variables override config settings via `env()` utility in `pgadmin/utils/__init__.py`
- Database connection: Via `CONFIG_DATABASE_URI` (supports PostgreSQL or SQLite fallback)
- Multiple authentication sources configurable via `AUTHENTICATION_SOURCES` in `web/config.py`

**Build:**
- `web/webpack.config.js` - Frontend bundling configuration
- `web/babel.config.json` - JavaScript transpilation config
- `web/jest.config.js` - JavaScript test configuration
- `Dockerfile` - Container image build configuration
- `web/setup.py` - Python package setup and app initialization
- `Makefile` / `Make.bat` - Build automation scripts

**Data Storage:**
- Default: SQLite database at `SQLITE_PATH` (typically `.pgadmin4/pgadmin4.db`)
- Production: PostgreSQL via `CONFIG_DATABASE_URI` environment variable
- Session storage: SQLite files at `SESSION_DB_PATH` (typically `.pgadmin4/sessions/`)

## Platform Requirements

**Development:**
- Python 3.9+
- Node.js with Yarn 4.9.2
- PostgreSQL client libraries (psycopg requirements)
- LDAP libraries (if LDAP auth enabled)
- Kerberos/GSSAPI libraries (if Kerberos auth enabled)

**Production:**
- Python 3.9+ runtime
- PostgreSQL database (local or remote)
- WSGI application server (Apache mod_wsgi or similar)
- Email server (SMTP) for password reset functionality
- Optional: Cloud provider credentials (AWS, Azure, Google Cloud)
- Optional: LDAP/Active Directory server for enterprise auth
- Optional: Kerberos KDC for Kerberos authentication

**Deployment:**
- Docker container support (Alpine Linux base)
- Desktop: Electron 40.1.0 runtime
- Web: Browser-based (ES6+ compatible browsers)

---

*Stack analysis: 2026-02-10*
