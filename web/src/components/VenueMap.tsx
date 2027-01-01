'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import type { LayerGroup, Map as LMap, Marker } from 'leaflet';

export type MapPin = { id: string; name: string; lat: number; lng: number; count?: number; mine?: boolean };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * Mapa de discotecas (OpenStreetMap + Leaflet, se carga solo al abrirlo).
 * Cada discoteca es un punto; si va gente, una burbuja con el número.
 * En modo "añadir", tocar el mapa deja una chincheta para marcar una discoteca nueva.
 */
export function VenueMap({
  center, km, pins, selected, onPick, addMode = false, point, onPoint,
}: {
  center: { lat: number; lng: number };
  km: number;
  pins: MapPin[];
  selected?: string | null;
  onPick?: (id: string) => void;
  addMode?: boolean;
  point?: { lat: number; lng: number } | null;
  onPoint?: (p: { lat: number; lng: number }) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const pointer = useRef<Marker | null>(null);
  const L = useRef<typeof import('leaflet') | null>(null);
  const cb = useRef({ onPick, onPoint, addMode });
  useEffect(() => {
    cb.current = { onPick, onPoint, addMode };
  });

  // Crear el mapa una vez.
  useEffect(() => {
    let dead = false;
    (async () => {
      const lib = await import('leaflet');
      if (dead || !box.current || map.current) return;
      L.current = lib;
      const m = lib.map(box.current, { zoomControl: false, attributionControl: true }).setView([center.lat, center.lng], zoomFor(km));
      lib.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
      }).addTo(m);
      lib.control.zoom({ position: 'bottomright' }).addTo(m);
      m.on('click', (e) => {
        if (cb.current.addMode) cb.current.onPoint?.({ lat: e.latlng.lat, lng: e.latlng.lng });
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
    map.current?.setView([center.lat, center.lng], zoomFor(km));
  }, [center.lat, center.lng, km]);

  function draw() {
    const lib = L.current;
    if (!lib || !layer.current) return;
    layer.current.clearLayers();
    for (const p of pins) {
      const n = p.count ?? 0;
      const cls = `vm-pin${n ? ' has' : ''}${p.mine ? ' mine' : ''}${p.id === selected ? ' sel' : ''}`;
      const html = n ? `<span class="${cls}"><b>${n}</b></span>` : `<span class="${cls}"></span>`;
      const size = n ? 34 : 14;
      const mk = lib.marker([p.lat, p.lng], {
        icon: lib.divIcon({ html, className: 'vm-icon', iconSize: [size, size], iconAnchor: [size / 2, size / 2] }),
        title: p.name,
        zIndexOffset: n * 10 + (p.id === selected ? 1000 : 0),
      });
      mk.bindTooltip(esc(p.name) + (n ? ` · ${n}` : ''), { direction: 'top', offset: [0, -size / 2] });
      mk.on('click', () => cb.current.onPick?.(p.id));
      mk.addTo(layer.current);
    }
  }
  function drawPoint() {
    const lib = L.current;
    if (!lib || !map.current) return;
    pointer.current?.remove();
    pointer.current = null;
    if (!point) return;
    pointer.current = lib.marker([point.lat, point.lng], {
      icon: lib.divIcon({ html: '<span class="vm-new">📍</span>', className: 'vm-icon', iconSize: [36, 36], iconAnchor: [18, 34] }),
      zIndexOffset: 5000,
    }).addTo(map.current);
  }

  useEffect(draw, [pins, selected]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(drawPoint, [point?.lat, point?.lng]);

  return <div ref={box} className={`vmap${addMode ? ' adding' : ''}`} role="application" aria-label="Mapa de discotecas" />;
}

function zoomFor(km: number) {
  return km <= 5 ? 13 : km <= 10 ? 12 : km <= 25 ? 11 : 10;
}
