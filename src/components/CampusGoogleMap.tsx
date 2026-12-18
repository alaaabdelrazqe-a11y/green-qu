/// <reference types="google.maps" />
import React, { useEffect, useRef, useState } from 'react';
import {
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useApiIsLoaded,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Layers, Map as MapIcon, Zap } from 'lucide-react';
import { QENA_CAMPUS_CENTER } from '../data/qenaGraduationData';
import {
  GoogleMapTypeMode,
  GridLine,
  GridTransformer,
  LightingCorridor,
  MapLayerMode,
  ScoredCampusSite,
  WeighteClass,
} from '../types/gis';
import { getTierColorHex, getWeighteColorHex } from '../utils/suitability';

interface CampusGoogleMapProps {
  sites: ScoredCampusSite[];
  corridors: LightingCorridor[];
  transformers: GridTransformer[];
  gridLines: GridLine[];
  selectedSiteId: string | null;
  onSelectSite: (siteId: string) => void;
  selectedCorridorId: string | null;
  onSelectCorridor: (corridorId: string | null) => void;
  classFilter: WeighteClass | 'all';
  onChangeClassFilter: (cls: WeighteClass | 'all') => void;
  layerMode: MapLayerMode;
  onChangeLayerMode: (mode: MapLayerMode) => void;
  mapType: GoogleMapTypeMode;
  onChangeMapType: (mode: GoogleMapTypeMode) => void;
  showPowerGrid: boolean;
  onTogglePowerGrid: () => void;
}

type ActiveInfoWindow =
  | {
      kind: 'corridor';
      position: { lat: number; lng: number };
      data: LightingCorridor;
    }
  | {
      kind: 'site';
      position: { lat: number; lng: number };
      data: ScoredCampusSite;
    }
  | {
      kind: 'transformer';
      position: { lat: number; lng: number };
      data: GridTransformer;
    };

function getSiteFillColor(site: ScoredCampusSite, mode: MapLayerMode): string {
  if (mode === 'solar') {
    if (site.solarRadiation >= 2320) return '#d97706';
    if (site.solarRadiation >= 2280) return '#f59e0b';
    return '#fbbf24';
  }
  if (mode === 'grid') {
    if (site.gridDistanceM <= 75) return '#059669';
    if (site.gridDistanceM <= 150) return '#0284c7';
    return '#dc2626';
  }
  return getTierColorHex(site.suitabilityScore);
}

/**
 * Imperative GIS Polygons & Street Lighting Corridors drawn cleanly via Google Maps JS API
 */
