# External Integrations

**Analysis Date:** 2026-02-10

## APIs & External Services

**Version Checking:**
- pgAdmin upgrade service at `https://www.pgadmin.org/versions.json`
  - Configuration: `UPGRADE_CHECK_ENABLED`, `UPGRADE_CHECK_URL`, `UPGRADE_CHECK_KEY` in `web/config.py`
  - Used to notify users of available updates

**Cloud Database Services:**
- AWS RDS (Relational Database Service)
  - SDK: boto3 1.42.*
  - Integration: `web/pgadmin/misc/cloud/rds/__init__.py`, `web/pgacloud/providers/aws.py`
  - Auth: AWS credentials (IAM roles or access keys via environment)

- Azure Database for PostgreSQL
  - SDK: azure-mgmt-rdbms 10.1.1, azure-mgmt-resource 24.0.0, azure-mgmt-subscription 3.1.1
  - Authentication: azure-identity 1.25.1
  - Integration: `web/pgadmin/misc/cloud/azure/__init__.py`, `web/pgacloud/providers/azure.py`
  - Credentials cached at: `AZURE_CREDENTIAL_CACHE_DIR`

- Google Cloud SQL
  - SDK: google-api-python-client 2.*, google-auth-oauthlib 1.2.4
  - Integration: `web/pgadmin/misc/cloud/google/__init__.py`, `web/pgacloud/providers/google.py`

- EDB BigAnimal
  - Integration: `web/pgadmin/misc/cloud/biganimal/__init__.py`, `web/pgacloud/providers/biganimal.py`

## Data Storage

**Databases:**
- PostgreSQL (primary production database)
  - Connection: `CONFIG_DATABASE_URI` environment variable
  - Client: psycopg[c] 3.2.13/3.3.2 (Python 3.10+ uses 3.3.2)
  - ORM: SQLAlchemy 2.*, Flask-SQLAlchemy 3.1.*
  - Pool: `CONFIG_DATABASE_CONNECTION_POOL_SIZE` (default: 5), `CONFIG_DATABASE_CONNECTION_MAX_OVERFLOW` (default: 100)

- SQLite (development/embedded default)
  - Connection: `SQLITE_PATH` environment variable or `.pgadmin4/pgadmin4.db`
  - Timeout: `SQLITE_TIMEOUT` (default: 500ms)
  - ORM: SQLAlchemy 2.*, Flask-SQLAlchemy 3.1.*

- Session Storage (SQLite per-session files)
  - Path: `SESSION_DB_PATH` environment variable or `.pgadmin4/sessions/`
  - One database file per HTTP session created
  - Cleanup interval: `CHECK_SESSION_FILES_INTERVAL` (default: 24 hours)

**File Storage:**
- Local filesystem only
  - Configuration storage: `DATA_DIR` (.pgadmin4/)
  - Session files: `SESSION_DB_PATH`
  - Storage/upload directory: `STORAGE_DIR` (typically `.pgadmin4/storage/`)
  - Logs: `LOG_FILE` (platform dependent)

**Caching:**
- None explicit - relies on SQLAlchemy query caching and browser caching
- Static assets cached via HTTP headers and version parameter (`APP_VERSION_PARAM`)

## Authentication & Identity

**Internal Auth Provider:**
- Custom implementation: `web/pgadmin/authenticate/internal.py`
- Storage: SQLite/PostgreSQL database
- Password hashing: bcrypt 5.0.*, passlib 1.*
- MFA: pyotp 2.* with QR code generation via qrcode[pil] 8.*
- Email verification: Optional via Flask-Mail

**LDAP/Active Directory:**
- Provider: `web/pgadmin/authenticate/ldap.py`
- SDK: ldap3 2.*
- Configuration in `web/config.py`:
  - `LDAP_SERVER_URI` - LDAP server address
  - `LDAP_USERNAME_ATTRIBUTE` - User identifier field
  - `LDAP_BASE_DN` - Search base
  - `LDAP_BIND_USER` / `LDAP_BIND_PASSWORD` - Service account (optional)
  - `LDAP_ANONYMOUS_BIND` - Anonymous binding support
  - `LDAP_CONNECTION_TIMEOUT` (default: 10 seconds)
  - `LDAP_AUTO_CREATE_USER` - Auto-provision new users

**OAuth2:**
- Provider: `web/pgadmin/authenticate/oauth2.py`
- SDK: Authlib 1.6.6 (Flask integration)
- Configuration: Multiple OAuth2 providers can be configured
- Endpoints: `/oauth2/authorize` and `/oauth2/logout` in Flask routes

**Kerberos/GSSAPI:**
- Provider: `web/pgadmin/authenticate/kerberos.py`
- SDK: gssapi 1.11.*
- Cache directory: `KERBEROS_CCACHE_DIR` in `web/config.py`

