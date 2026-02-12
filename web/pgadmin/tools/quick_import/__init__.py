##########################################################################
#
# pgAdmin 4 - PostgreSQL Tools
#
# Copyright (C) 2013 - 2026, The pgAdmin Development Team
# This software is released under the PostgreSQL Licence
#
##########################################################################

"""A blueprint module implementing the quick import servers functionality"""

from flask import current_app, render_template, request, url_for
from flask_babel import gettext as _
from flask_security import current_user
from flask_wtf.csrf import generate_csrf
from pgadmin.user_login_check import pga_login_required
from pgadmin.utils import PgAdminModule
from pgadmin.utils.ajax import bad_request, make_json_response, \
    internal_server_error
from pgadmin.utils.csrf import pgCSRFProtect
from pgadmin.model import ServerGroup, Server, db
from sqlalchemy.exc import IntegrityError

MODULE_NAME = 'quick_import'


class QuickImportModule(PgAdminModule):
    """
    class QuickImportModule(PgAdminModule)

        A module class for quick import which is derived from PgAdminModule.
    """

    LABEL = _('Quick Import')

    def get_exposed_url_endpoints(self):
        """
        Returns:
            list: URL endpoints for quick import module
        """
        return [
            'quick_import.import_servers',
            'quick_import.confirm',
        ]


blueprint = QuickImportModule(MODULE_NAME, __name__)


@blueprint.route("/")
@pga_login_required
def index():
    return bad_request(errormsg=_("This URL cannot be called directly."))


def _get_or_create_group(group_name, user_id):
    """Look up a ServerGroup by name for the given user, creating it if
    it does not exist.

    Uses flush() instead of commit() to stay within the caller's
    transaction boundary.  Handles the race condition where a concurrent
    request creates the same group between our check and our insert.

    Returns the group id (int).
    """
    group = ServerGroup.query.filter_by(
        user_id=user_id, name=group_name
    ).first()

    if group is not None:
        return group.id

    new_group = ServerGroup(name=group_name, user_id=user_id)
    db.session.add(new_group)

    try:
        db.session.flush()
    except IntegrityError:
        # Concurrent creation race -- another request already created
        # this group between our SELECT and INSERT.
        db.session.rollback()
        group = ServerGroup.query.filter_by(
            user_id=user_id, name=group_name
        ).first()
        return group.id

    return new_group.id


