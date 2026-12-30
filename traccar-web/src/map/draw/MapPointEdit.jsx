import { useEffect, useMemo, useState } from 'react';
import Tooltip from '@mui/material/Tooltip';

import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '@mui/material/styles';
import MapboxDraw from './MapDraw';
import drawTheme from './theme';
import { map } from '../core/MapView';
import {
  findFonts,
  geofenceToFeature,
  geometryToArea,
  fromMapCoordinates,
  toMapCoordinates,
} from '../core/mapUtil';
import { messagesActions } from '../../store';
import { useCatchCallback } from '../../reactHelper';
import { useTranslation } from '../../common/components/LocalizationProvider';
import fetchOrThrow from '../../common/util/fetchOrThrow';

const representativeCoordinates = (geometry) => {
  const coordinates = geometry.type === 'Polygon' ? geometry.coordinates[0] : geometry.coordinates;
  let longitude = 0;
  let latitude = 0;
  for (const coordinate of coordinates) {
    longitude += coordinate[0];
    latitude += coordinate[1];
  }
  return fromMapCoordinates(longitude / coordinates.length, latitude / coordinates.length);
};

const pointToFeature = (theme, item) =>
  item.area
    ? geofenceToFeature(theme, item)
    : {
        id: item.id,
        type: 'Feature',
        geometry: { type: 'Point', coordinates: toMapCoordinates(item.longitude, item.latitude) },
        properties: { name: item.name },
      };

const MapPointEdit = ({ onRefresh }) => {
  const theme = useTheme();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const t = useTranslation();

  const [items, setItems] = useState([]);
  const [hintAnchor, setHintAnchor] = useState(null);
  const [hintDismissed, setHintDismissed] = useState(false);

  const draw = useMemo(
    () =>
      new MapboxDraw({
        displayControlsDefault: false,
        controls: {
          point: true,
          line_string: true,
          polygon: true,
          trash: true,
        },
        userProperties: true,
        styles: [
          ...drawTheme,
          {
            id: 'gl-draw-title',
            type: 'symbol',
            filter: ['all'],
            layout: {
              'text-field': '{user_name}',
              'text-font': findFonts(map),
              'text-size': 12,
            },
            paint: {
              'text-halo-color': 'white',
              'text-halo-width': 1,
            },
          },
        ],
      }),
    [],
  );

  const refresh = useCatchCallback(async () => {
    const response = await fetchOrThrow('api/points');
    setItems(await response.json());
  }, []);

  useEffect(() => {
    refresh();

    map.addControl(draw, theme.direction === 'rtl' ? 'top-right' : 'top-left');
    setHintAnchor(map.getContainer().querySelector('.mapbox-gl-draw_polygon'));

    const dismissHint = () => setHintDismissed(true);
    map.on('draw.modechange', dismissHint);
    map.on('draw.selectionchange', dismissHint);
    return () => {
      map.off('draw.modechange', dismissHint);
      map.off('draw.selectionchange', dismissHint);
      map.removeControl(draw);
    };
  }, [refresh, draw, theme.direction]);

  useEffect(() => {
    const listener = async (event) => {
      const feature = event.features[0];
      const newItem = { name: t('sharedPoint') };
      if (feature.geometry.type === 'Point') {
        const [longitude, latitude] = fromMapCoordinates(...feature.geometry.coordinates);
        newItem.latitude = latitude;
        newItem.longitude = longitude;
      } else {
        newItem.area = geometryToArea(feature.geometry);
        const [longitude, latitude] = representativeCoordinates(feature.geometry);
        newItem.latitude = latitude;
        newItem.longitude = longitude;
      }
      draw.delete(feature.id);
      try {
        const response = await fetchOrThrow('api/points', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newItem),
        });
        const item = await response.json();
        navigate(`/settings/point/${item.id}`);
      } catch (error) {
        dispatch(messagesActions.push(error.message));
      }
    };

    map.on('draw.create', listener);
    return () => map.off('draw.create', listener);
  }, [dispatch, navigate, draw, t]);

  useEffect(() => {
    const listener = async (event) => {
      const feature = event.features[0];
      try {
        await fetchOrThrow(`api/points/${feature.id}`, { method: 'DELETE' });
        refresh();
        onRefresh?.();
      } catch (error) {
        dispatch(messagesActions.push(error.message));
      }
    };

    map.on('draw.delete', listener);
    return () => map.off('draw.delete', listener);
  }, [dispatch, refresh, onRefresh]);

  useEffect(() => {
    const listener = async (event) => {
      const feature = event.features[0];
      const item = items.find((i) => i.id === feature.id);
      if (item) {
        const updatedItem = { ...item };
        if (feature.geometry.type === 'Point') {
          const [longitude, latitude] = fromMapCoordinates(...feature.geometry.coordinates);
          updatedItem.latitude = latitude;
          updatedItem.longitude = longitude;
        } else {
          updatedItem.area = geometryToArea(feature.geometry);
        }
        try {
          await fetchOrThrow(`api/points/${feature.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatedItem),
          });
          refresh();
          onRefresh?.();
        } catch (error) {
          dispatch(messagesActions.push(error.message));
        }
      }
    };

    map.on('draw.update', listener);
    return () => map.off('draw.update', listener);
  }, [dispatch, items, refresh, onRefresh]);

  useEffect(() => {
    draw.deleteAll();
    items.forEach((item) => {
      draw.add(pointToFeature(theme, item));
    });
  }, [items, draw, theme]);

  return (
    <Tooltip
      open={Boolean(hintAnchor) && !hintDismissed && Boolean(t('sharedPointHint'))}
      title={t('sharedPointHint')}
      placement={theme.direction === 'rtl' ? 'left' : 'right'}
      arrow
      disableInteractive
      slotProps={{ popper: { anchorEl: hintAnchor } }}
    >
      <span />
    </Tooltip>
  );
};

export default MapPointEdit;
