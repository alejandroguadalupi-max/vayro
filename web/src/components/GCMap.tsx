'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import type { LayerGroup, Map as LMap, Marker } from 'leaflet';
import data from '@/data/gc-map.json';
import { GC_BOUNDS, ZONES, type ZoneId } from '@/lib/gc';

export type Spot = { id: string; name: string; lat: number; lng: number; count?: number; mine?: boolean; hot?: boolean; featured?: boolean };

type MapData = { island: [number, number][][]; roads: [number, number][][]; towns: { n: string; lat: number; lng: number; big: boolean }[] };
const D = data as MapData;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * Mapa limpio de Gran Canaria: la silueta de la isla, las autopistas muy suaves, los pueblos
 * y las discotecas. Nada más (sin calles, tiendas ni restaurantes). Datos de OpenStreetMap.
 */
export function GCMap({
  spots, selected, onPick, zone = 'todo', addMode = false, point, onPoint, tall = false,
}: {
  spots: Spot[];
  selected?: string | null;
  onPick?: (id: string) => void;
  zone?: ZoneId;
  addMode?: boolean;
  point?: { lat: number; lng: number } | null;
  onPoint?: (p: { lat: number; lng: number }) => void;
  tall?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const pin = useRef<Marker | null>(null);
  const L = useRef<typeof import('leaflet') | null>(null);
  const cb = useRef({ onPick, onPoint, addMode });
  useEffect(() => {
    cb.current = { onPick, onPoint, addMode };
  });

  useEffect(() => {
    let dead = false;
    (async () => {
      const lib = await import('leaflet');
      if (dead || !box.current || map.current) return;
      L.current = lib;
      const css = getComputedStyle(box.current);
      const v = (n: string, d: string) => css.getPropertyValue(n).trim() || d;
      const [[s, w], [n, e]] = GC_BOUNDS;
      const m = lib.map(box.current, {
        zoomControl: false,
        attributionControl: true,
        maxBounds: [[s - 0.25, w - 0.35], [n + 0.25, e + 0.35]],
        maxBoundsViscosity: 0.8,
        minZoom: 9,
        maxZoom: 17,
        zoomSnap: 0.5,
      });
      m.attributionControl.setPrefix(false);
      m.attributionControl.addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>');
      lib.polygon(D.island, { color: v('--gcm-coast', '#3a2a31'), weight: 1.4, fillColor: v('--gcm-land', '#1d1418'), fillOpacity: 1, interactive: false }).addTo(m);
      lib.polyline(D.roads, { color: v('--gcm-road', '#4a3640'), weight: 1.6, opacity: 0.75, interactive: false, smoothFactor: 1.5 }).addTo(m);
      for (const t of D.towns) {
        lib.marker([t.lat, t.lng], {
          icon: lib.divIcon({ html: `<span>${esc(t.n)}</span>`, className: `gcm-town${t.big ? ' big' : ''}`, iconSize: [0, 0] }),
          interactive: false,
          keyboard: false,
        }).addTo(m);
      }
      const z = ZONES.find((x) => x.id === zone) ?? ZONES[0];
      m.setView(z.center, z.zoom);
      const zoomClass = () => {
        const el = box.current;
        if (!el) return;
        const k = m.getZoom();
        el.classList.toggle('z-far', k < 11);
        el.classList.toggle('z-near', k >= 12);
        el.classList.toggle('z-close', k >= 15);
      };
      m.on('zoomend', zoomClass);
      zoomClass();
      lib.control.zoom({ position: 'bottomright' }).addTo(m);
      m.on('click', (ev) => {
        if (cb.current.addMode) cb.current.onPoint?.({ lat: ev.latlng.lat, lng: ev.latlng.lng });
      });
      layer.current = lib.layerGroup().addTo(m);
      map.current = m;
      draw();
      drawPoint();
    })();
    return () => {
      dead = true;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const z = ZONES.find((x) => x.id === zone);
    if (z) map.current?.flyTo(z.center, z.zoom, { duration: 0.6 });
  }, [zone]);

  function draw() {
    const lib = L.current;
    if (!lib || !layer.current) return;
    layer.current.clearLayers();
    const sorted = [...spots].sort((a, b) => (a.count ?? 0) - (b.count ?? 0));
    for (const p of sorted) {
      const c = p.count ?? 0;
      const sel = p.id === selected;
      const cls = `gcm-spot${c ? ' has' : ''}${p.hot ? ' hot' : ''}${p.mine ? ' mine' : ''}${sel ? ' sel' : ''}${p.featured ? ' feat' : ''}`;
      const size = c ? Math.min(46, 28 + Math.sqrt(c) * 4) : 16;
      const html = `<span class="${cls}" style="--s:${size}px">${c ? `<b>${c}</b>` : ''}</span><em class="gcm-name">${esc(p.name)}</em>`;
      const mk = lib.marker([p.lat, p.lng], {
        icon: lib.divIcon({ html, className: 'gcm-icon', iconSize: [size, size], iconAnchor: [size / 2, size / 2] }),
        title: p.name,
        riseOnHover: true,
        zIndexOffset: (sel ? 2000 : 0) + (p.mine ? 1000 : 0) + c * 5,
      });
      mk.on('click', () => cb.current.onPick?.(p.id));
      mk.addTo(layer.current);
    }
  }
  function drawPoint() {
    const lib = L.current;
    if (!lib || !map.current) return;
    pin.current?.remove();
    pin.current = null;
    if (!point) return;
    pin.current = lib.marker([point.lat, point.lng], {
      icon: lib.divIcon({ html: '<span class="gcm-new">📍</span>', className: 'gcm-icon', iconSize: [36, 36], iconAnchor: [18, 34] }),
      zIndexOffset: 5000,
    }).addTo(map.current);
  }

  useEffect(draw, [spots, selected]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(drawPoint, [point?.lat, point?.lng]);

  return <div ref={box} className={`gcm${tall ? ' tall' : ''}${addMode ? ' adding' : ''}`} role="application" aria-label="Mapa de discotecas de Gran Canaria" />;
}
