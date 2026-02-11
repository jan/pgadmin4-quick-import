/////////////////////////////////////////////////////////////
//
// pgAdmin 4 - PostgreSQL Tools
//
// Copyright (C) 2013 - 2026, The pgAdmin Development Team
// This software is released under the PostgreSQL Licence
//
//////////////////////////////////////////////////////////////

import { useState } from 'react';
import {
  Box, Button, CircularProgress, Paper, Typography,
  Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow,
} from '@mui/material';
import { styled } from '@mui/material/styles';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import gettext from 'sources/gettext';
import PropTypes from 'prop-types';

const StyledRoot = styled(Box)(({ theme }) => ({
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  minHeight: '100vh',
  backgroundColor: theme.palette.background.default,
  padding: theme.spacing(2),
}));

const StyledCard = styled(Paper)(({ theme }) => ({
  maxWidth: '640px',
  width: '100%',
  padding: theme.spacing(4),
  display: 'flex',
  flexDirection: 'column',
  gap: theme.spacing(3),
}));

const ButtonRow = styled(Box)(({ theme }) => ({
  display: 'flex',
  justifyContent: 'flex-end',
  gap: theme.spacing(2),
  marginTop: theme.spacing(1),
}));

function ServerTable({ servers }) {
  const entries = Object.entries(servers);
  return (
    <TableContainer>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>{gettext('Name')}</TableCell>
            <TableCell>{gettext('Group')}</TableCell>
            <TableCell>{gettext('Host')}</TableCell>
            <TableCell>{gettext('Port')}</TableCell>
            <TableCell>{gettext('Username')}</TableCell>
            <TableCell>{gettext('Database')}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {entries.map(([key, srv]) => (
            <TableRow key={key}>
              <TableCell>{srv.Name}</TableCell>
              <TableCell>{srv.Group}</TableCell>
              <TableCell>{srv.Host || srv.Service || '-'}</TableCell>
              <TableCell>{srv.Port != null ? srv.Port : '-'}</TableCell>
              <TableCell>{srv.Username || '-'}</TableCell>
              <TableCell>{srv.MaintenanceDB}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

ServerTable.propTypes = {
  servers: PropTypes.object.isRequired,
};

export default function ConfirmImport({
  serverData, error: initialError, csrfToken, csrfTokenHeader,
  importUrl, browserUrl,
}) {
  const [status, setStatus] = useState(initialError ? 'error' : 'idle');
  const [errorMsg, setErrorMsg] = useState(initialError || '');
  const [result, setResult] = useState(null);

  const handleImport = () => {
    setStatus('importing');

    fetch(importUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [csrfTokenHeader]: csrfToken,
      },
      body: JSON.stringify(serverData),
    })
      .then((response) => {
        if (!response.ok) {
          return response.json().then((body) => {
            throw new Error(body.errormsg || gettext('Import failed'));
          }, () => {
            throw new Error(gettext('Import failed with status %s', response.status));
          });
        }
        return response.json();
      })
      .then((body) => {
        setResult(body.data);
        setStatus('success');
      })
      .catch((err) => {
        setErrorMsg(err.message || gettext('An unexpected error occurred'));
        setStatus('error');
      });
  };

  const handleCancel = () => {
    window.location.href = browserUrl;
  };

  // Error state -- from URL validation or import failure
  if (status === 'error') {
    return (
      <StyledRoot>
        <StyledCard elevation={3}>
          <Box display="flex" alignItems="center" gap={1}>
            <ErrorOutlineIcon color="error" />
            <Typography variant="h6">
              {gettext('Import Error')}
            </Typography>
          </Box>
          <Typography color="error">
            {errorMsg}
          </Typography>
          <ButtonRow>
            <Button variant="contained" onClick={handleCancel}>
              {gettext('Go to pgAdmin')}
            </Button>
          </ButtonRow>
        </StyledCard>
      </StyledRoot>
    );
  }

  // Success state -- import completed
  if (status === 'success' && result) {
    return (
      <StyledRoot>
        <StyledCard elevation={3}>
          <Box display="flex" alignItems="center" gap={1}>
            <CheckCircleOutlineIcon color="success" />
            <Typography variant="h6">
              {gettext('Import Complete')}
            </Typography>
          </Box>
          <Typography>
            {gettext(
              '%s server(s) created, %s updated, %s skipped.',
              result.created, result.updated, result.skipped
            )}
          </Typography>
          <ButtonRow>
            <Button variant="contained" onClick={handleCancel}>
              {gettext('Go to pgAdmin')}
            </Button>
          </ButtonRow>
        </StyledCard>
      </StyledRoot>
    );
  }

  // Idle / Importing state -- show server preview
  return (
    <StyledRoot>
      <StyledCard elevation={3}>
        <Typography variant="h6">
          {gettext('Confirm Server Import')}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {gettext('The following server(s) will be imported into pgAdmin:')}
        </Typography>
        {serverData && serverData.Servers && (
          <ServerTable servers={serverData.Servers} />
        )}
        <ButtonRow>
          <Button
            variant="outlined"
            onClick={handleCancel}
            disabled={status === 'importing'}
          >
            {gettext('Cancel')}
          </Button>
          <Button
            variant="contained"
            onClick={handleImport}
            disabled={status === 'importing'}
            startIcon={status === 'importing' ? <CircularProgress size={18} color="inherit" /> : null}
          >
            {status === 'importing' ? gettext('Importing...') : gettext('Import')}
          </Button>
        </ButtonRow>
      </StyledCard>
    </StyledRoot>
  );
}

ConfirmImport.propTypes = {
  serverData: PropTypes.object,
  error: PropTypes.string,
  csrfToken: PropTypes.string,
  csrfTokenHeader: PropTypes.string,
  importUrl: PropTypes.string,
  browserUrl: PropTypes.string,
};
