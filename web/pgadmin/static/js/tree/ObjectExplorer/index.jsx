/////////////////////////////////////////////////////////////
//
// pgAdmin 4 - PostgreSQL Tools
//
// Copyright (C) 2013 - 2026, The pgAdmin Development Team
// This software is released under the PostgreSQL Licence
//
//////////////////////////////////////////////////////////////

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {Tree} from '../tree';
import * as pgadminUtils from '../../utils';

import { Directory } from 'react-aspen';
import { ManageTreeNodes } from '../tree_nodes';
import { FileTreeX, TreeModelX } from '../../components/PgTree';
import ContextMenu from '../../components/ContextMenu';
import { generateNodeUrl } from '../../../../browser/static/js/node_ajax';
import { copyToClipboard } from '../../clipboard';
import { usePgAdmin } from '../../PgAdminProvider';
import ObjectExplorerFilter from './ObjectExplorerFilter';
import gettext from 'sources/gettext';
import getApiInstance, { parseApiError } from '../../api_instance';
import url_for from 'sources/url_for';

function postTreeReady(b) {
  const draggableTypes = [
    'collation domain domain_constraints fts_configuration fts_dictionary fts_parser fts_template synonym table partition type sequence package view mview foreign_table edbvar',
    'schema column database cast event_trigger extension language foreign_data_wrapper foreign_server user_mapping compound_trigger index index_constraint primary_key unique_constraint check_constraint exclusion_constraint foreign_key rule publication subscription',
    'trigger trigger_function',
    'edbfunc function edbproc procedure',
    'coll-column'
  ];
  const getQualifiedName = (data, item)=>{
    if(draggableTypes[0].includes(data._type)) {
      return pgadminUtils.fully_qualify(b, data, item);
    } else if(draggableTypes[1].includes(data._type)) {
      return pgadminUtils.quote_ident(data._label);
    } else if(draggableTypes[3].includes(data._type)) {
      let newData = {...data};
      let parsedFunc = pgadminUtils.parseFuncParams(newData._label);
      newData._label = parsedFunc.func_name;
      return pgadminUtils.fully_qualify(b, newData, item);
    } else {
      return data._label;
    }
  };

  b.tree.registerDraggableType({
    [draggableTypes[0]] : (data, item, treeNodeInfo)=>{
      let text = getQualifiedName(data, item);
      return {
        text: text,
        objUrl: generateNodeUrl.call(b.Nodes[data._type], treeNodeInfo, 'properties', data, true),
        nodeType: data._type,
        cur: {
          from: text.length,
          to: text.length,
        },
      };
    },
    [draggableTypes[1]] : (data)=>{
      return getQualifiedName(data);
    },
    [draggableTypes[2]] : (data)=>{
      return getQualifiedName(data);
    },
    [draggableTypes[3]] : (data, item)=>{
      let parsedFunc = pgadminUtils.parseFuncParams(data._label),
        dropVal = getQualifiedName(data, item),
        curPos = {from: 0, to: 0};

      if(parsedFunc.params.length > 0) {
        dropVal = dropVal + '(';
        curPos.from =  dropVal.length;
        dropVal = dropVal + parsedFunc.params[0][0];
        curPos.to = dropVal.length;

        for(let i=1; i<parsedFunc.params.length; i++) {
          dropVal = dropVal + ', ' + parsedFunc.params[i][0];
        }

        dropVal = dropVal + ')';
      } else {
        dropVal = dropVal + '()';
        curPos.from = curPos.to = dropVal.length;
      }

      return {
        text: dropVal,
        cur: curPos,
      };
    },
    [draggableTypes[4]] : (_data, item)=>{
      return item?.children?.map((ci)=>{
        return getQualifiedName(ci._metadata.data);
      }).join(', ') ?? '';
    }
  });

  b.tree.onNodeCopy((data, item)=>{
    copyToClipboard(getQualifiedName(data, item));
  });
}

