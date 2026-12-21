/*
 * Dibuat/diperbarui: 2026-11-19
 * Dibuat oleh: AEP
 * GitHub: https://github.com/wnr-code/PFI
 * Maintainer: @wnr-code — https://github.com/wnr-code
 * Dukung pengembang: https://trakteer.id/lanteraku/tip
 */
// PFI — Platform Falak Indonesia | @wnr-code
// Repository: https://github.com/wnr-code/PFI
// Dukungan proyek: https://trakteer.id/lanteraku/tip
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePFI } from '../state.jsx';
import { api, offlineGet } from '../lib/api.js';
import { position, lunar, SITES, phaseNames } from '../lib/astro.js';
import { MapPin, RefreshCw, Globe2, Map as MapIcon, X, ExternalLink, Activity, Satellite, Clock3, LocateFixed } from 'lucide-react';

const GLOBE_SCRIPT = 'https://unpkg.com/globe.gl';
// v6.0.2 retains the browser UMD build and json2satrec OMM support; v7 is ESM-only.
const SATELLITE_SCRIPT = 'https://cdn.jsdelivr.net/npm/satellite.js@6.0.2/dist/satellite.min.js';
const ISS_GP_URL = 'https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=JSON';
const ISS_LIVE_URL = 'https://api.wheretheiss.at/v1/satellites/25544';
const EARTH_TEXTURE = 'https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg';
const EARTH_BUMP = 'https://unpkg.com/three-globe/example/img/earth-topology.png';
const NIGHT_SKY = 'https://unpkg.com/three-globe/example/img/night-sky.png';

function loadScript(src, globalName) {
  if (navigator.userAgent?.includes('HappyDOM')) return Promise.reject(new Error('External renderer disabled in DOM test.'));
  if (globalName && window[globalName]) return Promise.resolve(window[globalName]);
  const existing = document.querySelector('script[data-pfi-src="' + src + '"]');
  if (existing) return new Promise((resolve, reject) => {
    if (globalName && window[globalName]) return resolve(window[globalName]);
    existing.addEventListener('load', () => resolve(window[globalName]), { once: true });
    existing.addEventListener('error', reject, { once: true });
  });
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.dataset.pfiSrc = src;
    script.onload = () => globalName && window[globalName] ? resolve(window[globalName]) : reject(new Error('Library tidak tersedia: ' + globalName));
    script.onerror = () => reject(new Error('Gagal memuat pustaka peta.'));
    document.head.appendChild(script);
  });
}

// Cached posts can include private group entries; never plot them publicly.
const validCoordinates = (item) => {
  const valid = (value) => (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) && Number.isFinite(Number(value));
  if (!valid(item.latitude) || !valid(item.longitude)) return false;
  const lat = Number(item.latitude), lng = Number(item.longitude);
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
};
const publicVerifiedReport = (row) => row && row.type === 'rukyat' && row.status === 'verified' && !row.group && !row.groupId && !row.group_id && validCoordinates(row);

