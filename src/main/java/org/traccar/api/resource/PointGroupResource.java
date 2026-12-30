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
import java.util.List;
import java.util.Map;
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
        return super.add(entity);
    }

    @Override
    @Path("{id}")
    @PUT
    public Response update(PointGroup entity) throws Exception {
        checkParent(entity.getParentGroupId(), entity.getId());
        return super.update(entity);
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