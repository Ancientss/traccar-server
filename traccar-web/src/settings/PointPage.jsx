import { useMemo, useState } from 'react';
import {
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Typography,
  TextField,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import EditItemView from './components/EditItemView';
import EditAttributesAccordion from './components/EditAttributesAccordion';
import SelectField from '../common/components/SelectField';
import usePointAttributes from '../common/attributes/usePointAttributes';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useAsyncTask } from '../reactHelper';
import fetchOrThrow from '../common/util/fetchOrThrow';
import SettingsMenu from './components/SettingsMenu';
import useSettingsStyles from './common/useSettingsStyles';

const PointPage = () => {
  const { classes } = useSettingsStyles();
  const t = useTranslation();

  const pointAttributes = usePointAttributes(t);

  const [item, setItem] = useState();
  const [groups, setGroups] = useState([]);

  useAsyncTask(
    async ({ signal }) => {
      const response = await fetchOrThrow('api/point-groups', { signal });
      setGroups(await response.json());
    },
    [],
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

  const validate = () => item && item.name;

  return (
    <EditItemView
      endpoint="points"
      item={item}
      setItem={setItem}
      validate={validate}
      menu={<SettingsMenu />}
      breadcrumbs={['settingsTitle', 'sharedPoint']}
    >
      {item && (
        <>
          <Accordion defaultExpanded>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography variant="subtitle1">{t('sharedRequired')}</Typography>
            </AccordionSummary>
            <AccordionDetails className={classes.details}>
              <TextField
                value={item.name || ''}
                onChange={(event) => setItem({ ...item, name: event.target.value })}
                label={t('sharedName')}
              />
              <SelectField
                value={item.groupId || 0}
                onChange={(event) => setItem({ ...item, groupId: Number(event.target.value) })}
                data={groupOptions}
                titleGetter={groupTitle}
                label={t('pointGroupParent')}
              />
            </AccordionDetails>
          </Accordion>
          <Accordion>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography variant="subtitle1">{t('sharedExtra')}</Typography>
            </AccordionSummary>
            <AccordionDetails className={classes.details}>
              <TextField
                value={item.description || ''}
                onChange={(event) => setItem({ ...item, description: event.target.value })}
                label={t('sharedDescription')}
              />
            </AccordionDetails>
          </Accordion>
          <EditAttributesAccordion
            attributes={item.attributes}
            setAttributes={(attributes) => setItem({ ...item, attributes })}
            definitions={pointAttributes}
          />
        </>
      )}
    </EditItemView>
  );
};

export default PointPage;
