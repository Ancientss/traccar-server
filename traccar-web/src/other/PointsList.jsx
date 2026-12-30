import { Fragment, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  TextField,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import FolderIcon from '@mui/icons-material/Folder';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';

import CollectionActions from '../settings/components/CollectionActions';
import { useRestriction } from '../common/util/permissions';
import { useTranslation } from '../common/components/LocalizationProvider';

const PointsList = ({
  items,
  groups,
  currentGroup,
  onPointSelected,
  onReload,
  onEnterGroup,
  onGoUp,
  onAddGroup,
  onRenameGroup,
  onGroupRemoved,
}) => {
  const readonly = useRestriction('readonly');
  const t = useTranslation();

  const [dialog, setDialog] = useState();
  const [dialogName, setDialogName] = useState('');

  const openCreate = () => {
    setDialogName('');
    setDialog({});
  };

  const openRename = (group) => {
    setDialogName(group.name);
    setDialog({ group });
  };

  const handleSave = () => {
    const name = dialogName.trim();
    if (name) {
      if (dialog.group) {
        onRenameGroup(dialog.group, name);
      } else {
        onAddGroup(name);
      }
    }
    setDialog(undefined);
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
                <span onClick={(event) => event.stopPropagation()}>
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
              <ListItemText primary={item.name} />
              <CollectionActions
                itemId={item.id}
                editPath="/settings/point"
                endpoint="points"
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
            value={dialogName}
            onChange={(event) => setDialogName(event.target.value)}
            label={t('sharedName')}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                handleSave();
              }
            }}
          />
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