def _map_server_fields(server_obj, target_server):
    """Map all JSON fields from a server dict onto a Server model instance.

    Does NOT set ``name``, ``servergroup_id``, or ``user_id`` -- the caller
    is responsible for those.

    Sets safe defaults for every NOT NULL column that lacks a model-level
    default so that IntegrityError is avoided even when the JSON omits
    optional keys.
    """
    # -- Core connection fields --
    target_server.maintenance_db = server_obj["MaintenanceDB"]
    target_server.host = server_obj.get("Host", None)
    target_server.port = server_obj.get("Port", None)
    target_server.username = server_obj.get("Username", None)
    target_server.role = server_obj.get("Role", None)
    target_server.comment = server_obj.get("Comment", None)

    # -- Restrictions / appearance --
    target_server.db_res = server_obj.get("DBRestriction", None)
    target_server.db_res_type = server_obj.get("DBRestrictionType", None)
    target_server.bgcolor = server_obj.get("BGColor", None)
    target_server.fgcolor = server_obj.get("FGColor", None)
    target_server.service = server_obj.get("Service", None)

    # -- ConnectionParameters backward compatibility --
    # New format: nested dict under "ConnectionParameters"
    # Old format: top-level SSL/connection keys
    if 'ConnectionParameters' in server_obj:
        target_server.connection_params = \
            server_obj.get("ConnectionParameters", None)
    else:
        # JSON file format is old before introduction of the
        # connection parameters.
        conn_param = dict()
        for item in ['HostAddr', 'SSLMode', 'PassFile', 'SSLCert',
                     'SSLKey', 'SSLRootCert', 'SSLCrl', 'Timeout',
                     'SSLCompression']:
            if item in server_obj:
                key = item.lower()
                if item == 'Timeout':
                    key = 'connect_timeout'
                conn_param[key] = server_obj.get(item)

        target_server.connection_params = conn_param

    # -- SSH tunnel fields --
    target_server.tunnel_host = server_obj.get("TunnelHost", None)
    target_server.tunnel_port = server_obj.get("TunnelPort", 22)
    target_server.tunnel_username = server_obj.get("TunnelUsername", None)
    target_server.tunnel_identity_file = \
        server_obj.get("TunnelIdentityFile", None)
    target_server.tunnel_keep_alive = server_obj.get("TunnelKeepAlive", 0)

    # -- Sharing / misc --
    target_server.shared_username = server_obj.get("SharedUsername", None)
    target_server.tags = server_obj.get("Tags", None)
    target_server.prepare_threshold = \
        server_obj.get("PrepareThreshold", None)
    target_server.post_connection_sql = \
        server_obj.get("PostConnectionSQL", None)

    # -- NOT NULL fields with explicit safe defaults --
    # These columns are NOT NULL in the schema and have no model-level
    # default, so we MUST always provide a value.
    target_server.save_password = 0
    target_server.use_ssh_tunnel = server_obj.get("UseSSHTunnel", 0)
    target_server.tunnel_authentication = \
        server_obj.get("TunnelAuthentication", 0)
    target_server.tunnel_prompt_password = \
        server_obj.get("TunnelPromptPassword", 0)
    target_server.shared = server_obj.get("Shared", False)
    target_server.kerberos_conn = \
        server_obj.get("KerberosAuthentication", False)
    target_server.cloud_status = 0
    target_server.is_adhoc = 0

    # -- PasswordExecCommand (desktop mode or explicit flag) --
    if not current_app.config['SERVER_MODE'] or \
            current_app.config.get('ENABLE_SERVER_PASS_EXEC_CMD', False):
        target_server.passexec_cmd = \
            server_obj.get("PasswordExecCommand", None)
        target_server.passexec_expiration = \
            server_obj.get("PasswordExecExpiration", None)


def _find_existing_server(host, port, username, user_id):
    """Find an existing non-adhoc server matching the deduplication key
    (host, port, username) for the given user.

    Returns the Server instance if found, or None.

    Service-based connections (host is None) are never deduplicated because
    two different services could legitimately have no host set.
    """
    if host is None:
        return None

    return Server.query.filter_by(
        user_id=user_id,
        host=host,
        port=port,
        username=username,
        is_adhoc=0
    ).first()


def validate_import_data(data, is_admin):
    """Validate the structure and required fields of import JSON data.

    Args:
        data: dict -- the parsed JSON body from the request.
        is_admin: bool -- whether the user has administrator privileges.

    Returns:
        None on success, or an error message string on failure.
    """
    if "Servers" not in data:
        return _("'Servers' attribute not found in the JSON data.")

    if not isinstance(data["Servers"], dict) or len(data["Servers"]) == 0:
        return _("'Servers' must be a non-empty object.")

    for key, obj in data["Servers"].items():
        # Required attributes
        for attrib in ("Group", "Name"):
            if attrib not in obj:
                return _(
                    "'%s' attribute not found for server '%s'" % (attrib, key)
                )

        is_service = obj.get("Service", None) is not None

        if not is_service:
            for attrib in ("Port", "Username"):
                if attrib not in obj:
                    return _(
                        "'%s' attribute not found for server '%s'"
                        % (attrib, key)
                    )

            if "Host" not in obj:
                return _(
                    "'Host' or 'Service' attribute not found for server '%s'"
                    % key
                )

        if "MaintenanceDB" not in obj:
            return _(
                "'MaintenanceDB' attribute not found for server '%s'" % key
            )

        # Port type and range validation
        if "Port" in obj:
            if not isinstance(obj["Port"], int):
                return _("Port must be an integer for server '%s'" % key)
            if obj["Port"] < 1 or obj["Port"] > 65534:
                return _(
                    "Port must be between 1 and 65534 for server '%s'" % key
                )

    return None


