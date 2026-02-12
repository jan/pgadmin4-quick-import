/////////////////////////////////////////////////////////////
//
// pgAdmin 4 - PostgreSQL Tools
//
// Copyright (C) 2013 - 2026, The pgAdmin Development Team
// This software is released under the PostgreSQL Licence
//
//////////////////////////////////////////////////////////////

import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import Theme from '../../../pgadmin/static/js/Theme';
import ConfirmImport from '../../../pgadmin/tools/quick_import/static/js/ConfirmImport';

describe('ConfirmImport', () => {
  const defaultProps = {
    serverData: {
      Servers: {
        '1': {
          Name: 'DevDB',
          Group: 'Servers',
          Host: 'my-db.dev',
          Port: 5432,
          Username: 'dev',
          MaintenanceDB: 'postgres',
        },
      },
    },
    error: null,
    csrfToken: 'test-csrf-token',
    csrfTokenHeader: 'X-CSRFToken',
    importUrl: '/quick_import/import',
    browserUrl: '/browser/',
  };

  let ctrlMount = (props) => {
    return render(
      <Theme>
        <ConfirmImport {...props} />
      </Theme>
    );
  };

  it('renders server preview table', () => {
    ctrlMount(defaultProps);
    expect(screen.getByText('Confirm Server Import')).not.toBeNull();
    expect(screen.getByText('DevDB')).not.toBeNull();
    expect(screen.getByText('my-db.dev')).not.toBeNull();
    expect(screen.getByText('5432')).not.toBeNull();
    expect(screen.getByText('dev')).not.toBeNull();
    expect(screen.getByText('postgres')).not.toBeNull();
  });

  it('renders import and cancel buttons', () => {
    ctrlMount(defaultProps);
    expect(screen.getByText('Import')).not.toBeNull();
    expect(screen.getByText('Cancel')).not.toBeNull();
  });

  it('renders error state when error prop is provided', () => {
    ctrlMount({
      ...defaultProps,
      serverData: null,
      error: 'Invalid URL parameters',
    });
    expect(screen.getByText('Import Error')).not.toBeNull();
    expect(screen.getByText('Invalid URL parameters')).not.toBeNull();
    expect(screen.getByText('Go to pgAdmin')).not.toBeNull();
  });

  it('renders multiple servers', () => {
    const multiServerProps = {
      ...defaultProps,
      serverData: {
        Servers: {
          '1': {
            Name: 'DevDB',
            Group: 'Dev',
            Host: 'dev.example.com',
            Port: 5432,
            Username: 'dev',
            MaintenanceDB: 'postgres',
          },
          '2': {
            Name: 'ProdDB',
            Group: 'Production',
            Host: 'prod.example.com',
            Port: 5433,
            Username: 'admin',
            MaintenanceDB: 'mydb',
          },
        },
      },
    };
    ctrlMount(multiServerProps);
    expect(screen.getByText('DevDB')).not.toBeNull();
    expect(screen.getByText('ProdDB')).not.toBeNull();
    expect(screen.getByText('dev.example.com')).not.toBeNull();
    expect(screen.getByText('prod.example.com')).not.toBeNull();
  });

  it('renders service-based server with dash for missing fields', () => {
    ctrlMount({
      ...defaultProps,
      serverData: {
        Servers: {
          '1': {
            Name: 'ServiceDB',
            Group: 'Servers',
            Service: 'my_service',
            MaintenanceDB: 'postgres',
          },
        },
      },
    });
    expect(screen.getByText('ServiceDB')).not.toBeNull();
    expect(screen.getByText('my_service')).not.toBeNull();
    // Port and Username show as '-' for service-based connections
    expect(screen.getAllByText('-').length).toBeGreaterThanOrEqual(2);
  });

  it('import button sends POST with correct CSRF header and body', async () => {
    const mockFetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: () => Promise.resolve({ errormsg: 'test' }),
    });
    global.fetch = mockFetch;

    ctrlMount(defaultProps);
    fireEvent.click(screen.getByText('Import'));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    const [url, opts] = mockFetch.mock.calls[0];
    expect(url).toBe('/quick_import/import');
    expect(opts.method).toBe('POST');
    expect(opts.headers['Content-Type']).toBe('application/json');
    expect(opts.headers['X-CSRFToken']).toBe('test-csrf-token');
    expect(JSON.parse(opts.body)).toEqual(defaultProps.serverData);
  });

  it('shows importing state while request is in flight', async () => {
    let resolveRequest;
    const mockFetch = jest.fn().mockReturnValue(
      new Promise((resolve) => { resolveRequest = resolve; })
    );
    global.fetch = mockFetch;

    ctrlMount(defaultProps);
    fireEvent.click(screen.getByText('Import'));

    await waitFor(() => {
      expect(screen.getByText('Importing...')).not.toBeNull();
    });

    // Resolve with error to avoid navigation
    await act(async () => {
      resolveRequest({
        ok: false,
        status: 500,
        json: () => Promise.resolve({ errormsg: 'done' }),
      });
    });
  });

  it('shows error on import failure', async () => {
    const mockFetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: () => Promise.resolve({
        errormsg: 'Database error',
      }),
    });
    global.fetch = mockFetch;

    ctrlMount(defaultProps);
    fireEvent.click(screen.getByText('Import'));

    await waitFor(() => {
      expect(screen.getByText('Import Error')).not.toBeNull();
      expect(screen.getByText('Database error')).not.toBeNull();
    });
  });
});
