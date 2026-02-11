/////////////////////////////////////////////////////////////
//
// pgAdmin 4 - PostgreSQL Tools
//
// Copyright (C) 2013 - 2026, The pgAdmin Development Team
// This software is released under the PostgreSQL Licence
//
//////////////////////////////////////////////////////////////

import ReactDOM from 'react-dom/client';
import Theme from 'sources/Theme';
import ConfirmImport from './ConfirmImport';

export default function renderConfirmImport(pageProps) {
  const root = ReactDOM.createRoot(document.querySelector('#root'));
  root.render(
    <Theme>
      <ConfirmImport {...pageProps} />
    </Theme>
  );
}
