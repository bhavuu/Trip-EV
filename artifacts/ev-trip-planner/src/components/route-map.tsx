import { useEffect } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { TripPlan, RoutePoint } from '@workspace/api-client-react';

// Fix Leaflet's default icon path issues
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Custom icons for different marker types
const createCustomIcon = (color: string) => {
  return L.divIcon({
    className: 'custom-icon',
    html: `<div style="background-color: ${color}; width: 16px; height: 16px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
    popupAnchor: [0, -8],
  });
};

const startIcon = createCustomIcon('#22c55e'); // Green
const destIcon = createCustomIcon('#ef4444'); // Red
const chargeIcon = createCustomIcon('#0ea5e9'); // Cyan/Blue

interface RouteMapProps {
  plan: TripPlan;
}

function MapBoundsUpdater({ points }: { points: RoutePoint[] }) {
  const map = useMap();

  useEffect(() => {
    if (points.length > 0) {
      const bounds = L.latLngBounds(points.map(p => [p.lat, p.lng]));
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [map, points]);

  return null;
}

export function RouteMap({ plan }: RouteMapProps) {
  const polylinePositions: [number, number][] = plan.routePolyline.map(p => [p.lat, p.lng]);
  const startPoint = polylinePositions[0];
  const endPoint = polylinePositions[polylinePositions.length - 1];

  return (
    <div className="h-[400px] w-full rounded-xl overflow-hidden border border-border bg-muted/30 relative z-0">
      <MapContainer
        center={startPoint || [39.8283, -98.5795]}
        zoom={4}
        scrollWheelZoom={true}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        
        {polylinePositions.length > 0 && (
          <Polyline 
            positions={polylinePositions} 
            pathOptions={{ color: '#0ea5e9', weight: 5, opacity: 0.8 }} 
          />
        )}

        {startPoint && (
          <Marker position={startPoint} icon={startIcon}>
            <Popup>
              <div className="font-semibold font-sans">Start Location</div>
            </Popup>
          </Marker>
        )}

        {endPoint && (
          <Marker position={endPoint} icon={destIcon}>
            <Popup>
              <div className="font-semibold font-sans">Destination</div>
            </Popup>
          </Marker>
        )}

        {plan.chargingStops.map((stop, i) => (
          <Marker 
            key={`stop-${stop.sequenceNumber}-${i}`} 
            position={[stop.lat, stop.lng]} 
            icon={chargeIcon}
          >
            <Popup>
              <div className="font-sans">
                <div className="font-semibold">{stop.stationName}</div>
                <div className="text-xs text-muted-foreground mt-1">
                  Arrive: {stop.arrivalBatteryPercent}% &rarr; Depart: {stop.departBatteryPercent}%
                </div>
                <div className="text-xs text-muted-foreground">
                  Charge for {stop.chargeDurationMinutes} mins
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

        <MapBoundsUpdater points={plan.routePolyline} />
      </MapContainer>
    </div>
  );
}
