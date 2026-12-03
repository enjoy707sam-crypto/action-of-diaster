import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { SaferPlaceCandidate } from '../types/emergency';

interface SaferPlaceMapProps {
  centerLat: number;
  centerLng: number;
  locationLabel: string;
  candidates: SaferPlaceCandidate[];
  selectedCandidateId: string | null;
  onSelectCandidate: (id: string) => void;
}

function getMarkerColor(category: SaferPlaceCandidate['category']): string {
  switch (category) {
    case 'Open Space / Park':
      return '#00C878'; // emerald
    case 'Hospital / Medical':
      return '#FF3B4A'; // critical red
    case 'Community / Civic Facility':
      return '#168BFF'; // electric blue
  }
}

function createPinIcon(color: string, active: boolean): L.DivIcon {
  const size = active ? 18 : 14;
  const ring = active ? '0 0 0 4px rgba(0, 212, 255, 0.35)' : '0 1px 4px rgba(0,0,0,0.6)';
  return L.divIcon({
    className: 'situation-map-pin',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2.5px solid #F5F8FF;box-shadow:${ring};"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function createCenterIcon(): L.DivIcon {
  return L.divIcon({
    className: 'situation-center-pin',
    html: `<div style="width:16px;height:16px;border-radius:3px;transform:rotate(45deg);background:#00D4FF;border:2.5px solid #07111F;box-shadow:0 2px 6px rgba(0,0,0,0.65);"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

export function SaferPlaceMap({
  centerLat,
  centerLng,
  locationLabel,
  candidates,
  selectedCandidateId,
  onSelectCandidate,
}: SaferPlaceMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const map = L.map(containerRef.current, {
      center: [centerLat, centerLng],
      zoom: 13,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    map.setView([centerLat, centerLng], 13, { animate: true });

    L.circle([centerLat, centerLng], {
      radius: 2500,
      color: '#168BFF',
      weight: 1.5,
      dashArray: '4 4',
      fillColor: '#168BFF',
      fillOpacity: 0.08,
    }).addTo(group);

    L.marker([centerLat, centerLng], { icon: createCenterIcon() })
      .bindPopup(`<strong style="color:#F5F8FF">Reference Location</strong><br/><span style="color:#A8B5C7">${locationLabel}</span>`)
      .addTo(group);

    for (const place of candidates) {
      const isSelected = place.id === selectedCandidateId;
      const color = getMarkerColor(place.category);
      const marker = L.marker([place.lat, place.lng], {
        icon: createPinIcon(color, isSelected),
      });

      marker.bindPopup(
        `<div style="min-width:190px;font-size:12px;line-height:1.45;color:#F5F8FF">
          <strong>${place.name}</strong><br/>
          <span style="color:#A8B5C7">${place.category} &middot; ${place.distanceKm.toFixed(2)} km</span><br/>
          <span style="font-weight:600;color:#00D4FF">${place.suitabilityStatus}</span>
        </div>`
      );

      marker.on('click', () => {
        onSelectCandidate(place.id);
      });

      marker.addTo(group);
      if (isSelected) {
        marker.openPopup();
      }
    }
  }, [centerLat, centerLng, locationLabel, candidates, selectedCandidateId, onSelectCandidate]);

  return (
    <div className="relative w-full h-[380px] sm:h-[420px] rounded-lg overflow-hidden border border-[#1E3554] bg-[#0D1B2A]">
      <div ref={containerRef} className="w-full h-full" aria-label="Interactive safer locations map" />
    </div>
  );
}
