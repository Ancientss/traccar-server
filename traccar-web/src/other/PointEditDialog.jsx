import { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from '@mui/material';

import EditAttributesAccordion from '../settings/components/EditAttributesAccordion';
import EditContentAccordion from '../settings/components/EditContentAccordion';
import SelectField from '../common/components/SelectField';
import usePointAttributes from '../common/attributes/usePointAttributes';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useAsyncTask, useCatch } from '../reactHelper';
import fetchOrThrow from '../common/util/fetchOrThrow';

const PointEditDialog = ({ pointId, groups, onClose, onReload }) => {
  const t = useTranslation();
  const pointAttributes = usePointAttributes(t);

  const [item, setItem] = useState();

  useAsyncTask(
    async ({ signal }) => {
      if (!pointId) {
        return;
      }
      const response = await fetchOrThrow(`api/points/${pointId}`, { signal });
      setItem(await response.json());
    },
    [pointId],
  );

  const groupOptions = useMemo(() => {
    const options = [{ id: 0, name: t('groupNoGroup') }];
    const childrenMap = new Map();
    for (const group of groups) {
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
  }, [groups, t]);

  const groupById = new Map(groups.map((group) => [group.id, group]));
  const groupTitle = (group) => {
    let depth = 0;
    let cursor = group.parentGroupId;
    while (cursor > 0 && depth <= groups.length) {
      depth += 1;
      cursor = groupById.get(cursor)?.parentGroupId;
    }
    return `${'– '.repeat(depth)}${group.name}`;
  };

  const save = useCatch(async () => {
    await fetchOrThrow(`api/points/${item.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    });
    onReload();
    onClose();
  });

  return (
    <Dialog open={!!pointId} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t('sharedEdit')}</DialogTitle>
      <DialogContent>
        {item && (
          <>
            <TextField
              autoFocus
              fullWidth
              sx={{ marginTop: 2 }}
              value={item.name || ''}
              onChange={(event) => setItem({ ...item, name: event.target.value })}
              label={t('sharedName')}
            />
            <Box sx={{ marginTop: 2 }}>
              <SelectField
                value={item.groupId || 0}
                onChange={(event) => setItem({ ...item, groupId: Number(event.target.value) })}
                data={groupOptions}
                titleGetter={groupTitle}
                label={t('pointGroupParent')}
              />
            </Box>
            <TextField
              fullWidth
              sx={{ marginTop: 2 }}
              value={item.description || ''}
              onChange={(event) => setItem({ ...item, description: event.target.value })}
              label={t('sharedDescription')}
            />
            <Box sx={{ marginTop: 2 }}>
              <EditAttributesAccordion
                attributes={item.attributes}
                setAttributes={(attributes) => setItem({ ...item, attributes })}
                definitions={pointAttributes}
              />
            </Box>
            <Box sx={{ marginTop: 2 }}>
              <EditContentAccordion
                content={item.content}
                setContent={(content) => setItem({ ...item, content })}
              />
            </Box>
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} autoFocus>
          {t('sharedCancel')}
        </Button>
        <Button onClick={save} disabled={!item?.name}>
          {t('sharedSave')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PointEditDialog;