const GisVectorOverlay: React.FC<{
  sites: ScoredCampusSite[];
  corridors: LightingCorridor[];
  gridLines: GridLine[];
  transformers: GridTransformer[];
  selectedSiteId: string | null;
  selectedCorridorId: string | null;
  classFilter: WeighteClass | 'all';
  layerMode: MapLayerMode;
  showPowerGrid: boolean;
  onClickSite: (site: ScoredCampusSite) => void;
  onClickCorridor: (corridor: LightingCorridor) => void;
}> = ({
  sites,
  corridors,
  gridLines,
  transformers,
  selectedSiteId,
  selectedCorridorId,
  classFilter,
  layerMode,
  showPowerGrid,
  onClickSite,
  onClickCorridor,
}) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');

  useEffect(() => {
    if (!map || !mapsLib) return;

    const overlays: Array<google.maps.Polygon | google.maps.Polyline> = [];

    // 1. Power Grid Polylines
    if (showPowerGrid) {
      gridLines.forEach((line) => {
        const polyline = new google.maps.Polyline({
          path: line.coordinates,
          strokeColor: '#0ea5e9',
          strokeOpacity: 0.85,
          strokeWeight: 2.5,
          geodesic: true,
          map,
        });
        overlays.push(polyline);
      });
    }

    // 2. Campus PV Sites Polygons
    const filteredSites =
      classFilter === 'all'
        ? sites
        : sites.filter((s) => s.weighteClass === classFilter);

    filteredSites.forEach((site) => {
      const isSelected = site.id === selectedSiteId;
      const fillColor = getSiteFillColor(site, layerMode);
      const path = site.polygon ?? [
        { lat: site.lat + 0.00035, lng: site.lng - 0.00045 },
        { lat: site.lat + 0.00035, lng: site.lng + 0.00045 },
        { lat: site.lat - 0.00035, lng: site.lng + 0.00045 },
        { lat: site.lat - 0.00035, lng: site.lng - 0.00045 },
      ];

      const poly = new google.maps.Polygon({
        paths: path,
        strokeColor: isSelected ? '#0f172a' : '#ffffff',
        strokeOpacity: 0.95,
        strokeWeight: isSelected ? 3 : 1.5,
        fillColor,
        fillOpacity: isSelected ? 0.62 : 0.38,
        zIndex: isSelected ? 20 : 10,
        map,
      });

      poly.addListener('click', () => onClickSite(site));
      overlays.push(poly);
    });

    // 3. Street Lighting Corridors (Weighte_va: 1..4)
    const filteredCorridors =
      classFilter === 'all'
        ? corridors
        : corridors.filter((c) => c.weighteClass === classFilter);

    filteredCorridors.forEach((corridor) => {
      const isSelected = corridor.id === selectedCorridorId;
      const strokeColor = getWeighteColorHex(corridor.weighteClass);

      const line = new google.maps.Polyline({
        path: corridor.path,
        strokeColor,
        strokeOpacity: isSelected ? 1 : 0.88,
        strokeWeight: isSelected ? 7 : corridor.weighteClass === 4 ? 6 : 4.5,
        zIndex: isSelected ? 35 : 25,
        clickable: true,
        map,
      });

      line.addListener('click', () => onClickCorridor(corridor));
      overlays.push(line);
    });

    // 4. Nearest transformer dashed-style connector for selected site
    if (showPowerGrid && selectedSiteId) {
      const sel = sites.find((s) => s.id === selectedSiteId);
      if (sel && transformers.length > 0) {
        let closest = transformers[0];
        let minD = Infinity;
        transformers.forEach((t) => {
          const d = Math.hypot(t.lat - sel.lat, t.lng - sel.lng);
          if (d < minD) {
            minD = d;
            closest = t;
          }
        });

        const connector = new google.maps.Polyline({
          path: [
            { lat: sel.lat, lng: sel.lng },
            { lat: closest.lat, lng: closest.lng },
          ],
          strokeColor: '#f59e0b',
          strokeOpacity: 0,
          icons: [
            {
              icon: {
                path: 'M 0,-1 0,1',
                strokeOpacity: 0.95,
                strokeWeight: 3,
                scale: 3,
              },
              offset: '0',
              repeat: '14px',
            },
          ],
          zIndex: 30,
          map,
        });
        overlays.push(connector);
      }
    }

    return () => {
      overlays.forEach((ov) => ov.setMap(null));
    };
  }, [
    map,
    mapsLib,
    sites,
    corridors,
    gridLines,
    transformers,
    selectedSiteId,
    selectedCorridorId,
    classFilter,
    layerMode,
    showPowerGrid,
    onClickSite,
    onClickCorridor,
  ]);

  return null;
};