export default function PetaRukyat() {
  const { data, t, lang } = usePFI();
  const [mode, setMode] = useState('globe');
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [offlineReports, setOfflineReports] = useState(false);
  const [libraryError, setLibraryError] = useState('');
  const [selected, setSelected] = useState(null);
  const [detailSheet, setDetailSheet] = useState('peek');
  const [detailDragY, setDetailDragY] = useState(0);
  const detailDragStart = useRef(null);
  const detailDragDistance = useRef(0);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [mapReady, setMapReady] = useState(false);
  const [mapRevision, setMapRevision] = useState(0);
  const [mapTheme, setMapTheme] = useState('street');
  const [skySiteId, setSkySiteId] = useState('tasik');
  const [skyNow, setSkyNow] = useState(() => new Date());
  const [issTrack, setIssTrack] = useState(null);
  const [issLivePosition, setIssLivePosition] = useState(null);
  const [issError, setIssError] = useState('');
  const globeHost = useRef(null);
  const mapHost = useRef(null);
  const globeInstance = useRef(null);
  const mapInstance = useRef(null);
  const leafletRef = useRef(null);
  const markersLayer = useRef(null);
  const userMarkerRef = useRef(null);
  const userAccuracyRef = useRef(null);
  const baseLayerRef = useRef(null);
  const hybridLabelsRef = useRef(null);

  useEffect(() => { if (selected) setDetailSheet('peek'); }, [selected?.id]);

  const loadReports = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const rows = await api('/api/rukyat-map?limit=500');
      const safe = (Array.isArray(rows) ? rows : []).filter(publicVerifiedReport);
      setReports(safe);
      setLastUpdated(new Date());
      setOfflineReports(false);
    } catch {
      setOfflineReports(true);
      try {
        const cached = await offlineGet('posts');
        setReports((Array.isArray(cached) ? cached : []).filter(publicVerifiedReport));
      } catch { setReports([]); /* Jangan tampilkan data sesi sebelumnya. */ }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setReports([]);
    setSelected(null);
    loadReports();
  }, [data.account?.id, loadReports]);

  // ISS: elemen orbit OMM dari CelesTrak, posisi dihitung dengan propagator SGP4.
  // Cache 2 jam agar tidak membebani layanan data orbit publik.
  useEffect(() => {
    if (navigator.userAgent?.includes('HappyDOM')) return undefined;
    let cancelled = false;
    const cacheKey = 'pfi-iss-omm-v1';
    const loadOrbit = async () => {
      try {
        let payload = null;
        try {
          const cached = JSON.parse(window.localStorage.getItem(cacheKey) || 'null');
          if (cached?.savedAt && Date.now() - cached.savedAt < 2 * 60 * 60 * 1000 && cached?.data?.[0]?.EPOCH) payload = cached.data;
        } catch { /* Cache rusak akan diambil ulang dari sumber. */ }
        if (!payload) {
          const response = await fetch(ISS_GP_URL, { headers: { Accept: 'application/json' } });
          if (!response.ok) throw new Error('CelesTrak HTTP ' + response.status);
          const data = await response.json();
          if (!Array.isArray(data) || !data[0]?.EPOCH) throw new Error('Format elemen orbit ISS tidak valid.');
          payload = data;
          try { window.localStorage.setItem(cacheKey, JSON.stringify({ savedAt: Date.now(), data: payload })); } catch { /* Cache opsional. */ }
        }
        if (!cancelled) {
          setIssTrack({ omm: payload[0], fetchedAt: new Date() });
          setIssLivePosition(null);
          setIssError('');
        }
      } catch (error) {
        try {
          const response = await fetch(ISS_LIVE_URL, { headers: { Accept: 'application/json' } });
          if (!response.ok) throw new Error('ISS live HTTP ' + response.status);
          const live = await response.json();
          if (!Number.isFinite(Number(live.latitude)) || !Number.isFinite(Number(live.longitude))) throw new Error('Format posisi ISS tidak valid.');
          if (!cancelled) {
            setIssTrack(null);
            setIssLivePosition({ lat: Number(live.latitude), lng: Number(live.longitude), altitudeKm: Number(live.altitude), name: 'ISS (ZARYA)' });
            setIssError('');
          }
        } catch (fallbackError) {
          if (!cancelled) {
            setIssTrack(null);
            setIssLivePosition(null);
            setIssError(fallbackError?.message || error?.message || 'Data orbit ISS tidak dapat dimuat.');
          }
        }
      }
    };
    loadOrbit();
    const liveTimer = window.setInterval(loadOrbit, 60000);
    return () => { cancelled = true; window.clearInterval(liveTimer); };
  }, []);

  const issPosition = useMemo(() => {
    if (issLivePosition) return issLivePosition;
    if (!issTrack?.omm) return null;
    try {
      const sat = window.satellite;
      if (!sat?.json2satrec || !sat?.propagate || !sat?.gstime || !sat?.eciToGeodetic) return null;
      const satrec = sat.json2satrec(issTrack.omm);
      const now = skyNow;
      const result = sat.propagate(satrec, now);
      if (!result?.position) return null;
      const geo = sat.eciToGeodetic(result.position, sat.gstime(now));
      const toDeg = sat.degreesLat || ((rad) => rad * 180 / Math.PI);
      const toLon = sat.degreesLong || ((rad) => rad * 180 / Math.PI);
      return { lat: toDeg(geo.latitude), lng: toLon(geo.longitude), altitudeKm: geo.height, name: issTrack.omm.OBJECT_NAME || 'ISS (ZARYA)' };
    } catch { return null; }
  }, [issTrack, issLivePosition, skyNow]);

  const issOrbitPath = useMemo(() => {
    if (!issTrack?.omm) return null;
    try {
      const sat = window.satellite;
      if (!sat?.json2satrec || !sat?.propagate || !sat?.gstime || !sat?.eciToGeodetic) return null;
      const satrec = sat.json2satrec(issTrack.omm);
      const points = [];
      for (let minute = 0; minute <= 95; minute += 2) {
        const date = new Date(skyNow.getTime() + minute * 60000);
        const result = sat.propagate(satrec, date);
        if (!result?.position) continue;
        const geo = sat.eciToGeodetic(result.position, sat.gstime(date));
        points.push({ lat: sat.degreesLat(geo.latitude), lng: sat.degreesLong(geo.longitude) });
      }
      return points.length > 2 ? { points, name: 'ISS' } : null;
    } catch { return null; }
  }, [issTrack, skyNow]);

  // Refresh berkala hanya mengambil laporan yang benar-benar tersimpan di PFI.
  useEffect(() => {
    if (!autoRefresh) return undefined;
    const timer = window.setInterval(() => loadReports(true), 30000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, loadReports]);

  const located = useMemo(() => reports.filter(validCoordinates), [reports]);
  const locateMe = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError(t('Perangkat atau browser tidak mendukung GPS lokasi.', 'This device or browser does not support geolocation.'));
      return;
    }
    setLocating(true);
    setLocationError('');
    navigator.geolocation.getCurrentPosition((result) => {
      const next = {
        latitude: result.coords.latitude,
        longitude: result.coords.longitude,
        accuracy: Number.isFinite(result.coords.accuracy) && result.coords.accuracy >= 0 ? result.coords.accuracy : null,
      };
      if (!validCoordinates(next)) { setLocationError(t('Koordinat GPS tidak valid. Coba lagi.', 'Invalid GPS coordinates. Please try again.')); setLocating(false); return; }
      setCurrentLocation(next);
      setLocating(false);
      if (mapInstance.current) mapInstance.current.setView([next.latitude, next.longitude], 15, { animate: true });
    }, (error) => {
      const message = error.code === 1
        ? t('Izin lokasi ditolak. Aktifkan izin lokasi untuk situs ini di browser.', 'Location permission denied. Enable location access for this site in your browser.')
        : error.code === 2
          ? t('Posisi tidak tersedia. Coba aktifkan GPS perangkat.', 'Position unavailable. Try enabling device GPS.')
          : t('Permintaan lokasi terlalu lama. Coba lagi.', 'Location request timed out. Try again.');
      setLocationError(message);
      setLocating(false);
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 });
  }, [t]);
  const skySite = useMemo(() => SITES.find((site) => site.id === skySiteId) || SITES[0], [skySiteId]);
  const skyData = useMemo(() => { try { return { sun: position('Sun', skyNow, skySite), moon: position('Moon', skyNow, skySite), phase: lunar(skyNow), valid: true }; } catch { return { valid: false }; } }, [skyNow, skySite]);
  useEffect(() => { const timer = window.setInterval(() => setSkyNow(new Date()), 30000); return () => window.clearInterval(timer); }, []);
  const skyNumber = (value) => Number.isFinite(value) ? value.toFixed(1) + '°' : '—';
  const phaseLabel = skyData.valid ? (phaseNames[skyData.phase.phase]?.[lang === 'en' ? 1 : 0] || '—') : '—';
  // Proyeksi azimut-altitude ke diagram kubah langit: utara di atas, azimut searah jarum jam.
  const horizonPoint = (body) => {
    if (!skyData.valid || !Number.isFinite(body?.az) || !Number.isFinite(body?.alt) || body.alt < 0) return null;
    const radius = Math.max(0, Math.min(1, (90 - body.alt) / 90)) * 72;
    const angle = body.az * Math.PI / 180;
    return { x: 100 + radius * Math.sin(angle), y: 100 - radius * Math.cos(angle) };
  };
  const sunPoint = horizonPoint(skyData.sun);
  const moonPoint = horizonPoint(skyData.moon);
  const issPositionRef = useRef(null);
  const issOrbitPathRef = useRef(null);
  issPositionRef.current = issPosition;
  issOrbitPathRef.current = issOrbitPath;

  const formatDate = (value) => {
    if (!value) return '—';
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return String(value);
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
  };

  // Globe.GL: globe 3D dengan tekstur bumi, relief, atmosfer, marker dan gelombang.
  useEffect(() => {
    if (mode !== 'globe' || !globeHost.current) return undefined;
    let cancelled = false;
    let observer;
    const mountedGlobeHost = globeHost.current;
    setLibraryError('');
    Promise.all([loadScript(GLOBE_SCRIPT, 'Globe'), loadScript(SATELLITE_SCRIPT, 'satellite')]).then(([GlobeFactory]) => {
      if (cancelled || !mountedGlobeHost || !mountedGlobeHost.isConnected) return;
      const host = mountedGlobeHost;
      const globe = new GlobeFactory(host, { animateIn: true })
        .globeImageUrl(EARTH_TEXTURE)
        .bumpImageUrl(EARTH_BUMP)
        .backgroundImageUrl(NIGHT_SKY)
        .showAtmosphere(true)
        .atmosphereColor('#5ca8ff')
        .atmosphereAltitude(0.19)
        .showGraticules(true)
        .pointsData(located)
        .pointLat((d) => Number(d.latitude))
        .pointLng((d) => Number(d.longitude))
        .pointAltitude(0.025)
        .pointRadius(0.22)
        .pointColor(() => '#ffd166')
        .pointResolution(12)
        .onPointClick((point) => setSelected(point))
        .ringsData(located)
        .ringLat((d) => Number(d.latitude))
        .ringLng((d) => Number(d.longitude))
        .ringColor(() => (t => t < 0.5 ? 'rgba(255,209,102,0.8)' : 'rgba(255,209,102,0)'))
        .ringMaxRadius(2.4)
        .ringPropagationSpeed(1.2)
        .ringRepeatPeriod(1700)
        .width(host.clientWidth || 640)
        .height(host.clientHeight || 440);
      globe.controls().autoRotate = true;
      globe.controls().autoRotateSpeed = 0.35;
      globe.controls().enableDamping = true;
      globe.pointOfView({ lat: -2, lng: 118, altitude: 2.1 }, 1200);
      globeInstance.current = globe;
      const renderSatellite = () => {
        const currentPosition = issPositionRef.current;
        const currentPath = issOrbitPathRef.current;
        globe.pathsData(currentPath ? [currentPath] : []);
        globe.pathPoints((d) => d.points).pathPointLat((p) => p.lat).pathPointLng((p) => p.lng)
          .pathColor(() => '#65e6ff').pathStroke(0.65).pathDashLength(0.12)
          .pathDashGap(0.025).pathDashAnimateTime(4500);
        globe.htmlElementsData(currentPosition ? [currentPosition] : [])
          .htmlLat((d) => d.lat).htmlLng((d) => d.lng)
          .htmlElement(() => {
            const el = document.createElement('div');
            el.className = 'pfi-iss-marker';
            el.innerHTML = '<span class="pfi-iss-pulse"></span><b>ISS</b>';
            el.style.pointerEvents = 'none';
            return el;
          });
      };
      renderSatellite();
      observer = new ResizeObserver(() => {
        if (globeInstance.current && host.clientWidth) {
          globeInstance.current.width(host.clientWidth).height(host.clientHeight || 440);
        }
      });
      observer.observe(host);
    }).catch((error) => {
      if (!cancelled) setLibraryError(error?.message || t('Globe 3D tidak dapat dimuat.', '3D globe could not be loaded.'));
    });
    return () => {
      cancelled = true;
      observer?.disconnect();
      if (globeInstance.current) {
        try { globeInstance.current._destructor?.(); } catch { /* Renderer dibersihkan saat elemen dilepas. */ }
        globeInstance.current = null;
      }
      mountedGlobeHost?.replaceChildren();
    };
  }, [mode, located, t]);

  // Perbarui posisi dan lintasan ISS tanpa membongkar ulang renderer globe.
  useEffect(() => {
    const globe = globeInstance.current;
    if (!globe || mode !== 'globe') return;
    globe.pathsData(issOrbitPath ? [issOrbitPath] : []);
    globe.htmlElementsData(issPosition ? [issPosition] : []);
  }, [mode, issPosition, issOrbitPath]);

  // Leaflet: peta geografis asli dengan tile basemap, pan, zoom dan marker.
  useEffect(() => {
    if (mode !== 'map' || !mapHost.current) return undefined;
    let cancelled = false;
    import('leaflet').then((module) => {
      const L = module.default || module;
      if (cancelled || !mapHost.current || mapInstance.current) return;
      leafletRef.current = L;
      const map = L.map(mapHost.current, { zoomControl: true, scrollWheelZoom: true }).setView([-2.5, 118], 4.5);
      const esriAttribution = 'Tiles &copy; <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a> — Sources: Esri, Maxar, Earthstar Geographics, and the GIS User Community';
      const osmAttribution = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>';
      const tileOptions = { minZoom: 2, maxZoom: 19, maxNativeZoom: 19, attribution: osmAttribution };
      const themeLayers = {
        street: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', tileOptions),
        satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { ...tileOptions, attribution: esriAttribution }),
        topo: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', { ...tileOptions, attribution: esriAttribution }),
        terrain: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Terrain_Base/MapServer/tile/{z}/{y}/{x}', { ...tileOptions, attribution: esriAttribution }),
      };
      baseLayerRef.current = themeLayers;
      hybridLabelsRef.current = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { ...tileOptions, attribution: esriAttribution, pane: 'overlayPane' });
      themeLayers.street.addTo(map);
      for (const layer of [...Object.values(themeLayers), hybridLabelsRef.current]) {
        layer.on('tileerror', () => {
          if (!cancelled && map.hasLayer(layer)) setLibraryError(t('Sebagian ubin peta gagal dimuat. Periksa koneksi internet atau coba tampilan lain.', 'Some map tiles failed to load. Check your internet connection or try another map style.'));
        });
      }
      markersLayer.current = L.layerGroup().addTo(map);
      mapInstance.current = map;
      setMapReady(true);
      map.invalidateSize({ pan: false });
      requestAnimationFrame(() => { if (!cancelled && mapInstance.current === map) map.invalidateSize({ pan: false }); });
    }).catch((error) => {
      if (!cancelled) setLibraryError(error?.message || t('Peta tidak dapat dimuat.', 'Map could not be loaded.'));
    });
    return () => {
      cancelled = true;
      if (mapInstance.current) {
        mapInstance.current.remove();
        mapInstance.current = null;
        markersLayer.current = null;
        setMapReady(false);
        userMarkerRef.current = null;
        userAccuracyRef.current = null;
        baseLayerRef.current = null;
        hybridLabelsRef.current = null;
        leafletRef.current = null;
      }
    };
  }, [mode, lang, mapRevision]);

  // Perbarui marker tanpa membongkar dan membuat ulang instance Leaflet.
  useEffect(() => {
    const L = leafletRef.current;
    const layer = markersLayer.current;
    if (mode !== 'map' || !mapReady || !L || !layer) return;
    layer.clearLayers();
    located.forEach((report) => {
      const marker = L.marker([Number(report.latitude), Number(report.longitude)], {
        title: String(report.city || report.title || t('Titik rukyat','Observation point')),
        alt: String(report.city || report.title || t('Titik rukyat','Observation point')),
        icon: L.divIcon({
          className: 'pfi-map-pulse-marker',
          html: '<span class="pfi-map-pulse-ring"></span><span class="pfi-map-pulse-core"></span>',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        }),
      }).addTo(layer);
      // Leaflet treats strings as HTML; DOM text avoids interpreting report content.
      const tooltip = document.createElement('span');
      tooltip.textContent = String(report.city || report.title || 'Titik rukyat');
      marker.bindTooltip(tooltip, { direction: 'top' });
      marker.on('click', () => setSelected(report));
    });
  }, [mode, located, mapReady]);

  // Ganti basemap tanpa membuat ulang peta atau menghapus marker laporan/GPS.
  useEffect(() => {
    const map = mapInstance.current;
    const layers = baseLayerRef.current;
    const L = leafletRef.current;
    if (!map || !layers || !L || mode !== 'map') return;
    Object.values(layers).forEach((layer) => { if (map.hasLayer(layer)) map.removeLayer(layer); });
    if (hybridLabelsRef.current && map.hasLayer(hybridLabelsRef.current)) map.removeLayer(hybridLabelsRef.current);
    const selectedLayer = mapTheme === 'hybrid' ? layers.satellite : layers[mapTheme];
    if (!selectedLayer) return;
    selectedLayer.addTo(map);
    if (mapTheme === 'hybrid') hybridLabelsRef.current?.addTo(map);
  }, [mode, mapTheme, mapReady]);

  // Marker posisi pengguna dipisahkan dari layer laporan rukyat.
  useEffect(() => {
    const map = mapInstance.current;
    const L = leafletRef.current;
    if (!map || !L || mode !== 'map') return;
    if (userMarkerRef.current) map.removeLayer(userMarkerRef.current);
    if (userAccuracyRef.current) map.removeLayer(userAccuracyRef.current);
    userMarkerRef.current = null;
    userAccuracyRef.current = null;
    if (!currentLocation) return;
    const point = [currentLocation.latitude, currentLocation.longitude];
    if (currentLocation.accuracy !== null && currentLocation.accuracy > 0) userAccuracyRef.current = L.circle(point, {
      radius: currentLocation.accuracy,
      color: '#60a5fa', weight: 1, opacity: .8,
      fillColor: '#3b82f6', fillOpacity: .12,
    }).addTo(map);
    userMarkerRef.current = L.marker(point, {
      zIndexOffset: 1000,
      icon: L.divIcon({
        className: 'pfi-user-location-marker',
        html: '<span class="pfi-user-location-pulse"></span><span class="pfi-user-location-core"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8 20.5 21l-8.5-4.7L3.5 21 12 2.8Z" fill="white" stroke="#dbeafe" stroke-width="1.1" stroke-linejoin="round"/></svg></span>',
        iconSize: [30, 30], iconAnchor: [15, 15],
      }),
    }).addTo(map);
    userMarkerRef.current.bindTooltip(t('Posisi saya · GPS', 'My location · GPS'), { direction: 'top' });
  }, [mode, currentLocation, mapReady, lang]);

  const startDetailDrag = (event) => { detailDragStart.current = event.touches[0].clientY; detailDragDistance.current = 0; setDetailDragY(0); };
  const moveDetailDrag = (event) => { if (detailDragStart.current === null) return; const distance = event.touches[0].clientY - detailDragStart.current; detailDragDistance.current = distance; setDetailDragY(Math.max(-120, distance)); };
  const endDetailDrag = () => {
    const distance = detailDragDistance.current;
    if (distance > 130 && detailSheet === 'peek') setSelected(null);
    else if (distance > 70) setDetailSheet('peek');
    else if (distance < -55) setDetailSheet('expanded');
    detailDragStart.current = null; detailDragDistance.current = 0; setDetailDragY(0);
  };

  const openCoordinates = selected
    ? 'https://www.openstreetmap.org/?mlat=' + encodeURIComponent(selected.latitude) + '&mlon=' + encodeURIComponent(selected.longitude) + '#map=10/' + encodeURIComponent(selected.latitude) + '/' + encodeURIComponent(selected.longitude)
    : '';

  return (
    <div className="page-wrap pfi-live-page">
      <style>{".pfi-observatory-scene{position:relative;isolation:isolate;overflow:hidden;background:radial-gradient(ellipse at 50% 45%,#102b50 0%,#050d1c 58%,#02050d 100%);border-radius:18px}\n.pfi-observatory-scene:before{content:'';position:absolute;inset:0;z-index:1;pointer-events:none;background:radial-gradient(ellipse at 50% 48%,transparent 34%,rgba(1,5,15,.28) 100%)}\n.pfi-cosmos-stars{position:absolute;inset:0;z-index:0;pointer-events:none;background-image:radial-gradient(1px 1px at 8% 18%,#fff 98%,transparent),radial-gradient(1.5px 1.5px at 22% 72%,#9dcaff 98%,transparent),radial-gradient(1px 1px at 76% 22%,#fff 98%,transparent),radial-gradient(2px 2px at 88% 64%,#d7e9ff 98%,transparent),radial-gradient(1px 1px at 56% 12%,#fff 98%,transparent),radial-gradient(1px 1px at 42% 86%,#9dcaff 98%,transparent);background-size:310px 260px;animation:pfiStarDrift 90s linear infinite;opacity:.72}\n@keyframes pfiStarDrift{from{transform:translate3d(0,0,0)}to{transform:translate3d(-30px,18px,0)}}\n.pfi-observatory-hud{position:absolute;z-index:3;top:14px;left:14px;width:min(270px,calc(100% - 28px));padding:13px;border:1px solid rgba(133,183,232,.22);border-radius:14px;background:rgba(4,13,27,.76);backdrop-filter:blur(14px);box-shadow:0 12px 38px rgba(0,0,0,.28);color:#eaf4ff}\n.pfi-hud-heading{display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:10px}.pfi-hud-heading span{font-size:10px;letter-spacing:1.2px;font-weight:800;color:#9ecbff}.pfi-hud-heading i{display:inline-block;width:7px;height:7px;border-radius:50%;background:#65e6ad;box-shadow:0 0 10px #65e6ad;margin-right:6px}.pfi-hud-heading small,.pfi-sky-source{font-size:9px;color:#9fb2c9}\n.pfi-sky-site{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:10px;color:#b7c9dc;margin-bottom:10px}.pfi-sky-site select{max-width:62%;min-width:0;background:#10233c;color:#eaf4ff;border:1px solid #294565;border-radius:7px;padding:6px;font-size:10px}\n.pfi-sky-readouts{display:grid;grid-template-columns:1fr 1fr;gap:7px}.pfi-sky-readouts>div{min-width:0;padding:8px;border-radius:9px;background:rgba(27,53,82,.58);border:1px solid rgba(142,184,225,.12)}.pfi-sky-readouts>div:last-child{grid-column:1/-1}.pfi-sky-readouts span,.pfi-sky-readouts small{display:block;font-size:9px;color:#a9c1db}.pfi-sky-readouts b{display:block;font-size:17px;line-height:1.3;color:#fff;margin:3px 0}.pfi-sky-readouts>div:last-child b{font-size:13px}.pfi-sky-source{display:block;margin-top:9px;line-height:1.4}\n.pfi-iss-marker{position:relative;display:flex;align-items:center;gap:5px;color:#07111e;font-size:9px;font-weight:900;letter-spacing:.6px;transform:translate(-50%,-50%)}.pfi-iss-marker b{padding:3px 6px;border-radius:5px;background:#65e6ff;box-shadow:0 0 14px rgba(101,230,255,.75)}.pfi-iss-pulse{width:8px;height:8px;border-radius:50%;background:#65e6ff;box-shadow:0 0 0 4px rgba(101,230,255,.2),0 0 12px #65e6ff;animation:pfiIssPulse 1.8s ease-out infinite}@keyframes pfiIssPulse{0%{box-shadow:0 0 0 2px rgba(101,230,255,.45),0 0 8px #65e6ff}100%{box-shadow:0 0 0 13px rgba(101,230,255,0),0 0 15px #65e6ff}}.pfi-horizon{display:flex;align-items:center;gap:10px;margin-top:9px;padding:8px;border:1px solid rgba(142,184,225,.14);border-radius:10px;background:rgba(5,17,32,.52)}\n.pfi-horizon svg{width:112px;height:112px;flex:0 0 112px;overflow:visible}\n.pfi-horizon-legend{display:grid;gap:7px;min-width:0}.pfi-horizon-legend span{display:flex;align-items:center;gap:6px;font-size:9px;color:#b9cce0}.pfi-horizon-legend i{width:7px;height:7px;border-radius:50%;display:inline-block;flex:0 0 7px}.pfi-horizon-legend b{color:#fff;font-size:11px;margin-left:auto}\n@media(max-width:600px){.pfi-horizon svg{width:94px;height:94px;flex-basis:94px}}\n@media(max-width:600px){.pfi-observatory-scene{display:flex;flex-direction:column;gap:10px;padding:12px;min-height:0}.pfi-observatory-hud{position:relative!important;inset:auto!important;top:auto!important;left:auto!important;right:auto!important;bottom:auto!important;order:0;width:100%!important;max-width:none;padding:12px;margin:0;border-radius:13px}.pfi-globe-canvas{order:1;width:100%;height:clamp(290px,90vw,380px)!important;min-height:290px;max-height:380px;border-radius:14px}.pfi-globe-hint{position:relative!important;inset:auto!important;order:2;display:flex;gap:7px 12px;padding:3px 2px 2px;background:none;text-align:center}.pfi-globe-hint span{font-size:8px;letter-spacing:.65px}.pfi-sky-site{gap:6px}.pfi-sky-site select{max-width:66%;padding:7px;font-size:11px}.pfi-sky-readouts{gap:6px}.pfi-sky-readouts>div{padding:8px}.pfi-sky-readouts b{font-size:16px}.pfi-horizon{gap:8px;padding:7px}.pfi-horizon svg{width:88px;height:88px;flex-basis:88px}.pfi-horizon-legend{gap:5px}.pfi-horizon-legend span{font-size:8px}.pfi-horizon-legend b{font-size:10px}}"}</style>
      <div className="page-head">
        <div className="eyebrow"><i /> {t('PUSAT PEMANTAUAN RUKYAT', 'RUKYAT MONITORING CENTRE')}</div>
        <h1>{t('Jaringan Pengamatan Hilal', 'Crescent Observation Network')}</h1>
        <p>{t('Pantau hingga 500 laporan rukyat publik terverifikasi terbaru di peta. Data diperbarui otomatis setiap 30 detik saat online.', 'Explore up to 500 recent verified public rukyat reports. Data refreshes every 30 seconds while online.')}</p>
      </div>

      <section className="pfi-live-panel">
        <header className="pfi-live-header">
          <div className="pfi-live-title">
            <span className="pfi-live-eyebrow"><Activity size={13}/> {t('PANTAUAN JARINGAN PFI', 'PFI NETWORK MONITOR')}</span>
            <h2>{t('Bumi dalam pantauan', 'Earth under observation')}</h2>
            <p>{t('Pilih mode visualisasi', 'Choose visualization mode')}</p>
          </div>
          <div className="pfi-live-switch" role="group" aria-label={t('Mode tampilan', 'Display mode')}>
            <button type="button" className={mode === 'globe' ? 'active' : ''} onClick={() => { setMode('globe'); setLibraryError(''); }} aria-pressed={mode === 'globe'}><Globe2 size={17}/>{t('Globe 3D', '3D Globe')}</button>
            <button type="button" className={mode === 'map' ? 'active' : ''} onClick={() => { setMode('map'); setLibraryError(''); }} aria-pressed={mode === 'map'}><MapIcon size={17}/>{t('Peta 2D', '2D Map')}</button>
          </div>
        </header>

        <div className="pfi-live-toolbar">
          {offlineReports && <span role="status">{t('Data offline mungkin tidak terbaru.', 'Offline data may be out of date.')}</span>}<span className="pfi-live-status"><i/> {t('DATA PFI', 'PFI DATA')} · {t('TERVERIFIKASI', 'VERIFIED')}</span>{mode === 'globe' && issPosition && <span className="pfi-live-updated"><Satellite size={13}/> ISS · {issPosition.altitudeKm.toFixed(0)} km</span>}
          <span className="pfi-live-updated"><Clock3 size={13}/>{lastUpdated ? t('Diperbarui ', 'Updated ') + formatDate(lastUpdated) : t('Menunggu data', 'Waiting for data')}</span>
        </div>

        {loading && <div className="pfi-refresh-orbit" role="status" aria-live="polite"><div className="pfi-refresh-system" aria-hidden="true"><i className="orbit orbit-a"><b/></i><i className="orbit orbit-b"><b/></i><span className="pfi-refresh-logo"><img src="/images/pfi-brand.png" alt=""/></span></div><strong>{t('Memperbarui jaringan rukyat…','Refreshing the rukyat network…')}</strong><small>{t('Mengambil laporan terbaru dan memperbarui titik peta','Fetching the latest reports and updating map markers')}</small></div>}

        {mode === 'globe' ? <div key="globe-view" className="pfi-globe-wrap pfi-observatory-scene"><div className="pfi-cosmos-stars" aria-hidden="true"/><div ref={globeHost} className="pfi-globe-canvas"/><div className="pfi-observatory-hud"><div className="pfi-hud-heading"><span><i/> {t('OBSERVATORIUM LANGIT', 'SKY OBSERVATORY')}</span><small>{skyNow.toLocaleTimeString(lang === 'en' ? 'en-GB' : 'id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: skySite.offset === 9 ? 'Asia/Jayapura' : skySite.offset === 8 ? 'Asia/Makassar' : 'Asia/Jakarta' })} {skySite.offset === 9 ? 'WIT' : skySite.offset === 8 ? 'WITA' : 'WIB'}</small></div><label className="pfi-sky-site">{t('Lokasi acuan', 'Reference site')}<select value={skySiteId} onChange={(event) => setSkySiteId(event.target.value)} aria-label={t('Pilih lokasi acuan astronomi', 'Choose astronomical reference site')}>{SITES.map((site) => <option key={site.id} value={site.id}>{site.city} · {site.region}</option>)}</select></label><div className="pfi-sky-readouts"><div><span>☀ {t('MATAHARI', 'SUN')}</span><b>{skyData.valid ? skyNumber(skyData.sun.alt) : '—'}</b><small>Alt {skyData.valid ? skyNumber(skyData.sun.alt) : '—'} · Az {skyData.valid ? skyNumber(skyData.sun.az) : '—'}</small></div><div><span>☾ {t('BULAN', 'MOON')}</span><b>{skyData.valid ? skyNumber(skyData.moon.alt) : '—'}</b><small>Alt {skyData.valid ? skyNumber(skyData.moon.alt) : '—'} · Az {skyData.valid ? skyNumber(skyData.moon.az) : '—'}</small></div><div><span>{t('FASE BULAN', 'MOON PHASE')}</span><b>{phaseLabel}</b><small>{skyData.valid ? skyData.phase.illumination.toFixed(1) + '% ' + t('terang', 'illuminated') : '—'}</small></div></div><div className="pfi-horizon"><svg viewBox="0 0 200 200" role="img" aria-label={t('Diagram posisi Matahari dan Bulan di kubah langit', 'Sun and Moon positions on the sky dome')}><circle cx="100" cy="100" r="72" fill="rgba(98,157,216,.08)" stroke="rgba(174,211,247,.55)" strokeWidth="1.2"/><circle cx="100" cy="100" r="48" fill="none" stroke="rgba(174,211,247,.22)" strokeDasharray="3 4"/><circle cx="100" cy="100" r="24" fill="none" stroke="rgba(174,211,247,.18)" strokeDasharray="2 4"/><path d="M100 20V180 M20 100H180" stroke="rgba(174,211,247,.18)" strokeWidth="1"/><path d="M100 28 L96 36 L104 36 Z" fill="#d8eaff"/><text x="100" y="13" fill="#d8eaff" fontSize="9" textAnchor="middle">U</text><text x="188" y="103" fill="#d8eaff" fontSize="9" textAnchor="middle">T</text><text x="100" y="194" fill="#d8eaff" fontSize="9" textAnchor="middle">S</text><text x="12" y="103" fill="#d8eaff" fontSize="9" textAnchor="middle">B</text>{sunPoint && <g><circle cx={sunPoint.x} cy={sunPoint.y} r="7" fill="#ffc857" stroke="#fff0b3" strokeWidth="1.5"/><circle cx={sunPoint.x} cy={sunPoint.y} r="12" fill="none" stroke="rgba(255,200,87,.4)"/></g>}{moonPoint && <g><circle cx={moonPoint.x} cy={moonPoint.y} r="6" fill="#a9d7ff" stroke="#e4f4ff" strokeWidth="1.5"/></g>}</svg><div className="pfi-horizon-legend"><span><i style={{background:'#ffc857'}}/>☀ {t('Matahari', 'Sun')} <b>{skyData.valid ? skyNumber(skyData.sun.az) : '—'}</b></span><span><i style={{background:'#a9d7ff'}}/>☾ {t('Bulan', 'Moon')} <b>{skyData.valid ? skyNumber(skyData.moon.az) : '—'}</b></span><small>{t('Titik di dalam lingkaran menunjukkan benda langit di atas ufuk.', 'Points inside the circle indicate objects above the horizon.')}</small></div></div><small className="pfi-sky-source">{t('Posisi dihitung secara astronomis untuk lokasi acuan terpilih; bukan data teleskop live.', 'Positions are astronomically calculated for the selected reference site; not live telescope data.')}</small></div><div className="pfi-globe-hint"><span>{t('GESER UNTUK MEMUTAR', 'DRAG TO ROTATE')}</span><span>{t('SCROLL / CUBIT UNTUK ZOOM', 'SCROLL / PINCH TO ZOOM')}</span></div></div> : <div key="map-view" className="pfi-map-view">
          <div className="pfi-map-controls">
            <label className="pfi-map-theme-tools" htmlFor="pfi-map-theme"><span>{t('Tampilan peta','Map style')}</span><select id="pfi-map-theme" value={mapTheme} onChange={(event) => {setMapTheme(event.target.value);setLibraryError('');}}><option value="street">{t('Peta jalan','Street map')}</option><option value="satellite">{t('Satelit','Satellite')}</option><option value="hybrid">{t('Satelit + label','Satellite + labels')}</option><option value="topo">{t('Topografi','Topographic')}</option><option value="terrain">{t('Relief medan','Terrain')}</option></select></label>
            <div className="pfi-map-buttons"><button type="button" className="pfi-locate-button" onClick={locateMe} disabled={locating}><LocateFixed size={17}/>{locating ? t('Mencari GPS…','Locating…') : t('Lokasi saya','My location')}</button><button type="button" className="pfi-locate-button" disabled={!mapReady} onClick={()=>mapInstance.current?.setView([-2.5,118],4.5)}>{t('Lihat Indonesia','Show Indonesia')}</button></div>
          </div>
          {(currentLocation || locationError) && <div className="pfi-map-location-status" role="status">{locationError || (currentLocation.accuracy !== null ? `${t('Akurasi GPS','GPS accuracy')} ±${Math.round(currentLocation.accuracy)} m` : t('Akurasi GPS tidak tersedia','GPS accuracy unavailable'))}</div>}
          <div className="pfi-map-wrap"><div ref={mapHost} className="pfi-leaflet-map" role="region" aria-label={t('Peta laporan rukyat 2D','2D rukyat report map')}/></div>
          <p className="pfi-map-hint">{t('Geser peta dan gunakan tombol + / − atau cubit untuk memperbesar. Titik biru menunjukkan GPS Anda; titik kuning menunjukkan laporan terverifikasi. Peta dasar memerlukan internet.','Drag the map and use + / − or pinch to zoom. Blue marks your GPS location; yellow marks verified reports. Basemap tiles require internet.')}</p>
        </div>}

        {mode === 'globe' && issError && <div className="pfi-map-error"><Satellite size={18}/><span>{t('Data orbit ISS tidak tersedia. Globe tetap menampilkan data rukyat.', 'ISS orbital data unavailable. The globe will still show rukyat data.')} ({issError})</span></div>}
        {libraryError && <div className="pfi-map-error" role="status"><Satellite size={18}/><span>{libraryError}</span>{mode === 'map' && <button type="button" className="pfi-locate-button" onClick={()=>{setLibraryError('');setMapRevision(value=>value+1);}}>{t('Muat ulang peta','Reload map')}</button>}</div>}

        <div className="pfi-live-footer">
          <div className="pfi-live-count"><b>{located.length}</b><span>{t('TITIK RUKYAT TERVERIFIKASI', 'VERIFIED RUKYAT SITES')}</span></div>
          <div className="pfi-live-actions">
            <label className="pfi-auto-refresh"><input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)}/>{t('Pembaruan otomatis', 'Auto refresh')}</label>
            <button type="button" className={loading?'is-refreshing':''} onClick={() => loadReports()} disabled={loading}><RefreshCw size={15}/>{loading?t('Memperbarui…','Refreshing…'):t('Segarkan', 'Refresh')}</button>
          </div>
        </div>

        {selected && <div className={`pfi-live-detail pfi-map-bottom-sheet ${detailSheet}`} style={detailDragY ? { transform: `translateY(${Math.max(0, detailDragY)}px)`, transition: 'none' } : undefined}>
          <button type="button" className="pfi-sheet-handle" aria-label={detailSheet === 'expanded' ? t('Ciutkan detail', 'Collapse details') : t('Perluas detail', 'Expand details')} onClick={() => setDetailSheet(value => value === 'expanded' ? 'peek' : 'expanded')} onTouchStart={startDetailDrag} onTouchMove={moveDetailDrag} onTouchEnd={endDetailDrag}><i/></button>
          <button type="button" className="pfi-detail-close" onClick={() => setSelected(null)} aria-label={t('Tutup detail', 'Close details')}><X size={18}/></button>
          <div className="pfi-sheet-visual"><img src={selected.photo || '/images/telescope-dusk.webp'} alt={selected.photo ? t('Foto laporan rukyat', 'Rukyat report photo') : t('Ilustrasi pengamatan hilal', 'Crescent observation illustration')} loading="lazy"/><span>{selected.photo?t('Foto laporan terverifikasi','Verified report photo'):t('Ilustrasi observasi PFI','PFI observation illustration')}</span></div>
          <span className="pfi-live-eyebrow">{t('LAPORAN RUKYAT TERVERIFIKASI', 'VERIFIED RUKYAT REPORT')}</span>
          <h3>{selected.city || selected.title || t('Lokasi pengamatan', 'Observation location')}</h3>
          <p>{selected.title || selected.body || ''}</p>
          <div className="pfi-detail-grid">
            <span><small>{t('Pengamat', 'Observer')}</small><b>{selected.author || '—'}</b></span>
            <span><small>{t('Waktu pengamatan', 'Observation time')}</small><b>{formatDate(selected.observedAt || selected.date)}</b></span>
            <span><small>{t('Koordinat', 'Coordinates')}</small><b>{Number(selected.latitude).toFixed(5)}, {Number(selected.longitude).toFixed(5)}</b></span>
            <span><small>{t('Cuaca', 'Weather')}</small><b>{selected.weather || '—'}</b></span>
            <span><small>{t('Hasil pengamatan', 'Observation result')}</small><b>{selected.visibility || t('Belum dicantumkan', 'Not provided')}</b></span>
            <span><small>{t('Instrumen', 'Instrument')}</small><b>{selected.instrument || '—'}</b></span>
            <span><small>{t('Akurasi koordinat GPS', 'GPS coordinate accuracy')}</small><b>{Number.isFinite(Number(selected.accuracyMeters)) && selected.accuracyMeters !== null && selected.accuracyMeters !== '' ? '±' + Math.round(Number(selected.accuracyMeters)) + ' m' : t('Tidak tersedia', 'Not available')}</b></span>
          </div>
          <a className="pfi-coordinate-link" href={openCoordinates} target="_blank" rel="noreferrer"><ExternalLink size={15}/>{t('Buka lokasi pada OpenStreetMap', 'Open location in OpenStreetMap')}</a>
        </div>}
      </section>

      <div className="pfi-map-explainers">
        <div className="pfi-live-explain pfi-beginner-explain"><Satellite size={19}/><span><b>{t('Apa itu ISS?', 'What is the ISS?')}</b>{t('ISS adalah Stasiun Luar Angkasa Internasional—laboratorium berawak yang mengelilingi Bumi pada ketinggian sekitar 400 km. Garis biru memperkirakan jalur yang akan dilewatinya. ISS ditampilkan sebagai pengetahuan astronomi tambahan dan tidak menentukan terlihat atau tidaknya hilal.', 'The ISS is the International Space Station—a crewed laboratory orbiting Earth at roughly 400 km altitude. The blue line estimates its path. It is shown as additional astronomy education and does not determine crescent visibility.')}</span></div>
        <div className="pfi-live-explain"><MapPin size={19}/><span><b>{t('Cara membaca peta', 'How to read the map')}</b>{t('Titik kuning adalah lokasi laporan rukyat yang telah diperiksa dan disetujui. Pilih titik untuk melihat pengamat, waktu, cuaca, hasil, dan foto lapangan.', 'Yellow points mark reviewed and approved rukyat reports. Select a point to view the observer, time, weather, result, and field photo.')}</span></div>
        <details className="pfi-technical-note"><summary>{t('Seberapa akurat posisi ISS?', 'How accurate is the ISS position?')}</summary><p>{t('Posisi dan jalur biru dihitung dari data orbit publik. Jalur ini merupakan perkiraan yang dapat sedikit berbeda dari posisi sebenarnya dan bukan sinyal lokasi langsung dari ISS.', 'The position and blue path are calculated from public orbital data. The path is an estimate that may differ slightly from the actual position and is not a live location signal from the ISS.')}</p></details>
      </div>

      <section className="card pfi-report-list-card">
        <div className="card-header"><h2>{t('Laporan Rukyat Terbaru', 'Latest Rukyat Reports')}</h2><span className="pfi-report-total">{reports.length}</span></div>
        <div className="card-body">
          {loading ? <div className="pfi-report-empty">{t('Memuat data laporan…', 'Loading reports…')}</div> :
            reports.length === 0 ? <div className="pfi-report-empty"><MapPin size={28}/><b>{t('Belum ada titik pengamatan terverifikasi', 'No verified observation markers yet')}</b><span>{t('Lokasi akan muncul otomatis setelah laporan rukyat berkoordinat disetujui reviewer.', 'Locations will appear after geotagged rukyat reports are approved by a reviewer.')}</span></div> :
            <div className="pfi-report-list">{reports.map((report) => <button key={report.id} type="button" className={selected?.id === report.id ? 'pfi-report-row selected' : 'pfi-report-row'} onClick={() => { setSelected(report); if (mode === 'map' && mapInstance.current) mapInstance.current.setView([Number(report.latitude), Number(report.longitude)], 8); if (mode === 'globe' && globeInstance.current) globeInstance.current.pointOfView({ lat: Number(report.latitude), lng: Number(report.longitude), altitude: 1.2 }, 900); }}>
              <span className="pfi-report-dot"/><span className="pfi-report-text"><b>{report.city || report.title}</b><small>{report.author || '—'} · {formatDate(report.observedAt || report.date)}</small></span><span className="pfi-verified-tag">{t('VERIFIED', 'VERIFIED')}</span>
            </button>)}</div>
          }
        </div>
      </section>
    </div>
  );
}