def import_servers_from_data(data, user_id, is_admin):
    """Import servers from parsed JSON data into the database.

    This is the main service function.  It takes fully-parsed and validated
    JSON data (with a ``"Servers"`` top-level key), creates or updates
    Server records, and returns a results list.

    Args:
        data: dict with a ``"Servers"`` key mapping string keys to server
              dicts (the standard pgAdmin server JSON format).
        user_id: int -- the id of the current user.
        is_admin: bool -- whether the user has administrator privileges.

    Returns:
        list of dicts, each with keys ``key``, ``name``, ``action``
        (one of ``"created"``, ``"updated"``, ``"skipped"``), and
        optionally ``id`` or ``"reason"``.

    The caller is responsible for wrapping this in a try/except block and
    calling ``db.session.rollback()`` on failure.
    """
    results = []

    for key, server_obj in data["Servers"].items():
        # Skip shared servers for non-admin users
        if server_obj.get("Shared", False) and not is_admin:
            results.append({
                "key": key,
                "name": server_obj.get("Name", key),
                "action": "skipped",
                "reason": "shared server requires admin"
            })
            continue

        # Get or create the server group
        group_id = _get_or_create_group(server_obj["Group"], user_id)

        # Check for an existing server (deduplication)
        existing = _find_existing_server(
            server_obj.get("Host"),
            server_obj.get("Port"),
            server_obj.get("Username"),
            user_id
        )

        if existing is not None:
            # Update the existing server
            existing.name = server_obj["Name"]
            existing.servergroup_id = group_id
            _map_server_fields(server_obj, existing)
            db.session.flush()
            results.append({
                "key": key,
                "name": server_obj["Name"],
                "action": "updated",
                "id": existing.id
            })
        else:
            # Create a new server
            new_server = Server()
            new_server.name = server_obj["Name"]
            new_server.user_id = user_id
            new_server.servergroup_id = group_id
            _map_server_fields(server_obj, new_server)
            db.session.add(new_server)
            db.session.flush()
            results.append({
                "key": key,
                "name": server_obj["Name"],
                "action": "created",
                "id": new_server.id
            })

    # Commit the entire batch atomically
    db.session.commit()

    return results


@blueprint.route('/confirm', methods=['GET'], endpoint='confirm')
@pgCSRFProtect.exempt
@pga_login_required
def confirm():
    """Render the server import confirmation page.

    Decodes server config from URL params (flat or base64),
    validates the data structure, and renders a confirmation page
    with server details for user review before import.

    GET is CSRF-exempt because this URL is accessed from external
    links that have no CSRF token. The actual import POST goes to
    the existing /import endpoint which remains CSRF-protected.
    """
    from .url_params import decode_url_params

    server_data, error = decode_url_params(request.args)

    is_admin = current_user.has_role("Administrator")

    # If URL params decoded successfully, also run structural validation
    if error is None:
        errmsg = validate_import_data(server_data, is_admin)
        if errmsg is not None:
            error = errmsg

    page_props = {
        'serverData': server_data if error is None else None,
        'error': error,
        'csrfToken': generate_csrf(),
        'csrfTokenHeader': current_app.config.get(
            'WTF_CSRF_HEADERS', ['X-CSRFToken']
        )[0],
        'importUrl': url_for('quick_import.import_servers'),
        'browserUrl': url_for('browser.index'),
    }

    return render_template(
        "quick_import/confirm.html", page_props=page_props
    )


@blueprint.route('/import', methods=['POST'], endpoint='import_servers')
@pga_login_required
def import_servers():
    """Import servers from JSON data posted in request body."""
    # 1. Parse JSON body
    try:
        data = request.get_json(force=False, silent=False)
    except Exception:
        data = None

    if data is None:
        return bad_request(
            errormsg=_("Could not parse JSON from request body.")
        )

    # 2. Validate structure and required fields
    is_admin = current_user.has_role("Administrator")
    errmsg = validate_import_data(data, is_admin)
    if errmsg is not None:
        return bad_request(errormsg=errmsg)

    # 3. Call import service with atomic transaction wrapper
    try:
        results = import_servers_from_data(data, current_user.id, is_admin)
        return make_json_response(
            success=1,
            data={
                "servers": results,
                "created": sum(
                    1 for r in results if r["action"] == "created"
                ),
                "updated": sum(
                    1 for r in results if r["action"] == "updated"
                ),
                "skipped": sum(
                    1 for r in results if r["action"] == "skipped"
                ),
            }
        )
    except Exception as e:
        db.session.rollback()
        return internal_server_error(errormsg=str(e))
