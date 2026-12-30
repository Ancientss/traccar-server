import { useMemo } from 'react';

export default (t) =>
  useMemo(
    () => ({
      color: {
        name: t('attributeColor'),
        type: 'string',
      },
      mapLineWidth: {
        name: t('attributeMapLineWidth'),
        type: 'number',
      },
      mapLineOpacity: {
        name: t('attributeMapLineOpacity'),
        type: 'number',
      },
    }),
    [t],
  );
