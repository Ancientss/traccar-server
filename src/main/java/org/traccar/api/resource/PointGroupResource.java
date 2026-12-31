/*
 * Copyright 2026 Anton Tananaev (anton@traccar.org)
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
package org.traccar.api.resource;

import org.traccar.api.SimpleObjectResource;
import org.traccar.model.Point;
import org.traccar.model.PointGroup;
import org.traccar.storage.StorageException;
import org.traccar.storage.query.Columns;
import org.traccar.storage.query.Condition;
import org.traccar.storage.query.Request;

import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Path("point-groups")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class PointGroupResource extends SimpleObjectResource<PointGroup> {

    public PointGroupResource() {
        super(PointGroup.class, "name", List.of("name"));
    }

    @Override
    @POST
    public Response add(PointGroup entity) throws Exception {
        checkParent(entity.getParentGroupId(), 0);
        if (entity.getParentGroupId() > 0) {
            PointGroup parent = storage.getObject(PointGroup.class, new Request(
                    new Columns.Include("visible"), new Condition.Equals("id", entity.getParentGroupId())));
            if (parent != null) {
                entity.setVisible(parent.getVisible());
            }
        }
        return super.add(entity);
    }

    @Override
    @Path("{id}")
    @PUT
    public Response update(PointGroup entity) throws Exception {
        checkParent(entity.getParentGroupId(), entity.getId());
        PointGroup before = storage.getObject(PointGroup.class, new Request(
                new Columns.Include("visible"), new Condition.Equals("id", entity.getId())));
        Response response = super.update(entity);
        if (before != null && before.getVisible() != entity.getVisible()) {
            cascadeVisible(entity.getId(), entity.getVisible());
        }
        return response;
    }

    private void cascadeVisible(long groupId, boolean visible) throws StorageException {
        List<PointGroup> allGroups;
        try (var groups = storage.getObjectsStream(PointGroup.class, new Request(new Columns.All()))) {
            allGroups = groups.toList();
        }
        Map<Long, List<PointGroup>> children = new HashMap<>();
        for (PointGroup group : allGroups) {
            children.computeIfAbsent(group.getParentGroupId(), key -> new ArrayList<>()).add(group);
        }
        Set<Long> descendantIds = new HashSet<>();
        List<PointGroup> queue = new ArrayList<>(children.getOrDefault(groupId, List.of()));
        for (int i = 0; i < queue.size(); i++) {
            PointGroup child = queue.get(i);
            descendantIds.add(child.getId());
            child.setVisible(visible);
            storage.updateObject(child, new Request(
                    new Columns.Include("visible"), new Condition.Equals("id", child.getId())));
            queue.addAll(children.getOrDefault(child.getId(), List.of()));
        }
        try (var points = storage.getObjectsStream(Point.class, new Request(new Columns.All()))) {
            for (Point point : points.toList()) {
                if (point.getGroupId() == groupId || descendantIds.contains(point.getGroupId())) {
                    point.setVisible(visible);
                    storage.updateObject(point, new Request(
                            new Columns.Include("visible"), new Condition.Equals("id", point.getId())));
                }
            }
        }
    }

    @Override
    @Path("{id}")
    @DELETE
    public Response remove(@PathParam("id") long id) throws Exception {
        PointGroup group = storage.getObject(PointGroup.class, new Request(
                new Columns.All(), new Condition.Equals("id", id)));
        if (group != null) {
            long parentGroupId = group.getParentGroupId();
            try (var children = storage.getObjectsStream(PointGroup.class, new Request(
                    new Columns.All(), new Condition.Equals("parentgroupid", id)))) {
                for (var child : children.toList()) {
                    child.setParentGroupId(parentGroupId);
                    storage.updateObject(child, new Request(new Columns.Include("parentGroupId")));
                }
            }
            try (var points = storage.getObjectsStream(Point.class, new Request(
                    new Columns.All(), new Condition.Equals("groupid", id)))) {
                for (var point : points.toList()) {
                    point.setGroupId(parentGroupId);
                    storage.updateObject(point, new Request(new Columns.Include("groupId")));
                }
            }
        }
        return super.remove(id);
    }

    private void checkParent(long parentGroupId, long selfId) throws StorageException {
        if (parentGroupId > 0) {
            Map<Long, Long> parents;
            try (var groups = storage.getObjectsStream(
                    PointGroup.class, new Request(new Columns.Include("id", "parentGroupId")))) {
                parents = groups.collect(Collectors.toMap(PointGroup::getId, PointGroup::getParentGroupId));
            }
            long cursor = parentGroupId;
            while (cursor > 0) {
                if (cursor == selfId) {
                    throw new IllegalArgumentException("Group hierarchy cycle detected");
                }
                Long next = parents.get(cursor);
                if (next == null) {
                    throw new IllegalArgumentException("Parent group not found");
                }
                cursor = next;
            }
        }
    }

}