export const CampusGoogleMap: React.FC<CampusGoogleMapProps> = ({
  sites,
  corridors,
  transformers,
  gridLines,
  selectedSiteId,
  onSelectSite,
  selectedCorridorId,
  onSelectCorridor,
  classFilter,
  onChangeClassFilter,
  layerMode,
  onChangeLayerMode,
  mapType,
  onChangeMapType,
  showPowerGrid,
  onTogglePowerGrid,
}) => {
  const isApiLoaded = useApiIsLoaded();
  const apiStatus = useApiLoadingStatus();
  const [activeInfo, setActiveInfo] = useState<ActiveInfoWindow | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);

  useEffect(() => {
    if (!selectedSiteId || !mapRef.current) return;
    const target = sites.find((s) => s.id === selectedSiteId);
    if (target) {
      mapRef.current.panTo({ lat: target.lat, lng: target.lng });
    }
  }, [selectedSiteId, sites]);

  const visibleSites =
    classFilter === 'all' ? sites : sites.filter((s) => s.weighteClass === classFilter);
  const visibleCorridors =
    classFilter === 'all'
      ? corridors
      : corridors.filter((c) => c.weighteClass === classFilter);

  const layerOptions: { id: MapLayerMode; label: string }[] = [
    { id: 'suitability', label: 'الملاءمة الكلية' },
    { id: 'lighting', label: 'محاور الإنارة' },
    { id: 'solar', label: 'الإشعاع الشمسي' },
    { id: 'grid', label: 'القرب من الشبكة' },
  ];

  const classFilters: { id: WeighteClass | 'all'; label: string }[] = [
    { id: 'all', label: 'كل الفئات' },
    { id: 4, label: 'فئة 4 (21)' },
    { id: 3, label: 'فئة 3 (1,019)' },
    { id: 2, label: 'فئة 2 (632)' },
    { id: 1, label: 'فئة 1 (362)' },
  ];

  const handleRecenter = () => {
    if (mapRef.current) {
      mapRef.current.panTo(QENA_CAMPUS_CENTER);
      mapRef.current.setZoom(16);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
      {/* Primary Toolbar */}
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 text-slate-600 shrink-0" />
          <h2 className="text-sm font-semibold text-slate-900 whitespace-nowrap">
            خريطة الملاءمة المكانية — حرم جامعة قنا (26.1948°N, 32.7442°E)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {layerOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeLayerMode(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  layerMode === opt.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              onChangeMapType(mapType === 'hybrid' ? 'roadmap' : 'hybrid')
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MapIcon className="w-3.5 h-3.5 text-slate-500" />
            <span>{mapType === 'hybrid' ? 'خريطة طرق' : 'قمر صناعي هجين'}</span>
          </button>

          <button
            type="button"
            onClick={onTogglePowerGrid}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showPowerGrid
                ? 'bg-sky-50 border-sky-200 text-sky-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>محولات 11/0.4 kV</span>
          </button>
        </div>
      </div>

      {/* Weighte_va Class Filter Bar */}
      <div className="px-4 py-2 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[11px] font-medium text-slate-500 ml-2">
            تصفية Weighte_va:
          </span>
          {classFilters.map((cf) => (
            <button
              key={String(cf.id)}
              type="button"
              onClick={() => onChangeClassFilter(cf.id)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                classFilter === cf.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {cf.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleRecenter}
          className="text-[11px] font-medium text-amber-700 hover:text-amber-800 whitespace-nowrap cursor-pointer"
        >
          توسيط على جامعة قنا
        </button>
      </div>

      {/* Google Map Canvas (CF2: explicit height container) */}
      <div className="relative h-[460px] w-full bg-slate-100">
        {apiStatus === APILoadingStatus.FAILED ||
        apiStatus === APILoadingStatus.AUTH_FAILURE ? (
          <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center text-sm text-slate-600">
            <p className="font-semibold text-slate-900 mb-1">
              تعذر تحميل خرائط Google Maps Platform
            </p>
            <p className="text-xs text-slate-500">
              يرجى التحقق من اتصال الشبكة أو صلاحية مفتاح الخرائط في إعدادات المشروع.
            </p>
          </div>
        ) : (
          <>
            {!isApiLoaded && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-100 text-xs text-slate-600">
                جارٍ تحميل خرائط Google Maps لحرم جامعة قنا...
              </div>
            )}
            <GoogleMap
              style={{ width: '100%', height: '100%' }}
              mapId="DEMO_MAP_ID"
              defaultCenter={QENA_CAMPUS_CENTER}
              defaultZoom={16}
              mapTypeId={mapType}
              gestureHandling="greedy"
              disableDefaultUI={true}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              onIdle={(ev) => {
                mapRef.current = ev.map;
              }}
            >
              <GisVectorOverlay
                sites={sites}
                corridors={corridors}
                gridLines={gridLines}
                transformers={transformers}
                selectedSiteId={selectedSiteId}
                selectedCorridorId={selectedCorridorId}
                classFilter={classFilter}
                layerMode={layerMode}
                showPowerGrid={showPowerGrid}
                onClickSite={(site) => {
                  onSelectSite(site.id);
                  onSelectCorridor(null);
                  setActiveInfo({
                    kind: 'site',
                    position: { lat: site.lat, lng: site.lng },
                    data: site,
                  });
                }}
                onClickCorridor={(corridor) => {
                  onSelectCorridor(corridor.id);
                  const midIdx = Math.floor(corridor.path.length / 2);
                  setActiveInfo({
                    kind: 'corridor',
                    position: corridor.path[midIdx] ?? QENA_CAMPUS_CENTER,
                    data: corridor,
                  });
                }}
              />

              {/* Advanced Markers for Field-Surveyed SW Maps & GIS-Proposed Campus Sites */}
              {visibleSites.map((site) => {
                const isSelected = site.id === selectedSiteId;
                const isSwMaps = site.sourceType === 'sw_maps';
                const color = getSiteFillColor(site, layerMode);
                const sourceShortLabel = isSwMaps ? 'SW Maps' : 'مقترح GIS';
                return (
                  <AdvancedMarker
                    key={site.id}
                    position={{ lat: site.lat, lng: site.lng }}
                    title={`${site.name} (${site.surveyMethod ?? sourceShortLabel})`}
                    zIndex={isSelected ? 55 : isSwMaps ? 45 : 40}
                    onClick={() => {
                      onSelectSite(site.id);
                      onSelectCorridor(null);
                      if (mapRef.current) {
                        mapRef.current.panTo({ lat: site.lat, lng: site.lng });
                      }
                      setActiveInfo({
                        kind: 'site',
                        position: { lat: site.lat, lng: site.lng },
                        data: site,
                      });
                    }}
                  >
                    <div className="flex flex-col items-center cursor-pointer">
                      <Pin
                        background={isSelected ? '#0f172a' : isSwMaps ? '#059669' : color}
                        borderColor={isSwMaps ? '#fef3c7' : '#ffffff'}
                        glyphColor="#ffffff"
                        scale={isSelected ? 1.2 : isSwMaps ? 1.1 : 1.0}
                      >
                        <span className="font-mono-tabular text-[11px] font-bold">
                          {site.rank}
                        </span>
                      </Pin>
                      <div
                        className={`mt-0.5 px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap shadow-sm border flex items-center gap-1 ${
                          isSelected
                            ? 'bg-slate-900 text-white border-white'
                            : isSwMaps
                            ? 'bg-emerald-50/95 text-emerald-950 border-emerald-300'
                            : 'bg-white/95 text-slate-900 border-sky-300'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            isSwMaps ? 'bg-emerald-600' : 'bg-sky-600'
                          }`}
                        />
                        <span>
                          #{site.rank} {site.name.replace(' — جامعة قنا', '')}
                        </span>
                        <span
                          className={`text-[9px] font-mono-tabular px-1 rounded ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : isSwMaps
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {sourceShortLabel}
                        </span>
                      </div>
                    </div>
                  </AdvancedMarker>
                );
              })}

              {/* Advanced Markers for Lighting Corridors Midpoints */}
              {visibleCorridors.map((corridor) => {
                const mid = corridor.path[Math.floor(corridor.path.length / 2)];
                if (!mid) return null;
                const color = getWeighteColorHex(corridor.weighteClass);
                const isSelected = corridor.id === selectedCorridorId;
                return (
                  <AdvancedMarker
                    key={corridor.id}
                    position={mid}
                    title={`${corridor.name} (${corridor.poleCount} عمود)`}
                    onClick={() => {
                      onSelectCorridor(corridor.id);
                      setActiveInfo({
                        kind: 'corridor',
                        position: mid,
                        data: corridor,
                      });
                    }}
                  >
                    <div
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-bold text-white border shadow-sm cursor-pointer ${
                        isSelected ? 'border-slate-900 scale-110' : 'border-white'
                      }`}
                      style={{ backgroundColor: color }}
                    >
                      W{corridor.weighteClass} · {corridor.poleCount}
                    </div>
                  </AdvancedMarker>
                );
              })}

              {/* Advanced Markers for Transformers */}
              {showPowerGrid &&
                transformers.map((t) => (
                  <AdvancedMarker
                    key={t.id}
                    position={{ lat: t.lat, lng: t.lng }}
                    title={t.name}
                    onClick={() =>
                      setActiveInfo({
                        kind: 'transformer',
                        position: { lat: t.lat, lng: t.lng },
                        data: t,
                      })
                    }
                  >
                    <div className="w-6 h-6 rounded bg-sky-600 border-2 border-white text-white flex items-center justify-center text-[11px] font-bold shadow">
                      ⚡
                    </div>
                  </AdvancedMarker>
                ))}

              {/* Interactive InfoWindow */}
              {activeInfo && (
                <InfoWindow
                  position={activeInfo.position}
                  maxWidth={290}
                  onCloseClick={() => setActiveInfo(null)}
                >
                  <div dir="rtl" className="text-right p-1 space-y-1.5 text-xs text-slate-800">
                    {activeInfo.kind === 'corridor' && (
                      <>
                        <div className="font-bold text-slate-900">
                          {activeInfo.data.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {activeInfo.data.code} · الفئة {activeInfo.data.weighteClass} (Weighte_va)
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-100 font-mono-tabular text-[11px]">
                          <span>الأعمدة: <strong>{activeInfo.data.poleCount}</strong></span>
                          <span>الإنتاج: <strong>{activeInfo.data.totalEnergyKwh.toLocaleString('en-US')} kWh</strong></span>
                          <span>المتوسط: <strong>{activeInfo.data.avgEnergyPerPoleKwh} kWh</strong></span>
                          <span>الإشعاع: <strong>{activeInfo.data.avgSolarRadiation} kWh/m²</strong></span>
                          <span>المنسوب: <strong>{activeInfo.data.elevationM} م</strong></span>
                          <span>UTM: <strong>{activeInfo.data.utmX}E</strong></span>
                        </div>
                        <p className="text-[11px] text-slate-600 pt-1">
                          {activeInfo.data.notes}
                        </p>
                      </>
                    )}

                    {activeInfo.kind === 'site' && (
                      <>
                        <div className="font-bold text-slate-900">
                          #{activeInfo.data.rank} {activeInfo.data.name}
                        </div>
                        <div className="flex items-center gap-1.5 pt-0.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                              activeInfo.data.sourceType === 'sw_maps'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-sky-50 text-sky-800 border-sky-200'
                            }`}
                          >
                            {activeInfo.data.sourceType === 'sw_maps'
                              ? 'رصد ميداني (SW Maps)'
                              : 'موقع مقترح من التحليل المكاني (GIS)'}
                          </span>
                          <span className="text-[11px] font-mono-tabular text-slate-500">
                            {activeInfo.data.code}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono-tabular text-slate-600">
                          {activeInfo.data.lat.toFixed(6)}° N, {activeInfo.data.lng.toFixed(6)}° E
                        </div>
                        <div className="text-[11px] font-mono-tabular text-slate-500">
                          UTM 36N: {activeInfo.data.utmX.toFixed(2)} E, {activeInfo.data.utmY.toFixed(2)} N
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-100 font-mono-tabular text-[11px]">
                          <span>الملاءمة: <strong>{activeInfo.data.suitabilityScore}/100</strong></span>
                          <span>القدرة: <strong>{activeInfo.data.capacityKw} kWp</strong></span>
                          <span>الإشعاع: <strong>{activeInfo.data.solarRadiation} kWh/m²</strong></span>
                          <span>المحول: <strong>{activeInfo.data.gridDistanceM} م</strong></span>
                        </div>
                      </>
                    )}

                    {activeInfo.kind === 'transformer' && (
                      <>
                        <div className="font-bold text-slate-900">{activeInfo.data.name}</div>
                        <div className="text-[11px] font-mono-tabular text-slate-600">
                          الجهد: {activeInfo.data.voltageKv} · السعة: {activeInfo.data.capacityMva} MVA
                        </div>
                      </>
                    )}
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>

            {/* Cartographic Legend Overlay */}
            <div className="absolute bottom-3 right-3 z-10 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 shadow-sm">
              <div className="font-semibold text-slate-900 mb-1.5">
                دليل فئات الملاءمة (Weighte_va)
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" />
                  <span>فئة 4: عالية جداً</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-sky-600 inline-block" />
                  <span>فئة 3: عالية</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-amber-600 inline-block" />
                  <span>فئة 2: متوسطة</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-red-600 inline-block" />
                  <span>فئة 1: منخفضة</span>
                </span>
              </div>
              <div className="mt-1.5 pt-1.5 border-t border-slate-200/80 flex flex-wrap items-center gap-3 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800">
                  <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
                  <span>رصد ميداني (SW Maps)</span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium text-sky-800">
                  <span className="w-2 h-2 rounded-full bg-sky-600 inline-block" />
                  <span>موقع مقترح من التحليل المكاني (GIS)</span>
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
