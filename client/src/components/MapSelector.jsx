import { useEffect, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import { Crosshair, MapPin } from 'lucide-react';

// Fix Vite asset bundling for Leaflet default marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow
});

const DEFAULT_CENTER = [12.9716, 77.5946]; // Bengaluru default fallback

function RecenterMap({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center && center[0] != null && center[1] != null) {
      map.setView(center, map.getZoom());
    }
  }, [center, map]);
  return null;
}

function ClickHandler({ onSelect }) {
  useMapEvents({
    click(e) {
      onSelect({
        latitude: Number(e.latlng.lat.toFixed(6)),
        longitude: Number(e.latlng.lng.toFixed(6))
      });
    }
  });
  return null;
}

export default function MapSelector({
  latitude,
  longitude,
  onChange,
  readOnly = false,
  markers = [],
  height = 'h-64'
}) {
  const [gpsStatus, setGpsStatus] = useState('');

  const hasCoords = latitude != null && longitude != null && latitude !== '' && longitude !== '';
  const center = hasCoords
    ? [Number(latitude), Number(longitude)]
    : markers.length > 0 && markers[0].location?.latitude != null
    ? [markers[0].location.latitude, markers[0].location.longitude]
    : DEFAULT_CENTER;

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation is not supported by your browser. Click on the map instead.');
      return;
    }

    setGpsStatus('Requesting location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onChange?.({ latitude: lat, longitude: lng });
        setGpsStatus(`Location captured (${lat}, ${lng})`);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsStatus('GPS permission denied. You can click directly on the map to set the pin.');
        } else {
          setGpsStatus('Unable to detect GPS coordinates. Please click on the map manually.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-2.5">
      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <MapPin className="w-4 h-4 text-blue-600" />
            <span>
              {hasCoords
                ? `Selected pin: ${latitude}, ${longitude}`
                : 'Optional: Click on the map or use GPS to mark exact problem coordinates.'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {hasCoords && (
              <button
                type="button"
                onClick={() => onChange?.({ latitude: null, longitude: null })}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Clear Pin
              </button>
            )}
            <button
              type="button"
              onClick={handleUseGps}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100"
            >
              <Crosshair className="w-3.5 h-3.5" />
              Use My GPS Location
            </button>
          </div>
        </div>
      )}

      {gpsStatus && <p className="text-xs text-slate-600">{gpsStatus}</p>}

      <div className={`w-full ${height} rounded-xl overflow-hidden border border-slate-300`}>
        <MapContainer center={center} zoom={13} className="w-full h-full">
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <RecenterMap center={center} />
          {!readOnly && onChange && <ClickHandler onSelect={onChange} />}

          {hasCoords && (
            <Marker position={[Number(latitude), Number(longitude)]}>
              <Popup>Reported Location ({latitude}, {longitude})</Popup>
            </Marker>
          )}

          {markers
            .filter((m) => m.location?.latitude != null && m.location?.longitude != null)
            .map((m) => (
              <Marker
                key={m._id || m.complaintId}
                position={[m.location.latitude, m.location.longitude]}
              >
                <Popup>
                  <div className="text-xs space-y-1">
                    <p className="font-bold">{m.complaintId}</p>
                    <p>{m.title}</p>
                    <p className="text-slate-500">
                      {m.area}, {m.city} ({m.status})
                    </p>
                  </div>
                </Popup>
              </Marker>
            ))}
        </MapContainer>
      </div>
    </div>
  );
}