export default function ObjectExplorer() {
  const [contextPos, setContextPos] = React.useState(null);
  const pgAdmin = usePgAdmin();
  const contextMenuItems = pgAdmin.Browser.BrowserContextMenu;
  const [treeModelLoaded, setTreeModelLoaded] = useState(false);
  const treeModelXRef = useRef();
  const [isDragOver, setIsDragOver] = useState(false);
  const dragCounter = useRef(0);
  const MOUNT_POINT = '/browser';
  const mtree = useMemo(()=>new ManageTreeNodes(), []);

  useEffect(()=>{
    // Init Tree with the Tree Parent node '/browser'
    mtree.init(MOUNT_POINT);

    const host = {
      pathStyle: 'unix',
      getItems: async (path) => {
        return mtree.readNode(path);
      },
      sortComparator: (a, b) => {
        // No nee to sort columns
        if (a._metadata && a._metadata.data._type == 'column') return 0;
        // Sort alphabetically
        if (a.constructor === b.constructor) {
          return pgAdmin.natural_sort(a.fileName, b.fileName);
        }
        let retval = 0;
        if (a.constructor === Directory) {
          retval = -1;
        } else if (b.constructor === Directory) {
          retval = 1;
        }
        return retval;
      },
    };

    treeModelXRef.current = new TreeModelX(host, MOUNT_POINT);

    treeModelXRef.current.root.ensureLoaded().then(()=>{
      setTreeModelLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!treeModelLoaded) return;

    const params = new URLSearchParams(window.location.search);
    const created = parseInt(params.get('qi_created')) || 0;
    const updated = parseInt(params.get('qi_updated')) || 0;
    const skipped = parseInt(params.get('qi_skipped')) || 0;

    if (created > 0 || updated > 0 || skipped > 0) {
      // Clean URL first to prevent re-trigger on refresh
      window.history.replaceState({}, '', window.location.pathname);

      // Build toast message (same format as drag-and-drop handler)
      const parts = [];
      if (created > 0) parts.push(gettext('%s server(s) created', created));
      if (updated > 0) parts.push(gettext('%s server(s) updated', updated));
      if (skipped > 0) parts.push(gettext('%s server(s) skipped', skipped));
      const msg = parts.length > 0
        ? parts.join(', ')
        : gettext('No servers imported');

      pgAdmin.Browser.notifier.success(msg);
      pgAdmin.Browser.tree.destroy();
    }
  }, [treeModelLoaded]);

  const itemHandle = function onReady(handler) {
    pgAdmin.Browser.tree = new Tree(handler, mtree, pgAdmin.Browser);
    postTreeReady(pgAdmin.Browser);
  };
  // Create Node
  const create = async (parentPath, _data) => {
    try {
      const _node_path = parentPath + '/' + _data.id;
      return mtree.addNode(parentPath, _node_path, _data);
    } catch {
      return null; // or throw error as you see fit
    }
  };

  // Remove Node
  const remove = async (path, _removeOnlyChild) => {
    try {
      await mtree.removeNode(path, _removeOnlyChild);
      return true;
    } catch {
      return false; // or throw error as you see fit
    }
  };

  // Update Node
  const update = async (path, data) => {
    try {
      await mtree.updateNode(path, data);
      return true;
    } catch {
      return false; // or throw error as you see fit
    }
  };

  const onContextMenu = React.useCallback(async (ev, item)=>{
    ev.preventDefault();
    if(item) {
      await pgAdmin.Browser.tree.select(item);
      setContextPos({x: ev.clientX, y: ev.clientY});
    }
  }, []);

  const handleDragEnter = useCallback((e) => {
    e.preventDefault();
    if (e.dataTransfer.types.includes('Files')) {
      dragCounter.current++;
      setIsDragOver(true);
    }
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setIsDragOver(false);
    }
  }, []);

  const handleDragOver = useCallback((e) => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    dragCounter.current = 0;
    setIsDragOver(false);

    const files = Array.from(e.dataTransfer.files);
    const jsonFile = files.find((f) => f.name.endsWith('.json'));
    if (!jsonFile) {
      pgAdmin.Browser.notifier.error(gettext('Please drop a .json server config file.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      let data;
      try {
        data = JSON.parse(reader.result);
      } catch {
        pgAdmin.Browser.notifier.error(gettext('Invalid JSON file. Could not parse the dropped file.'));
        return;
      }

      if (!data.Servers || typeof data.Servers !== 'object') {
        pgAdmin.Browser.notifier.error(gettext('Invalid server config. The JSON file must contain a "Servers" key.'));
        return;
      }

      const api = getApiInstance();
      const importUrl = url_for('quick_import.import_servers');

      api.post(importUrl, data)
        .then((res) => {
          const result = res.data.data;
          const parts = [];
          if (result.created > 0) {
            parts.push(gettext('%s server(s) created', result.created));
          }
          if (result.updated > 0) {
            parts.push(gettext('%s server(s) updated', result.updated));
          }
          if (result.skipped > 0) {
            parts.push(gettext('%s server(s) skipped', result.skipped));
          }
          const msg = parts.length > 0
            ? parts.join(', ')
            : gettext('No servers imported');

          pgAdmin.Browser.notifier.success(msg);
          pgAdmin.Browser.tree.destroy();
        })
        .catch((err) => {
          pgAdmin.Browser.notifier.error(
            gettext('Import failed: ') + parseApiError(err)
          );
        });
    };
    reader.onerror = () => {
      pgAdmin.Browser.notifier.error(gettext('Failed to read the dropped file.'));
    };
    reader.readAsText(jsonFile);
  }, [pgAdmin]);

  if(!treeModelLoaded) {
    return <span>Loading...</span>;
  }

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      style={{ height: '100%', position: 'relative' }}
    >
      <FileTreeX
        model={treeModelXRef.current}
        onReady={itemHandle}
        create={create} update={update} remove={remove}
        height={'100%'} disableCache={true} onContextMenu={onContextMenu}
        onScroll={()=>{
          contextPos && setContextPos(null);
        }}
      />
      <ObjectExplorerFilter />
      <ContextMenu position={contextPos} onClose={()=>setContextPos(null)}
        menuItems={contextMenuItems} label="Object Context Menu" />
      {isDragOver && (
        <div className="quick-import-drop-overlay">
          {gettext('Drop .json server config to import')}
        </div>
      )}
    </div>
  );
}
