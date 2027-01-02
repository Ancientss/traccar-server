import { Fragment, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  TextField,
  Tooltip,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import FolderIcon from '@mui/icons-material/Folder';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';

import CollectionActions from '../settings/components/CollectionActions';
import EditContentAccordion from '../settings/components/EditContentAccordion';
import SelectField from '../common/components/SelectField';
import { useRestriction } from '../common/util/permissions';
import { useTranslation } from '../common/components/LocalizationProvider';

const DRAW_ICON_PATHS = {
  point:
    'm10 2c-3.3 0-6 2.7-6 6s6 9 6 9 6-5.7 6-9-2.7-6-6-6zm0 2c2.1 0 3.8 1.7 3.8 3.8 0 1.5-1.8 3.9-2.9 5.2h-1.7c-1.1-1.4-2.9-3.8-2.9-5.2-.1-2.1 1.6-3.8 3.7-3.8z',
  line: 'm13.5 3.5c-1.4 0-2.5 1.1-2.5 2.5 0 .3 0 .6.2.9l-3.8 3.8c-.3-.1-.6-.2-.9-.2-1.4 0-2.5 1.1-2.5 2.5s1.1 2.5 2.5 2.5 2.5-1.1 2.5-2.5c0-.3 0-.6-.2-.9l3.8-3.8c.3.1.6.2.9.2 1.4 0 2.5-1.1 2.5-2.5s-1.1-2.5-2.5-2.5z',
  polygon:
    'm15 12.3v-4.6c.6-.3 1-1 1-1.7 0-1.1-.9-2-2-2-.7 0-1.4.4-1.7 1h-4.6c-.3-.6-1-1-1.7-1-1.1 0-2 .9-2 2 0 .7.4 1.4 1 1.7v4.6c-.6.3-1 1-1 1.7 0 1.1.9 2 2 2 .7 0 1.4-.4 1.7-1h4.6c.3.6 1 1 1.7 1 1.1 0 2-.9 2-2 0-.7-.4-1.4-1-1.7zm-8-.3v-4l1-1h4l1 1v4l-1 1h-4z',
};

const GeometryIcon = ({ area }) => {
  const type = area?.startsWith('LINESTRING')
    ? 'line'
    : area?.startsWith('POLYGON')
      ? 'polygon'
      : 'point';
  return (
    <svg width="20" height="20" viewBox="0 0 20 20">
      <path fill="currentColor" d={DRAW_ICON_PATHS[type]} />
    </svg>
  );
};

const PointsList = ({
  items,
  groups,
  allGroups,
  currentGroup,
  onPointSelected,
  onReload,
  onEnterGroup,
  onGoUp,
  onAddGroup,
  onRenameGroup,
  onGroupRemoved,
  onToggleGroup,
  onTogglePoint,
  onEditPoint,
}) => {
  const readonly = useRestriction('readonly');
  const t = useTranslation();

  const [dialog, setDialog] = useState();
  const [dialogName, setDialogName] = useState('');
  const [dialogParent, setDialogParent] = useState(0);
  const [dialogContent, setDialogContent] = useState({});

  const openCreate = () => {
    setDialogName('');
    setDialogParent(currentGroup?.id || 0);
    setDialogContent(mergedParentContent(currentGroup?.id || 0));
    setDialog({});
  };

  const openRename = (group) => {
    setDialogName(group.name);
    setDialogParent(group.parentGroupId || 0);
    setDialogContent({ ...(group.content || {}) });
    setDialog({ group });
  };

  const handleSave = () => {
    const name = dialogName.trim();
    if (name) {
      if (dialog.group) {
        onRenameGroup(dialog.group, name, dialogParent, dialogContent);
      } else {
        onAddGroup(name, dialogParent, dialogContent);
      }
    }
    setDialog(undefined);
  };

  const groupOptions = useMemo(() => {
    const excluded = new Set();
    if (dialog?.group) {
      const collect = (groupId) => {
        excluded.add(groupId);
        for (const candidate of allGroups) {
          if ((candidate.parentGroupId || 0) === groupId) {
            collect(candidate.id);
          }
        }
      };
      collect(dialog.group.id);
    }
    const options = [{ id: 0, name: t('groupNoGroup') }];
    const childrenMap = new Map();
    for (const group of allGroups) {
      if (excluded.has(group.id)) {
        continue;
      }
      const parentGroupId = group.parentGroupId || 0;
      if (!childrenMap.has(parentGroupId)) {
        childrenMap.set(parentGroupId, []);
      }
      childrenMap.get(parentGroupId).push(group);
    }
    const walk = (parentGroupId) => {
      for (const child of childrenMap.get(parentGroupId) || []) {
        options.push(child);
        walk(child.id);
      }
    };
    walk(0);
    return options;
  }, [allGroups, dialog, t]);

  const groupById = new Map(allGroups.map((group) => [group.id, group]));
  const groupTitle = (group) => {
    let depth = 0;
    let cursor = group.parentGroupId;
    while (cursor > 0 && depth <= allGroups.length) {
      depth += 1;
      cursor = groupById.get(cursor)?.parentGroupId;
    }
    return `${'– '.repeat(depth)}${group.name}`;
  };

  const mergedParentContent = (parentGroupId) => {
    const chain = [];
    let cursor = parentGroupId;
    while (cursor > 0 && chain.length <= allGroups.length) {
      const group = groupById.get(cursor);
      if (!group) {
        break;
      }
      chain.push(group);
      cursor = group.parentGroupId || 0;
    }
    const merged = {};
    for (let i = chain.length - 1; i >= 0; i--) {
      Object.assign(merged, chain[i].content || {});
    }
    return merged;
  };

  return (
    <>
      <List sx={{ flexGrow: 1, overflow: 'auto' }}>
        {currentGroup && (
          <ListItemButton onClick={onGoUp}>
            <ListItemIcon>
              <ArrowBackIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary={t('pointGroupUp')} />
          </ListItemButton>
        )}
        {!readonly && (
          <ListItemButton onClick={openCreate}>
            <ListItemIcon>
              <AddIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary={t('pointGroupNew')} />
          </ListItemButton>
        )}
        {(currentGroup || !readonly) && <Divider />}
        {groups.map((group) => (
          <Fragment key={group.id}>
            <ListItemButton onClick={() => onEnterGroup(group.id)}>
              <ListItemIcon>
                <FolderIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText primary={group.name} />
              {!readonly && (
                <span onClick={(event) => event.stopPropagation()} style={{ display: 'flex', alignItems: 'center' }}>
                  <Tooltip title={group.visible ? t('sharedHide') : t('sharedShow')}>
                    <IconButton size="small" onClick={() => onToggleGroup(group)}>
                      {group.visible
                        ? <VisibilityIcon fontSize="small" />
                        : <VisibilityOffIcon fontSize="small" />}
                    </IconButton>
                  </Tooltip>
                  <CollectionActions
                    itemId={group.id}
                    endpoint="point-groups"
                    customActions={[
                      {
                        key: 'rename',
                        title: t('sharedEdit'),
                        icon: <EditIcon fontSize="small" />,
                        handler: () => openRename(group),
                      },
                    ]}
                    onReload={() => {
                      onGroupRemoved(group);
                      onReload();
                    }}
                    readonly={readonly}
                  />
                </span>
              )}
            </ListItemButton>
            <Divider />
          </Fragment>
        ))}
        {items.map((item, index) => (
          <Fragment key={item.id}>
            <ListItemButton onClick={() => onPointSelected(item.id)}>
              <ListItemIcon>
                <GeometryIcon area={item.area} />
              </ListItemIcon>
              <ListItemText primary={item.name} />
              {!readonly && (
                <span onClick={(event) => event.stopPropagation()}>
                  <Tooltip title={item.visible ? t('sharedHide') : t('sharedShow')}>
                    <IconButton size="small" onClick={() => onTogglePoint(item)}>
                      {item.visible
                        ? <VisibilityIcon fontSize="small" />
                        : <VisibilityOffIcon fontSize="small" />}
                    </IconButton>
                  </Tooltip>
                </span>
              )}
              <CollectionActions
                itemId={item.id}
                endpoint="points"
                customActions={[
                  {
                    key: 'edit',
                    title: t('sharedEdit'),
                    icon: <EditIcon fontSize="small" />,
                    handler: (id) => onEditPoint(id),
                  },
                ]}
                onReload={onReload}
                readonly={readonly}
              />
            </ListItemButton>
            {index < items.length - 1 ? <Divider /> : null}
          </Fragment>
        ))}
      </List>
      <Dialog open={!!dialog} onClose={() => setDialog(undefined)} maxWidth="xs" fullWidth>
        <DialogTitle>{dialog?.group ? t('sharedEdit') : t('pointGroupNew')}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            sx={{ marginTop: 2 }}
            value={dialogName}
            onChange={(event) => setDialogName(event.target.value)}
            label={t('sharedName')}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                handleSave();
              }
            }}
          />
          <Box sx={{ marginTop: 2 }}>
            <SelectField
              value={dialogParent}
              onChange={(event) => setDialogParent(Number(event.target.value))}
              data={groupOptions}
              titleGetter={groupTitle}
              label={t('pointGroupParent')}
            />
          </Box>
          <Box sx={{ marginTop: 2 }}>
            <EditContentAccordion content={dialogContent} setContent={setDialogContent} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(undefined)} autoFocus>
            {t('sharedCancel')}
          </Button>
          <Button onClick={handleSave} disabled={!dialogName.trim()}>
            {t('sharedSave')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default PointsList;
