##########################################################################
#
# pgAdmin 4 - PostgreSQL Tools
#
# Copyright (C) 2013 - 2026, The pgAdmin Development Team
# This software is released under the PostgreSQL Licence
#
##########################################################################

"""URL parameter decoding and validation for the quick import confirmation
flow.

Supports two URL formats:

1. **Flat params**: ``?host=X&port=5432&user=Y&db=Z&name=N&group=G``
2. **Base64 config**: ``?config=eyJ...`` (URL-safe base64-encoded JSON in
   pgAdmin server export format)

Both are decoded into the standard pgAdmin server export dict::

    {"Servers": {"1": { ... }}}
"""

import base64
import json


# The flat parameter names that can appear in the query string.
_FLAT_PARAMS = frozenset({"host", "port", "user", "name", "group", "db"})


def decode_url_params(args):
    """Decode Flask request.args into a server config dict.

    Args:
        args: An ImmutableMultiDict (from ``request.args``).

    Returns:
        A tuple ``(server_data, error)`` where exactly one element is
        ``None``.  On success ``server_data`` is a dict in pgAdmin server
        export format; on failure ``error`` is a human-readable message.
    """
    has_config = "config" in args
    has_flat = any(p in args for p in _FLAT_PARAMS)

    # --- Mutual exclusion check (must be first) ---
    if has_config and has_flat:
        return (
            None,
            "Cannot use both 'config' and individual server parameters. "
            "Use one or the other.",
        )

    # --- Base64 path ---
    if has_config:
        return _decode_base64(args["config"])

    # --- Flat params path ---
    if has_flat:
        return _decode_flat(args)

    # --- Empty params ---
    return (
        None,
        "No server configuration provided. "
        "Use '?config=...' or '?host=...&name=...'",
    )


def _decode_base64(config_str):
    """Decode a URL-safe base64-encoded JSON config string.

    Returns ``(server_data, None)`` on success or ``(None, error)`` on
    failure.
    """
    try:
        # Re-pad missing '=' characters that were stripped for URL safety.
        padded = config_str + "=" * (-len(config_str) % 4)
        raw = base64.urlsafe_b64decode(padded)
        data = json.loads(raw)
    except (ValueError, json.JSONDecodeError) as exc:
        return (None, "Invalid base64 config: %s" % exc)

    if not isinstance(data, dict) or "Servers" not in data:
        return (
            None,
            "Invalid config format: must contain a 'Servers' object",
        )

    return (data, None)


def _decode_flat(args):
    """Build a server export dict from individual query parameters.

    Returns ``(server_data, None)`` on success or ``(None, error)`` on
    failure.
    """
    host = args.get("host")
    name = args.get("name")

    # Required params
    if not host:
        return (None, "Missing required parameter: 'host'")
    if not name:
        return (None, "Missing required parameter: 'name'")

    # Optional params with defaults
    port = args.get("port", "5432")
    user = args.get("user", "postgres")
    db = args.get("db", "postgres")
    group = args.get("group", "Servers")

    # Type coercion for port
    try:
        port_int = int(port)
    except (ValueError, TypeError):
        return (None, "Invalid port value: must be a number")

    server_data = {
        "Servers": {
            "1": {
                "Name": name,
                "Group": group,
                "Host": host,
                "Port": port_int,
                "MaintenanceDB": db,
                "Username": user,
            }
        }
    }

    return (server_data, None)
