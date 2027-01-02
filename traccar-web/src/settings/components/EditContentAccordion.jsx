import { useState } from 'react';

import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Button,
  Checkbox,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  OutlinedInput,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import AddIcon from '@mui/icons-material/Add';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';

import AddAttributeDialog from './AddAttributeDialog';
import { useTranslation } from '../../common/components/LocalizationProvider';
import useSettingsStyles from '../common/useSettingsStyles';

const EditContentAccordion = ({ content, setContent }) => {
  const t = useTranslation();
  const { classes } = useSettingsStyles();

  const [addDialogShown, setAddDialogShown] = useState(false);

  const updateValue = (key, value) => {
    setContent({ ...content, [key]: value });
  };

  const removeKey = (key) => {
    const updated = { ...content };
    delete updated[key];
    setContent(updated);
  };

  const handleAddResult = (definition) => {
    setAddDialogShown(false);
    if (definition) {
      switch (definition.type) {
        case 'number':
          updateValue(definition.key, 0);
          break;
        case 'boolean':
          updateValue(definition.key, false);
          break;
        default:
          updateValue(definition.key, '');
          break;
      }
    }
  };

  return (
    <Accordion>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography variant="subtitle1">{t('sharedContent')}</Typography>
      </AccordionSummary>
      <AccordionDetails className={classes.details}>
        {Object.entries(content || {}).map(([key, value]) => {
          if (typeof value === 'boolean') {
            return (
              <Grid container direction="row" justifyContent="space-between" key={key}>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={value}
                      onChange={(e) => updateValue(key, e.target.checked)}
                    />
                  }
                  label={key}
                />
                <IconButton
                  size="small"
                  className={classes.removeButton}
                  onClick={() => removeKey(key)}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Grid>
            );
          }
          return (
            <FormControl key={key}>
              <InputLabel>{key}</InputLabel>
              <OutlinedInput
                label={key}
                type={typeof value === 'number' ? 'number' : 'text'}
                value={value ?? ''}
                onChange={(e) => updateValue(key, e.target.value)}
                endAdornment={
                  <InputAdornment position="end">
                    <IconButton size="small" edge="end" onClick={() => removeKey(key)}>
                      <CloseIcon fontSize="small" />
                    </IconButton>
                  </InputAdornment>
                }
              />
            </FormControl>
          );
        })}
        <Button
          variant="outlined"
          color="primary"
          onClick={() => setAddDialogShown(true)}
          startIcon={<AddIcon />}
        >
          {t('sharedAdd')}
        </Button>
        <AddAttributeDialog open={addDialogShown} onResult={handleAddResult} definitions={{}} />
      </AccordionDetails>
    </Accordion>
  );
};

export default EditContentAccordion;