**Web Server Auth:**
- Provider: `web/pgadmin/authenticate/webserver.py`
- Forward authentication from web server headers (Apache, Nginx, etc.)

**Authentication Flow:**
- Multiple sources supported via `AUTHENTICATION_SOURCES` list (fallback order)
- Session management: `SESSION_DB_PATH` stores per-session state
- Failed login tracking: `MAX_LOGIN_ATTEMPTS` (default: 3) with account locking
- Session expiration: `SESSION_EXPIRATION_TIME` (1 day production, 7 days desktop)
- User inactivity timeout: `USER_INACTIVITY_TIMEOUT` (default: disabled)

## Monitoring & Observability

**Error Tracking:**
- Not detected - no external error tracking SDK (Sentry, etc.)
- Application logs to stdout/stderr and file

**Logs:**
- File logging: `LOG_FILE` path configured in `web/config.py`
- Console logging: Structured output via logging module
- JSON logging support: `JSON_LOGGER` and format configs in `web/config.py`
- Log levels: WARNING (default), DEBUG, INFO, SQL (25)
- Rotation: Size-based (`LOG_ROTATION_SIZE` in MB) and age-based (`LOG_ROTATION_AGE` in minutes)
- Max backups: `LOG_ROTATION_MAX_LOG_FILES` (default: 90)

**Performance Monitoring:**
- psutil 7.2.* - System resource monitoring capabilities available
- No external APM integration detected

## CI/CD & Deployment

**Hosting:**
- Docker container (Alpine Linux base)
- WSGI application (Flask behind Gunicorn/Apache mod_wsgi)
- Desktop: Electron 40.1.0 runtime
- Browser-based: React frontend communicates with Flask backend

**CI Pipeline:**
- GitHub Actions (check `.github/workflows/`)
- Testing: Jest for JavaScript, regression tests via Selenium
- Linting: ESLint for JavaScript, pycodestyle for Python
- Security: safety for Python dependencies

**Build Process:**
- `web/setup.py` - Python package initialization
- `web/webpack.config.js` - Frontend asset bundling
- `web/babel.config.json` - JavaScript transpilation
- Build commands in `web/package.json`:
  - `yarn bundle` - Production build
  - `yarn webpacker` - Webpack build
  - `yarn linter` - ESLint checks

## Environment Configuration

**Required env vars:**
- `PGADMIN_SERVER_MODE` - Set to 'OFF' for desktop mode, otherwise server mode
- `CONFIG_DATABASE_URI` - External database connection string (PostgreSQL)
- `SQLITE_PATH` - Custom SQLite database path
- `SESSION_DB_PATH` - Custom session storage path
- Cloud credentials (if using RDS/Azure/Google Cloud):
  - AWS: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_DEFAULT_REGION`
  - Azure: `AZURE_SUBSCRIPTION_ID` and Azure authentication env vars
  - Google: OAuth2 credentials

**Secrets location:**
- Environment variables (recommended for production)
- `.env` file (development, never committed)
- OS keyring integration: `keyring` 25.* package used for secure credential storage
- Master password: `MASTER_PASSWORD_REQUIRED` (desktop mode)
- Master password hook: `MASTER_PASSWORD_HOOK` - External script for encryption key generation

**Optional config:**
- Mail server settings: `MAIL_SERVER`, `MAIL_PORT`, `MAIL_USE_SSL/TLS` in `web/config.py`
- LDAP configuration: `LDAP_*` variables
- OAuth2 configuration: Provider-specific via Authlib
- Session configuration: `SESSION_COOKIE_*` variables

## Webhooks & Callbacks

**Incoming Webhooks:**
- Not detected - no webhook endpoints found

**Outgoing Webhooks:**
- None detected - application does not send webhooks to external systems
- Email notifications: Flask-Mail for password reset emails only

## Real-time Communication

**WebSocket:**
- Socket.IO 4.5.0 (JavaScript client)
- Flask-SocketIO 5.6.* (Python backend)
- Configuration: Configured in `web/pgadmin/__init__.py`
- Purpose: Live updates in browser (query results, monitoring data)
- Settings in `web/pgadmin/__init__.py`:
  - `manage_session=False` - Sessions managed by Flask-Login
  - `async_mode='threading'` - Threading-based async
  - `ping_interval=25`, `ping_timeout=120` - Keepalive settings

## Desktop Runtime

**Electron:**
- Version: 40.1.0
- Entry point: `runtime/package.json`
- Main file: `src/js/pgadmin.js`
- Purpose: Desktop application wrapper around Flask backend
- Dependencies: axios 1.13.4, electron-store 11.0.2, electron-context-menu 4.1.0

---

*Integration audit: 2026-02-10*
