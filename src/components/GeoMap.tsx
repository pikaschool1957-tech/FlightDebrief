import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, Maximize2, Layers, ChevronDown, ChevronUp } from 'lucide-react';
import type { ObjectInstantState, ObjectTrack, UnitConfig } from '../types/telemetry';
import { formatCoord, formatHeight } from '../utils/units';

type MapStyle = 'dark' | 'standard' | 'terrain';
type TrailWindow = '30s' | '2m' | 'full' | 'off';

interface GeoMapProps {
  tracks: ObjectTrack[];
  objectStates: ObjectInstantState[];
  selectedObjectId: string | null;
  onSelectObject: (objectId: string) => void;
  currentTimeMs: number;
  units: UnitConfig;
  fitTrigger: number;
}

const TILE_CONFIG: Record<MapStyle, { url: string; attribution: string; darkFilter: boolean }> = {
  dark: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    darkFilter: true,
  },
  standard: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    darkFilter: false,
  },
  terrain: {
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors, SRTM | Map style: &copy; OpenTopoMap',
    darkFilter: false,
  },
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createObjectIcon(state: ObjectInstantState, isSelected: boolean, units: UnitConfig): L.DivIcon {
  const { yawDeg, heightM } = state.sample;
  const hasWarn = state.warnings.length > 0;
  const ringColor = hasWarn ? '#F59E0B' : state.color;
  const opacity = state.lifecycle === 'active' ? '1' : '0.55';
  const heightLabel = `${formatHeight(heightM, units.height)}${units.height}`;
  const safeId = escapeHtml(state.objectId);
  const strokeW = isSelected ? 2 : 1.2;

  const html = `
    <div style="position:relative; width:44px; height:44px; opacity:${opacity}; transform:translate(-22px,-22px); cursor:pointer;">
      ${
        isSelected
          ? `<div style="position:absolute; inset:4px; border-radius:9999px; border:1.5px solid ${ringColor}; opacity:0.85;"></div>`
          : ''
      }
      <svg width="44" height="44" viewBox="0 0 44 44" style="transform:rotate(${yawDeg.toFixed(1)}deg); display:block;">
        <path
          d="M22 6 L28 28 L22 23.5 L16 28 Z"
          fill="${hasWarn ? '#F59E0B' : state.color}"
          stroke="#070B11"
          stroke-width="${strokeW}"
          stroke-linejoin="round"
        />
        <line x1="22" y1="2" x2="22" y2="6" stroke="${ringColor}" stroke-width="1.5" stroke-linecap="round"/>
      </svg>
      <div style="
        position:absolute;
        left:40px;
        top:6px;
        white-space:nowrap;
        background:rgba(7,11,17,0.88);
        border:1px solid ${isSelected ? ringColor : 'rgba(51,65,85,0.8)'};
        border-radius:3px;
        padding:1px 5px;
        font-family:'IBM Plex Mono', monospace;
        font-size:10px;
        line-height:1.35;
        color:#E2E8F0;
        pointer-events:none;
      ">
        <span style="font-weight:600; color:${isSelected ? '#FFFFFF' : state.color};">${safeId}</span>
        <span style="color:#64748B; margin:0 3px;">·</span>
        <span style="font-variant-numeric:tabular-nums;">${escapeHtml(heightLabel)}</span>
      </div>
    </div>
  `;

  return L.divIcon({
    className: 'attitude-marker-icon',
    html,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function GeoMap({
  tracks,
  objectStates,
  selectedObjectId,
  onSelectObject,
  currentTimeMs,
  units,
  fitTrigger,
}: GeoMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const fullPolylinesRef = useRef<Map<string, L.Polyline>>(new Map());
  const activePolylinesRef = useRef<Map<string, L.Polyline>>(new Map());
  const onSelectRef = useRef(onSelectObject);
  onSelectRef.current = onSelectObject;

  const [mapStyle, setMapStyle] = useState<MapStyle>('dark');
  const [trailWindow, setTrailWindow] = useState<TrailWindow>('full');
  const [followSelected, setFollowSelected] = useState(false);
  const [listOpen, setListOpen] = useState(true);
  const [cursorCoords, setCursorCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [tileErrorCount, setTileErrorCount] = useState(0);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [51.5055, -0.125],
      zoom: 13,
      zoomControl: false,
      preferCanvas: true,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      setCursorCoords({ lat: e.latlng.lat, lon: e.latlng.lng });
    });
    map.on('mouseout', () => {
      setCursorCoords(null);
    });
    map.on('dragstart', () => {
      setFollowSelected(false);
    });

    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersRef.current.clear();
      fullPolylinesRef.current.clear();
      activePolylinesRef.current.clear();
    };
  }, []);

  // Switch tile layer when mapStyle changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    setTileErrorCount(0);
    const cfg = TILE_CONFIG[mapStyle];
    const layer = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 19,
    });

    layer.on('tileerror', () => {
      setTileErrorCount((c) => c + 1);
    });
    layer.on('tileload', () => {
      setTileErrorCount(0);
    });

    layer.addTo(map);
    tileLayerRef.current = layer;
  }, [mapStyle]);

  // Fit bounds when tracks change or user clicks Fit All
  const fitAllBounds = useMemo(() => {
    return () => {
      const map = mapRef.current;
      if (!map || tracks.length === 0) return;
      const latLngs: L.LatLngExpression[] = [];
      for (const tr of tracks) {
        for (const s of tr.samples) {
          latLngs.push([s.lat, s.lon]);
        }
      }
      if (latLngs.length > 0) {
        const bounds = L.latLngBounds(latLngs);
        map.fitBounds(bounds, { padding: [48, 48], maxZoom: 16 });
      }
    };
  }, [tracks]);

  useEffect(() => {
    fitAllBounds();
  }, [fitAllBounds, fitTrigger]);

  // Rebuild faint background full-track polylines when dataset changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    for (const pl of fullPolylinesRef.current.values()) {
      map.removeLayer(pl);
    }
    fullPolylinesRef.current.clear();

    for (const pl of activePolylinesRef.current.values()) {
      map.removeLayer(pl);
    }
    activePolylinesRef.current.clear();

    for (const mk of markersRef.current.values()) {
      map.removeLayer(mk);
    }
    markersRef.current.clear();

    for (const tr of tracks) {
      const coords = tr.samples.map((s) => [s.lat, s.lon] as [number, number]);
      const bg = L.polyline(coords, {
        color: tr.color,
        weight: 1.25,
        opacity: 0.22,
        dashArray: '4 4',
      }).addTo(map);
      fullPolylinesRef.current.set(tr.objectId, bg);

      const active = L.polyline([], {
        color: tr.color,
        weight: 2.5,
        opacity: 0.9,
      }).addTo(map);
      activePolylinesRef.current.set(tr.objectId, active);
    }
  }, [tracks]);

  // Update active trail polylines & markers on each frame
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const windowMs =
      trailWindow === '30s' ? 30_000 : trailWindow === '2m' ? 120_000 : trailWindow === 'full' ? Infinity : 0;

    for (const state of objectStates) {
      const tr = tracks.find((t) => t.objectId === state.objectId);
      const isSelected = state.objectId === selectedObjectId;

      // Update trail polyline
      const activeLine = activePolylinesRef.current.get(state.objectId);
      if (activeLine && tr) {
        if (trailWindow === 'off' || state.lifecycle === 'before_start') {
          activeLine.setLatLngs([]);
        } else {
          const minT = Number.isFinite(windowMs) ? currentTimeMs - windowMs : tr.startMs;
          const pts: [number, number][] = [];
          for (const s of tr.samples) {
            if (s.timestampMs < minT) continue;
            if (s.timestampMs > currentTimeMs) break;
            pts.push([s.lat, s.lon]);
          }
          pts.push([state.sample.lat, state.sample.lon]);
          activeLine.setLatLngs(pts);
          activeLine.setStyle({
            weight: isSelected ? 3 : 2,
            opacity: isSelected ? 0.95 : 0.65,
            color: state.warnings.length > 0 ? '#F59E0B' : state.color,
          });
        }
      }

      // Update or create marker
      let marker = markersRef.current.get(state.objectId);
      const icon = createObjectIcon(state, isSelected, units);
      if (!marker) {
        marker = L.marker([state.sample.lat, state.sample.lon], {
          icon,
          zIndexOffset: isSelected ? 1000 : 100,
        }).addTo(map);
        const objId = state.objectId;
        marker.on('click', () => {
          onSelectRef.current(objId);
        });
        markersRef.current.set(state.objectId, marker);
      } else {
        marker.setLatLng([state.sample.lat, state.sample.lon]);
        marker.setIcon(icon);
        marker.setZIndexOffset(isSelected ? 1000 : 100);
      }
    }

    // Follow camera smoothly when locked
    if (followSelected && selectedObjectId) {
      const sel = objectStates.find((s) => s.objectId === selectedObjectId);
      if (sel) {
        map.panTo([sel.sample.lat, sel.sample.lon], { animate: false });
      }
    }
  }, [objectStates, tracks, selectedObjectId, currentTimeMs, trailWindow, units, followSelected]);

  const showDarkFilter = TILE_CONFIG[mapStyle].darkFilter;

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[#090f18] ${showDarkFilter ? 'osm-dark-tiles' : ''}`}>
      <div ref={containerRef} className="w-full h-full cursor-crosshair" aria-label="OpenStreetMap 6DOF telemetry map" />

      {/* Top-Left: Collapsible Objects Overlay */}
      <div className="absolute top-3 left-3 z-[400] w-56 bg-[#0b111b]/95 border border-slate-800 rounded-md overflow-hidden backdrop-blur-sm">
        <button
          type="button"
          onClick={() => setListOpen((v) => !v)}
          className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800/60 transition-colors cursor-pointer"
        >
          <span className="whitespace-nowrap">
            Tracked Objects <span className="text-slate-400 font-mono-tabular">({objectStates.length})</span>
          </span>
          {listOpen ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
        </button>

        {listOpen && (
          <div className="border-t border-slate-800 max-h-52 overflow-y-auto divide-y divide-slate-800/70">
            {objectStates.length === 0 ? (
              <div className="px-3 py-3 text-xs text-slate-500">No CSV loaded.</div>
            ) : (
              objectStates.map((st) => {
                const isSelected = st.objectId === selectedObjectId;
                const hasWarn = st.warnings.length > 0;
                return (
                  <button
                    key={st.objectId}
                    type="button"
                    onClick={() => onSelectObject(st.objectId)}
                    className={`w-full text-left px-3 py-2 transition-colors cursor-pointer ${
                      isSelected ? 'bg-cyan-500/12' : 'hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: hasWarn ? '#F59E0B' : st.color }}
                        />
                        <span className="text-xs font-medium text-slate-100 truncate font-mono-tabular">
                          {st.objectId}
                        </span>
                      </span>
                      <span className="text-[11px] font-mono-tabular text-slate-300 shrink-0">
                        {formatHeight(st.sample.heightM, units.height)} {units.height}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-400 font-mono-tabular">
                      <span>
                        HDG {((st.sample.yawDeg % 360) + 360).toFixed(0).padStart(3, '0')}°
                      </span>
                      <span className={hasWarn ? 'text-amber-400' : 'text-slate-500'}>
                        {hasWarn
                          ? `▲ ${st.warnings.length} alert`
                          : st.lifecycle === 'ended'
                            ? 'Ended'
                            : st.lifecycle === 'before_start'
                              ? 'Pending'
                              : 'Nominal'}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Top-Right: Map Controls (Style, Trail, Follow, Fit) */}
      <div className="absolute top-3 right-3 z-[400] flex flex-wrap items-center justify-end gap-1.5 max-w-[calc(100%-250px)]">
        <div className="flex items-center bg-[#0b111b]/95 border border-slate-800 rounded-md p-0.5">
          <Layers className="w-3.5 h-3.5 text-slate-400 ml-2 mr-1 shrink-0" />
          {(['dark', 'standard', 'terrain'] as MapStyle[]).map((style) => (
            <button
              key={style}
              type="button"
              onClick={() => setMapStyle(style)}
              className={`px-2 py-1 text-[11px] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mapStyle === style ? 'bg-slate-800 text-cyan-400 font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {style === 'dark' ? 'Dark' : style === 'standard' ? 'OSM' : 'Topo'}
            </button>
          ))}
        </div>

        <select
          aria-label="Trail window length"
          value={trailWindow}
          onChange={(e) => setTrailWindow(e.target.value as TrailWindow)}
          className="h-7 px-2 text-[11px] bg-[#0b111b]/95 border border-slate-800 rounded-md text-slate-200 focus:outline-none focus:border-cyan-500 cursor-pointer"
        >
          <option value="full">Trail: Full</option>
          <option value="2m">Trail: 2m</option>
          <option value="30s">Trail: 30s</option>
          <option value="off">Trail: Off</option>
        </select>

        <button
          type="button"
          onClick={() => setFollowSelected((v) => !v)}
          className={`h-7 px-2.5 flex items-center gap-1.5 text-[11px] border rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            followSelected
              ? 'bg-cyan-500/15 border-cyan-500/60 text-cyan-300'
              : 'bg-[#0b111b]/95 border-slate-800 text-slate-300 hover:text-white'
          }`}
          title="Keep selected object centered on map"
        >
          <Crosshair className="w-3.5 h-3.5" />
          Follow
        </button>

        <button
          type="button"
          onClick={fitAllBounds}
          className="h-7 px-2.5 flex items-center gap-1.5 text-[11px] bg-[#0b111b]/95 border border-slate-800 rounded-md text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Fit all loaded tracks"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          Fit All
        </button>
      </div>

      {/* Tile offline notice if tiles fail */}
      {tileErrorCount >= 4 && (
        <div className="absolute bottom-9 left-3 z-[400] px-2.5 py-1.5 bg-[#0b111b]/95 border border-amber-500/40 rounded text-[11px] text-amber-300">
          OpenStreetMap tiles could not be loaded (offline or blocked). Tracks and markers remain active.
        </div>
      )}

      {/* Bottom-Left: Live Cursor Coordinates */}
      {cursorCoords && (
        <div className="absolute bottom-3 left-3 z-[400] px-2.5 py-1 bg-[#0b111b]/92 border border-slate-800 rounded text-[11px] font-mono-tabular text-slate-300 pointer-events-none">
          {formatCoord(cursorCoords.lat, true, units.coordFormat)}
          <span className="text-slate-600 mx-1.5">/</span>
          {formatCoord(cursorCoords.lon, false, units.coordFormat)}
        </div>
      )}
    </div>
  );
}
