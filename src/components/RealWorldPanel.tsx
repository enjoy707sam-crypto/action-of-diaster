import { lazy, Suspense, useState } from 'react';
import {
  AlertTriangle,
  CloudRain,
  Compass,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Radio,
  Search,
  Wind,
} from 'lucide-react';
import type { RealWorldData } from '../types/emergency';

const SaferPlaceMap = lazy(() =>
  import('./SaferPlaceMap').then((m) => ({ default: m.SaferPlaceMap }))
);

interface RealWorldPanelProps {
  locationQuery: string;
  onLocationQueryChange: (q: string) => void;
  onFetchByLocation: (query: string) => void;
  onFetchByCoords: (lat: number, lng: number) => void;
  data: RealWorldData | null;
  isLoading: boolean;
  error: string | null;
}

export function RealWorldPanel({
  locationQuery,
  onLocationQueryChange,
  onFetchByLocation,
  onFetchByCoords,
  data,
  isLoading,
  error,
}: RealWorldPanelProps) {
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Geolocation is not supported by this browser. Please enter a city manually.');
      return;
    }
    setGeoStatus('Requesting device coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoStatus(null);
        onFetchByCoords(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        setGeoStatus(`Unable to read GPS location (${err.message}). Enter a location manually below.`);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (locationQuery.trim()) {
      onFetchByLocation(locationQuery.trim());
    }
  };

  const selectedPlace =
    data?.nearbyCandidates.find((p) => p.id === selectedCandidateId) ??
    data?.nearbyCandidates[0] ??
    null;

  return (
    <div className="space-y-8">
      {/* Location Selection Controls */}
      <section className="bg-[#13243A] border border-[#1E3554] rounded-xl p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#00C878] mb-1">
              Live Situational Intelligence
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F8FF]">
              Real-World Emergency &amp; Environmental Feed
            </h1>
            <p className="mt-1.5 text-sm text-[#A8B5C7] leading-relaxed">
              Query verified live meteorological conditions, recent USGS seismic activity within 500 km, and official public emergency advisories for your actual or manually selected location. No simulated events are ever generated here.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
            <div className="flex-1 sm:w-72">
              <label htmlFor="realworld-location" className="sr-only">
                Manual Location
              </label>
              <input
                id="realworld-location"
                type="text"
                value={locationQuery}
                onChange={(e) => onLocationQueryChange(e.target.value)}
                placeholder="Enter city or region (e.g., Chennai)"
                className="w-full h-11 px-3.5 text-sm bg-[#0D1B2A] border border-[#1E3554] rounded-lg text-[#F5F8FF] placeholder-[#6F829C] focus:outline-none focus:ring-2 focus:ring-[#00C878]"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2 px-5 h-11 text-sm font-semibold text-[#07111F] bg-[#00C878] hover:bg-[#22DB90] disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Search className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Check Live Status</span>
            </button>
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2 px-4 h-11 text-sm font-semibold text-[#F5F8FF] bg-[#0D1B2A] hover:bg-[#192D47] border border-[#1E3554] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <Navigation className="w-4 h-4 text-[#00D4FF]" aria-hidden="true" />
              <span>Use My Location</span>
            </button>
          </form>
        </div>

        {geoStatus && <p className="mt-3 text-xs text-[#FFC247] font-medium">{geoStatus}</p>}
      </section>

      {error && (
        <div className="bg-[#FF3B4A]/10 border border-[#FF3B4A]/40 rounded-xl p-5 text-sm text-[#FF8A94]">
          {error}
        </div>
      )}

      {isLoading && (
        <div className="bg-[#13243A] border border-[#1E3554] rounded-xl p-6 space-y-4" aria-busy="true">
          <div className="h-6 w-64 bg-[#0D1B2A] rounded animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 bg-[#0D1B2A] rounded-lg animate-pulse" />
            ))}
          </div>
        </div>
      )}

      {!isLoading && data && (
        <>
          {/* Live Overview Banner & Metrics */}
          <section id="overview" className="bg-[#13243A] border border-[#1E3554] rounded-xl p-5 sm:p-7">
            <div className="pb-4 border-b border-[#1E3554] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#A8B5C7] font-mono-tabular mb-1">
                  <span>{data.resolvedLocation.geocodeSource}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {data.resolvedLocation.lat.toFixed(4)}°, {data.resolvedLocation.lng.toFixed(4)}°
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Retrieved {new Date(data.retrievedAt).toLocaleString()}</span>
                </div>
                <h2 className="font-display text-2xl font-bold text-[#F5F8FF]">
                  {data.resolvedLocation.displayName}
                </h2>
              </div>

              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0D1B2A] border border-[#00C878]/40 text-[#F5F8FF] text-xs font-semibold shrink-0">
                <Radio className="w-4 h-4 text-[#00C878]" aria-hidden="true" />
                <span>
                  {data.officialAdvisories.activeAlertDetected
                    ? 'Active Public Advisory Reported'
                    : 'No Active Emergency Alerts Detected'}
                </span>
              </div>
            </div>

            {/* 3-Column Live Data Grid */}
            <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Live Weather Observation */}
              <div className="lg:col-span-4 p-4 bg-[#0D1B2A] border border-[#1E3554] rounded-lg">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-[#F5F8FF]">Current Weather</h3>
                  <CloudRain className="w-4 h-4 text-[#00D4FF]" aria-hidden="true" />
                </div>
                <p className="text-lg font-bold text-[#F5F8FF]">{data.weather.summary}</p>
                <div className="mt-3 space-y-1.5 text-xs text-[#A8B5C7] font-mono-tabular">
                  <div className="flex justify-between">
                    <span>Temperature</span>
                    <span className="font-semibold text-[#F5F8FF]">
                      {data.weather.temperatureC !== null ? `${data.weather.temperatureC} °C` : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Wind Speed / Gusts</span>
                    <span className="font-semibold text-[#F5F8FF]">
                      {data.weather.windSpeedKmh !== null
                        ? `${data.weather.windSpeedKmh} / ${data.weather.windGustsKmh ?? '--'} km/h`
                        : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Precipitation</span>
                    <span className="font-semibold text-[#F5F8FF]">
                      {data.weather.precipitationMm !== null ? `${data.weather.precipitationMm} mm` : 'N/A'}
                    </span>
                  </div>
                </div>
                <p className="mt-3 pt-2.5 border-t border-[#1E3554] text-[11px] text-[#A8B5C7] font-mono-tabular">
                  {data.weather.source} · Observed {data.weather.observedAt ?? 'Timestamp unavailable'}
                </p>
              </div>

              {/* Official Public Advisories */}
              <div className="lg:col-span-8 p-4 bg-[#0D1B2A] border border-[#1E3554] rounded-lg flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-bold text-[#F5F8FF]">
                      Official Emergency &amp; Meteorological Advisories
                    </h3>
                    <Wind className="w-4 h-4 text-[#00D4FF]" aria-hidden="true" />
                  </div>
                  <p className="text-sm text-[#F5F8FF]/90 leading-relaxed whitespace-pre-line">
                    {data.officialAdvisories.summary}
                  </p>
                  {data.officialAdvisories.sources.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-[#1E3554]">
                      <p className="text-xs font-semibold text-[#F5F8FF] mb-1.5">
                        Verified Reference Sources:
                      </p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                        {data.officialAdvisories.sources.map((src) => (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#00D4FF] hover:underline"
                          >
                            <span className="truncate max-w-[240px]">{src.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <p className="mt-3 pt-2.5 border-t border-[#1E3554] text-[11px] text-[#A8B5C7] font-mono-tabular">
                  Retrieved {new Date(data.officialAdvisories.retrievedAt).toLocaleString()}
                </p>
              </div>
            </div>

            {/* USGS Seismic Activity Table */}
            <div className="mt-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                <h3 className="text-base font-bold text-[#F5F8FF]">
                  Recent Seismic Activity (USGS · Past {data.earthquakes.windowDays} Days · Within {data.earthquakes.radiusKm} km)
                </h3>
                <span className="text-xs text-[#A8B5C7] font-mono-tabular">
                  {data.earthquakes.source}
                </span>
              </div>

              {data.earthquakes.events.length === 0 ? (
                <div className="p-4 bg-[#0D1B2A] border border-[#1E3554] rounded-lg text-sm text-[#A8B5C7]">
                  No M2.5+ earthquakes were recorded by USGS within {data.earthquakes.radiusKm} km of this location over the past {data.earthquakes.windowDays} days.
                </div>
              ) : (
                <div className="overflow-x-auto border border-[#1E3554] rounded-lg">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#0D1B2A] border-b border-[#1E3554] text-xs font-semibold text-[#A8B5C7]">
                        <th className="py-2.5 px-4">Magnitude</th>
                        <th className="py-2.5 px-4">Location / Region</th>
                        <th className="py-2.5 px-4">Distance</th>
                        <th className="py-2.5 px-4">Depth</th>
                        <th className="py-2.5 px-4">UTC Timestamp</th>
                        <th className="py-2.5 px-4">Source</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E3554]">
                      {data.earthquakes.events.map((eq) => (
                        <tr key={eq.id} className="hover:bg-[#0D1B2A]/60">
                          <td className="py-2.5 px-4 font-mono-tabular font-bold text-[#FFC247]">
                            M {eq.magnitude !== null ? eq.magnitude.toFixed(1) : 'N/A'}
                          </td>
                          <td className="py-2.5 px-4 text-[#F5F8FF]">{eq.place}</td>
                          <td className="py-2.5 px-4 font-mono-tabular text-xs text-[#A8B5C7]">
                            {eq.distanceKm.toFixed(1)} km
                          </td>
                          <td className="py-2.5 px-4 font-mono-tabular text-xs text-[#A8B5C7]">
                            {eq.depthKm !== null ? `${eq.depthKm} km` : 'N/A'}
                          </td>
                          <td className="py-2.5 px-4 font-mono-tabular text-xs text-[#A8B5C7]">
                            {new Date(eq.timeUtc).toISOString().replace('T', ' ').slice(0, 19)} UTC
                          </td>
                          <td className="py-2.5 px-4">
                            <a
                              href={eq.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#00D4FF] hover:underline"
                            >
                              <span>USGS</span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          {/* Real-World Guidance & Safer Places Map */}
          <section id="risk-decisions" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#13243A] border border-[#1E3554] rounded-xl p-5 sm:p-6">
              <h2 className="font-display text-lg font-bold text-[#F5F8FF] mb-3">
                Real-World Preparedness Actions
              </h2>
              <ul className="space-y-2.5 text-sm text-[#A8B5C7] leading-relaxed">
                {data.safetyGuidance.immediateGuidance.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Compass className="w-4 h-4 text-[#00C878] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-[#FF3B4A]/10 border border-[#FF3B4A]/40 rounded-xl p-5 sm:p-6">
              <h2 className="font-display text-lg font-bold text-[#F5F8FF] mb-3">
                Actions to Avoid
              </h2>
              <ul className="space-y-2.5 text-sm text-[#F5F8FF]/90 leading-relaxed">
                {data.safetyGuidance.doNotDo.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#FF3B4A] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section id="evidence-map" className="bg-[#13243A] border border-[#1E3554] rounded-xl p-5 sm:p-7">
            <div className="pb-4 border-b border-[#1E3554]">
              <h2 className="font-display text-2xl font-bold text-[#F5F8FF]">
                FIND A SAFER PLACE (Live OpenStreetMap Reference)
              </h2>
              <p className="mt-1 text-xs text-[#A8B5C7]">
                Showing real public infrastructure within 3.5 km. Suitability depends on the active hazard—always verify official municipal relief camp announcements.
              </p>
            </div>
            <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7">
                <Suspense
                  fallback={
                    <div className="h-[380px] sm:h-[420px] rounded-lg border border-[#1E3554] bg-[#0D1B2A] animate-pulse" />
                  }
                >
                  <SaferPlaceMap
                    centerLat={data.resolvedLocation.lat}
                    centerLng={data.resolvedLocation.lng}
                    locationLabel={data.resolvedLocation.displayName}
                    candidates={data.nearbyCandidates}
                    selectedCandidateId={selectedPlace?.id ?? null}
                    onSelectCandidate={(id) => setSelectedCandidateId(id)}
                  />
                </Suspense>
              </div>
              <div className="lg:col-span-5">
                {data.nearbyCandidates.length === 0 ? (
                  <div className="p-5 border border-dashed border-[#1E3554] rounded-lg text-xs text-[#A8B5C7]">
                    No nearby OpenStreetMap facility records returned in this radius right now.
                  </div>
                ) : (
                  <div className="border border-[#1E3554] rounded-lg divide-y divide-[#1E3554] max-h-[420px] overflow-y-auto">
                    {data.nearbyCandidates.map((place) => {
                      const isSelected = selectedPlace?.id === place.id;
                      return (
                        <button
                          key={place.id}
                          type="button"
                          onClick={() => setSelectedCandidateId(place.id)}
                          className={`w-full text-left p-4 transition-colors cursor-pointer ${
                            isSelected ? 'bg-[#00C878]/15' : 'bg-[#0D1B2A] hover:bg-[#172A44]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-sm font-semibold text-[#F5F8FF]">
                              <MapPin className="w-3.5 h-3.5 text-[#00C878] shrink-0" aria-hidden="true" />
                              <span>{place.name}</span>
                            </div>
                            <span className="text-xs font-semibold text-[#00D4FF] shrink-0">
                              {place.suitabilityStatus}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#A8B5C7] font-mono-tabular">
                            {place.category} · {place.distanceKm.toFixed(2)} km
                          </p>
                          <p className="mt-1.5 text-xs text-[#A8B5C7] leading-relaxed">
                            {place.suitabilityExplanation}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
