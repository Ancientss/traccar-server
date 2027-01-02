import { useReducer, useState } from 'react';
import MapCamera from '../map/MapCamera';
import PoiMap from '../map/main/PoiMap';
import MapPointEdit from '../map/draw/MapPointEdit';
import PointsList from './PointsList';
import PointEditDialog from './PointEditDialog';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useAsyncTask, useCatch } from '../reactHelper';
import MapListLayout from '../common/components/MapListLayout';
import { useRestriction } from '../common/util/permissions';
import fetchOrThrow from '../common/util/fetchOrThrow';

const PointsPage = () => {
  const t = useTranslation();
  const readonly = useRestriction('readonly');

  const [reloadKey, reload] = useReducer((key) => key + 1, 0);
  const [items, setItems] = useState([]);
  const [groups, setGroups] = useState([]);
  const [currentGroupId, setCurrentGroupId] = useState();
  const [selectedPointId, setSelectedPointId] = useState();
  const [editingPointId, setEditingPointId] = useState();
  const selectedPoint = items.find((item) => item.id === selectedPointId);

  useAsyncTask(
    async ({ signal }) => {
      void reloadKey;
      const [pointsResponse, groupsResponse] = await Promise.all([
        fetchOrThrow('api/points', { signal }),
        fetchOrThrow('api/point-groups', { signal }),
      ]);
      setItems(await pointsResponse.json());
      setGroups(await groupsResponse.json());
    },
    [reloadKey],
  );

  const currentGroup = groups.find((group) => group.id === currentGroupId);
  const levelGroups = groups.filter(
    (group) => (group.parentGroupId || 0) === (currentGroupId || 0),
  );
  const levelPoints = items.filter((item) => (item.groupId || 0) === (currentGroupId || 0));

  const goUp = () => {
    const parentGroupId = currentGroup?.parentGroupId;
    setCurrentGroupId(parentGroupId > 0 ? parentGroupId : undefined);
  };

  const handleGroupRemoved = (group) => {
    let cursor = currentGroupId;
    while (cursor) {
      if (cursor === group.id) {
        setCurrentGroupId(group.parentGroupId > 0 ? group.parentGroupId : undefined);
        return;
      }
      cursor = groups.find((candidate) => candidate.id === cursor)?.parentGroupId;
    }
  };

  const addGroup = useCatch(async (name, parentGroupId, content) => {
    await fetchOrThrow('api/point-groups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, parentGroupId: parentGroupId || 0, content }),
    });
    reload();
  });

  const renameGroup = useCatch(async (group, name, parentGroupId, content) => {
    await fetchOrThrow(`api/point-groups/${group.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...group, name, parentGroupId: parentGroupId || 0, content }),
    });
    reload();
  });

  const toggleGroup = useCatch(async (group) => {
    await fetchOrThrow(`api/point-groups/${group.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...group, visible: !group.visible }),
    });
    reload();
  });

  const togglePoint = useCatch(async (item) => {
    await fetchOrThrow(`api/points/${item.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...item, visible: !item.visible }),
    });
    reload();
  });

  return (
    <>
      <MapListLayout
        title={currentGroup ? currentGroup.name : t('sharedPoints')}
        list={
          <PointsList
            items={levelPoints}
            groups={levelGroups}
            allGroups={groups}
            currentGroup={currentGroup}
            onPointSelected={setSelectedPointId}
            onReload={reload}
            onEnterGroup={setCurrentGroupId}
            onGoUp={goUp}
            onAddGroup={addGroup}
            onRenameGroup={renameGroup}
            onGroupRemoved={handleGroupRemoved}
            onToggleGroup={toggleGroup}
            onTogglePoint={togglePoint}
            onEditPoint={setEditingPointId}
          />
        }
      >
        <PoiMap key={reloadKey} showHiddenLines />
        {!readonly && (
          <MapPointEdit
            onRefresh={reload}
            defaultGroupId={currentGroupId}
            onEditPoint={setEditingPointId}
          />
        )}
        {selectedPoint && (
          <MapCamera latitude={selectedPoint.latitude} longitude={selectedPoint.longitude} />
        )}
      </MapListLayout>
      <PointEditDialog
        pointId={editingPointId}
        groups={groups}
        onClose={() => setEditingPointId(undefined)}
        onReload={reload}
      />
    </>
  );
};

export default PointsPage;
