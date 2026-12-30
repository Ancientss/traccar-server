package org.traccar.reports;

import org.junit.jupiter.api.Test;
import org.traccar.config.Config;
import org.traccar.model.Device;
import org.traccar.model.Point;
import org.traccar.model.Position;
import org.traccar.storage.Storage;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.TimeZone;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

public class KmlExportProviderTest {

    @Test
    public void testGenerateOutput() throws Exception {
        Storage storage = mock(Storage.class);

        Device device = new Device();
        device.setName("A & B <test>");
        when(storage.getObject(eq(Device.class), any())).thenReturn(device);

        Position position = new Position();
        position.setLatitude(10.5);
        position.setLongitude(20.25);
        position.setAltitude(30.75);
        when(storage.getObjectsStream(eq(Position.class), any())).thenReturn(Stream.of(position));

        ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
        Date from = new Date(0);
        Date to = new Date(60_000);
        TimeZone defaultTimeZone = TimeZone.getDefault();
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
        try {
            new KmlExportProvider(mock(Config.class), storage).generate(outputStream, 1, 1, 0, from, to);
        } finally {
            TimeZone.setDefault(defaultTimeZone);
        }

        String result = outputStream.toString(StandardCharsets.UTF_8);
        String expected = "<?xml version='1.0' encoding='UTF-8'?>"
                + "<kml xmlns=\"http://www.opengis.net/kml/2.2\">"
                + "<Document>"
                + "<name>A &amp; B &lt;test></name>"
                + "<Placemark>"
                + "<name>1970-01-01 00:00 - 1970-01-01 00:01</name>"
                + "<LineString>"
                + "<extrude>1</extrude>"
                + "<tessellate>1</tessellate>"
                + "<altitudeMode>absolute</altitudeMode>"
                + "<coordinates>20.250000,10.500000,30.750000</coordinates>"
                + "</LineString>"
                + "</Placemark>"
                + "</Document>"
                + "</kml>";

        assertEquals(expected, result);
    }

    @Test
    public void testGeneratePlainPoint() throws Exception {
        Storage storage = mock(Storage.class);

        Point point = new Point();
        point.setId(1);
        point.setName("Test");
        point.setLatitude(10.5);
        point.setLongitude(20.25);
        when(storage.getObjectsStream(eq(Point.class), any())).thenReturn(Stream.of(point));

        ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
        TimeZone defaultTimeZone = TimeZone.getDefault();
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
        try {
            new KmlExportProvider(mock(Config.class), storage).generatePoints(outputStream, 1);
        } finally {
            TimeZone.setDefault(defaultTimeZone);
        }

        String result = outputStream.toString(StandardCharsets.UTF_8);
        String expected = "<?xml version='1.0' encoding='UTF-8'?>"
                + "<kml xmlns=\"http://www.opengis.net/kml/2.2\">"
                + "<Document>"
                + "<Placemark id=\"point-1\">"
                + "<name>Test</name>"
                + "<Point><coordinates>20.25,10.5</coordinates></Point>"
                + "</Placemark>"
                + "</Document>"
                + "</kml>";

        assertEquals(expected, result);
    }

    @Test
    public void testGenerateLineStringPoint() throws Exception {
        Storage storage = mock(Storage.class);

        Point point = new Point();
        point.setId(1);
        point.setName("Test");
        point.setLatitude(10.5);
        point.setLongitude(20.25);
        point.setArea("LINESTRING (10.5 20.25, 11.5 21.25)");
        point.set("color", "#ff0000");
        point.set("mapLineWidth", 2.0);
        point.set("mapLineOpacity", 0.5);
        when(storage.getObjectsStream(eq(Point.class), any())).thenReturn(Stream.of(point));

        ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
        TimeZone defaultTimeZone = TimeZone.getDefault();
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
        try {
            new KmlExportProvider(mock(Config.class), storage).generatePoints(outputStream, 1);
        } finally {
            TimeZone.setDefault(defaultTimeZone);
        }

        String result = outputStream.toString(StandardCharsets.UTF_8);
        String expected = "<?xml version='1.0' encoding='UTF-8'?>"
                + "<kml xmlns=\"http://www.opengis.net/kml/2.2\">"
                + "<Document>"
                + "<Placemark id=\"point-1\">"
                + "<name>Test</name>"
                + "<LineString><coordinates>20.25,10.5 21.25,11.5</coordinates></LineString>"
                + "<ExtendedData>"
                + "<Data name=\"stroke\"><value>#ff0000</value></Data>"
                + "<Data name=\"stroke-width\"><value>2.0</value></Data>"
                + "<Data name=\"stroke-opacity\"><value>0.5</value></Data>"
                + "</ExtendedData>"
                + "</Placemark>"
                + "</Document>"
                + "</kml>";

        assertEquals(expected, result);
    }

    @Test
    public void testGeneratePolygonPoint() throws Exception {
        Storage storage = mock(Storage.class);

        Point point = new Point();
        point.setId(1);
        point.setName("Test");
        point.setLatitude(10.5);
        point.setLongitude(20.25);
        point.setArea("POLYGON ((10.5 20.25, 10.6 20.35, 10.7 20.45))");
        point.set("color", "#ff0000");
        when(storage.getObjectsStream(eq(Point.class), any())).thenReturn(Stream.of(point));

        ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
        TimeZone defaultTimeZone = TimeZone.getDefault();
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
        try {
            new KmlExportProvider(mock(Config.class), storage).generatePoints(outputStream, 1);
        } finally {
            TimeZone.setDefault(defaultTimeZone);
        }

        String result = outputStream.toString(StandardCharsets.UTF_8);
        String expected = "<?xml version='1.0' encoding='UTF-8'?>"
                + "<kml xmlns=\"http://www.opengis.net/kml/2.2\">"
                + "<Document>"
                + "<Placemark id=\"point-1\">"
                + "<name>Test</name>"
                + "<Polygon><outerBoundaryIs><LinearRing>"
                + "<coordinates>20.25,10.5 20.35,10.6 20.45,10.7</coordinates>"
                + "</LinearRing></outerBoundaryIs></Polygon>"
                + "<ExtendedData>"
                + "<Data name=\"fill\"><value>#ff0000</value></Data>"
                + "<Data name=\"stroke\"><value>#ff0000</value></Data>"
                + "</ExtendedData>"
                + "</Placemark>"
                + "</Document>"
                + "</kml>";

        assertEquals(expected, result);
    }
}
