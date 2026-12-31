/*
 * Copyright 2022 - 2026 Anton Tananaev (anton@traccar.org)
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
package org.traccar.reports;

import org.traccar.config.Config;
import org.traccar.config.Keys;
import org.traccar.geofence.GeofenceGeometry;
import org.traccar.geofence.GeofencePolygon;
import org.traccar.geofence.GeofencePolyline;
import org.traccar.helper.model.PositionUtil;
import org.traccar.model.Device;
import org.traccar.model.Geofence;
import org.traccar.model.Point;
import org.traccar.model.Position;
import org.traccar.model.User;
import org.traccar.storage.Storage;
import org.traccar.storage.StorageException;
import org.traccar.storage.query.Columns;
import org.traccar.storage.query.Condition;
import org.traccar.storage.query.Request;

import jakarta.inject.Inject;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.ParseException;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Date;
import java.util.List;
import java.util.stream.Stream;
import javax.xml.stream.XMLOutputFactory;
import javax.xml.stream.XMLStreamException;
import javax.xml.stream.XMLStreamWriter;

public class KmlExportProvider {

    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter
            .ofPattern("yyyy-MM-dd HH:mm").withZone(ZoneId.systemDefault());

    private final Config config;
    private final Storage storage;

    @Inject
    public KmlExportProvider(Config config, Storage storage) {
        this.config = config;
        this.storage = storage;
    }

    public void generate(
            OutputStream outputStream, long userId, long deviceId, long geofenceId, Date from, Date to)
            throws StorageException, XMLStreamException {

        var device = storage.getObject(Device.class, new Request(
                new Columns.All(), new Condition.Equals("id", deviceId)));

        Geofence geofence = geofenceId == 0 ? null : storage.getObject(Geofence.class, new Request(
                new Columns.All(), new Condition.And(
                        new Condition.Equals("id", geofenceId),
                        new Condition.Permission(User.class, userId, Geofence.class))));

        XMLStreamWriter writer = XMLOutputFactory.newFactory()
                .createXMLStreamWriter(outputStream, StandardCharsets.UTF_8.name());

        writer.writeStartDocument(StandardCharsets.UTF_8.name(), "1.0");
        writer.writeStartElement("kml");
        writer.writeDefaultNamespace("http://www.opengis.net/kml/2.2");
        writer.writeStartElement("Document");
        writer.writeStartElement("name");
        writer.writeCharacters(device.getName());
        writer.writeEndElement();
        writer.writeStartElement("Placemark");
        writer.writeStartElement("name");
        writer.writeCharacters(DATE_FORMAT.format(from.toInstant()) + " - " + DATE_FORMAT.format(to.toInstant()));
        writer.writeEndElement();
        writer.writeStartElement("LineString");
        writer.writeStartElement("extrude");
        writer.writeCharacters("1");
        writer.writeEndElement();
        writer.writeStartElement("tessellate");
        writer.writeCharacters("1");
        writer.writeEndElement();
        writer.writeStartElement("altitudeMode");
        writer.writeCharacters("absolute");
        writer.writeEndElement();
        writer.writeStartElement("coordinates");
        try (Stream<Position> positions = PositionUtil.getPositionsStream(
                storage, deviceId, from, to, config.getInteger(Keys.REPORT_MAX_POSITIONS), 0)
                .filter(position -> geofenceId == 0 || geofence != null && geofence.containsPosition(position))) {
            String separator = "";
            for (var iterator = positions.iterator(); iterator.hasNext();) {
                Position position = iterator.next();
                writer.writeCharacters(separator + String.format(
                        "%f,%f,%f", position.getLongitude(), position.getLatitude(), position.getAltitude()));
                separator = " ";
            }
        }
        writer.writeEndElement();
        writer.writeEndElement();
        writer.writeEndElement();
        writer.writeEndElement();
        writer.writeEndElement();
        writer.writeEndDocument();
        writer.flush();
        writer.close();
    }

    public void generatePoints(OutputStream outputStream, long userId)
            throws StorageException, XMLStreamException {
        XMLStreamWriter writer = XMLOutputFactory.newFactory()
                .createXMLStreamWriter(outputStream, StandardCharsets.UTF_8.name());

        writer.writeStartDocument(StandardCharsets.UTF_8.name(), "1.0");
        writer.writeStartElement("kml");
        writer.writeDefaultNamespace("http://www.opengis.net/kml/2.2");
        writer.writeStartElement("Document");
        try (Stream<Point> points = storage.getObjectsStream(Point.class, new Request(
                new Columns.All(), new Condition.Permission(User.class, userId, Point.class)))) {
            for (var iterator = points.iterator(); iterator.hasNext();) {
                Point point = iterator.next();
                writer.writeStartElement("Placemark");
                writer.writeAttribute("id", "point-" + point.getId());
                writer.writeStartElement("name");
                writer.writeCharacters(point.getName());
                writer.writeEndElement();
                if (point.getDescription() != null) {
                    writer.writeStartElement("description");
                    writer.writeCharacters(point.getDescription());
                    writer.writeEndElement();
                }
                String area = point.getArea();
                if (area != null && area.startsWith("LINESTRING")) {
                    writeLineGeometry(writer, point, area);
                } else if (area != null && area.startsWith("POLYGON")) {
                    writePolygonGeometry(writer, point, area);
                } else {
                    writePointGeometry(writer, point);
                }
                writer.writeEndElement();
            }
        }
        writer.writeEndElement();
        writer.writeEndElement();
        writer.writeEndDocument();
        writer.flush();
        writer.close();
    }

    private void writePointGeometry(XMLStreamWriter writer, Point point) throws XMLStreamException {
        writer.writeStartElement("Point");
        writer.writeStartElement("coordinates");
        writer.writeCharacters(point.getLongitude() + "," + point.getLatitude());
        writer.writeEndElement();
        writer.writeEndElement();

        String color = point.getString("color");
        if (color != null || !point.getVisible()) {
            writer.writeStartElement("ExtendedData");
            if (color != null) {
                writeData(writer, "icon-color", color);
            }
            if (!point.getVisible()) {
                writeData(writer, "hidden", "true");
            }
            writer.writeEndElement();
        }
    }

    private void writeLineGeometry(XMLStreamWriter writer, Point point, String area) throws XMLStreamException {
        List<GeofenceGeometry.Coordinate> coordinates;
        try {
            coordinates = GeofencePolyline.fromWkt(area);
        } catch (ParseException e) {
            throw new RuntimeException(e);
        }

        writer.writeStartElement("LineString");
        writer.writeStartElement("coordinates");
        writer.writeCharacters(formatCoordinates(coordinates));
        writer.writeEndElement();
        writer.writeEndElement();

        writeStyle(writer, point, false);
    }

    private void writePolygonGeometry(XMLStreamWriter writer, Point point, String area) throws XMLStreamException {
        List<GeofenceGeometry.Coordinate> coordinates;
        try {
            coordinates = GeofencePolygon.fromWkt(area);
        } catch (ParseException e) {
            throw new RuntimeException(e);
        }

        writer.writeStartElement("Polygon");
        writer.writeStartElement("outerBoundaryIs");
        writer.writeStartElement("LinearRing");
        writer.writeStartElement("coordinates");
        writer.writeCharacters(formatCoordinates(coordinates));
        writer.writeEndElement();
        writer.writeEndElement();
        writer.writeEndElement();
        writer.writeEndElement();

        writeStyle(writer, point, true);
    }

    private String formatCoordinates(List<GeofenceGeometry.Coordinate> coordinates) {
        StringBuilder buf = new StringBuilder();
        for (var coordinate : coordinates) {
            if (!buf.isEmpty()) {
                buf.append(" ");
            }
            buf.append(coordinate.lon()).append(",").append(coordinate.lat());
        }
        return buf.toString();
    }

    private void writeStyle(XMLStreamWriter writer, Point point, boolean polygon) throws XMLStreamException {
        String color = point.getString("color");
        boolean hasWidth = point.hasAttribute("mapLineWidth");
        boolean hasOpacity = point.hasAttribute("mapLineOpacity");
        if (color == null && !hasWidth && !hasOpacity && point.getVisible()) {
            return;
        }
        writer.writeStartElement("ExtendedData");
        if (color != null) {
            if (polygon) {
                writeData(writer, "fill", color);
            }
            writeData(writer, "stroke", color);
        }
        if (hasWidth) {
            writeData(writer, "stroke-width", String.valueOf(point.getAttributes().get("mapLineWidth")));
        }
        if (hasOpacity) {
            writeData(writer, "stroke-opacity", String.valueOf(point.getAttributes().get("mapLineOpacity")));
        }
        if (!point.getVisible()) {
            writeData(writer, "hidden", "true");
        }
        writer.writeEndElement();
    }

    private void writeData(XMLStreamWriter writer, String name, String value) throws XMLStreamException {
        writer.writeStartElement("Data");
        writer.writeAttribute("name", name);
        writer.writeStartElement("value");
        writer.writeCharacters(value);
        writer.writeEndElement();
        writer.writeEndElement();
    }

}
