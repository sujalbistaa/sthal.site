import { Map as GLMap, Marker, Popup, addProtocol, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { ExpressionSpecification, GeoJSONSource, StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Protocol } from 'pmtiles';
import type { PlantFeature } from '../lib/plants';

export interface Atlas {
  filter(ids: Set<string>): void;
  select(id: string): void;
  clear(): void;
  zoom(by: 1 | -1): void;
}
interface Options {
  container: HTMLElement;
  bounds: [number, number, number, number];
  plants: PlantFeature[];
  card(plant: PlantFeature): HTMLElement;
  onSelect(id: string | null): void;
}

const TOWNS: [string, number, number, number][] = [
  // name, lon, lat, zoom from which it is shown
  ['Kathmandu', 85.324, 27.717, 5.4],
  ['Pokhara', 83.985, 28.209, 6.8],
  ['Biratnagar', 87.283, 26.455, 5],
  ['Nepalgunj', 81.617, 28.05, 5],
  ['Dhangadhi', 80.6, 28.69, 6.4],
  ['Surkhet', 81.63, 28.6, 6.4],
  ['Jumla', 82.183, 29.275, 5],
  ['Butwal', 83.448, 27.7, 6.4],
  ['Bharatpur', 84.43, 27.68, 6.4],
  ['Janakpur', 85.925, 26.729, 6.4],
];
const BASINS: [string, number, number][] = [
  ['Mahakali', 80.42, 29.42],
  ['Karnali', 81.85, 29.5],
  ['Gandaki', 84.05, 28.75],
  ['Koshi', 87.2, 27.45],
];

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function style(plants: PlantFeature[]): StyleSpecification {
  const size = (k: number, min: number): ExpressionSpecification => ['max', min, ['*', k, ['sqrt', ['get', 'capacity_mw']]]];
  const rank = (a: number, b: number, c: number, d: number): ExpressionSpecification => ['match', ['get', 'rank'], 1, a, 2, b, 3, c, d];
  return {
    version: 8,
    sources: {
      base: { type: 'vector', url: `pmtiles://${location.origin}/tiles/nepal.pmtiles` },
      nepal: { type: 'geojson', data: '/data/nepal.json' },
      rivers: { type: 'geojson', data: '/data/rivers.json' },
      plants: { type: 'geojson', data: { type: 'FeatureCollection', features: plants }, promoteId: 'id' },
    },
    layers: [
      { id: 'paper', type: 'background', paint: { 'background-color': token('--paper') } },
      { id: 'land', type: 'fill', source: 'nepal', paint: { 'fill-color': token('--surface') } },
      { id: 'lakes', type: 'fill', source: 'base', 'source-layer': 'water', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': token('--data-1') } },
      {
        id: 'streams', type: 'line', source: 'base', 'source-layer': 'water', minzoom: 7.5,
        filter: ['==', ['geometry-type'], 'LineString'],
        paint: { 'line-color': token('--data-3'), 'line-width': 0.5, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 7.5, 0, 8.5, 0.8] },
      },
      {
        id: 'rivers', type: 'line', source: 'rivers',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': token('--data-3'),
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, rank(1, 0.7, 0.5, 0.3), 7, rank(1.5, 1, 0.7, 0.5)],
          'line-opacity': ['match', ['get', 'rank'], 4, 0.7, 1],
        },
      },
      { id: 'border', type: 'line', source: 'nepal', paint: { 'line-color': token('--hairline'), 'line-width': 1 } },
      {
        id: 'plants', type: 'circle', source: 'plants',
        layout: { 'circle-sort-key': ['-', 0, ['get', 'capacity_mw']] },
        paint: {
          'circle-color': token('--data-5'),
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, size(0.7, 2.5), 7, size(1.3, 4), 11, size(2.6, 8)],
          'circle-stroke-color': ['case', ['boolean', ['feature-state', 'on'], false], token('--ink'), ['==', ['get', 'status'], 'flood_affected_2026'], token('--risk'), token('--paper')],
          'circle-stroke-width': ['case', ['boolean', ['feature-state', 'on'], false], 2, ['==', ['get', 'status'], 'flood_affected_2026'], 2, 1],
        },
      },
    ],
  };
}

export function createAtlas({ container, bounds, plants, card, onSelect }: Options): Atlas {
  setWorkerUrl(workerUrl);
  addProtocol('pmtiles', new Protocol().tile);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = matchMedia('(min-width: 64rem)').matches;
  const padding = wide ? { top: 24, right: 24, bottom: 64, left: 24 } : { top: 16, right: 12, bottom: 120, left: 12 };
  const map = new GLMap({
    container,
    style: style(plants),
    bounds,
    fitBoundsOptions: { padding },
    minZoom: 3.8,
    maxZoom: 11.5,
    maxBounds: [bounds[0] - 6, bounds[1] - 14, bounds[2] + 6, bounds[3] + 14],
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
    fadeDuration: 0,
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();

  const label = (text: string, at: [number, number], kind: string) => {
    const el = document.createElement('span');
    el.className = `map-label ${kind}`;
    el.textContent = text;
    el.setAttribute('aria-hidden', 'true');
    new Marker({ element: el, anchor: kind === 'town' ? 'left' : 'center' }).setLngLat(at).addTo(map);
    return el;
  };
  BASINS.forEach(([name, lon, lat]) => label(name, [lon, lat], 'basin'));
  const towns = TOWNS.map(([name, lon, lat, from]) => ({ el: label(name, [lon, lat], 'town'), from }));
  const showTowns = () => towns.forEach((t) => (t.el.hidden = map.getZoom() < t.from));
  map.on('zoom', showTowns);
  showTowns();

  // Hover: a 1px leader line from the plant to its name
  const tip = document.createElement('div');
  tip.className = 'map-tip';
  tip.setAttribute('aria-hidden', 'true');
  tip.innerHTML = '<i></i><span></span>';
  container.append(tip);
  const tipText = tip.querySelector('span');
  const byId = new Map(plants.map((p) => [p.properties.id, p]));
  let hovered: string | null = null;

  map.on('mousemove', 'plants', (e) => {
    const id = e.features?.[0]?.properties.id as string | undefined;
    const p = id ? byId.get(id) : undefined;
    if (!p || !tipText || hovered === p.properties.id) return;
    hovered = p.properties.id;
    map.getCanvas().style.cursor = 'pointer';
    const { x, y } = map.project(p.geometry.coordinates);
    tipText.textContent = p.properties.name;
    tip.classList.toggle('flip', x > container.clientWidth - 220);
    tip.style.translate = `${x}px ${y}px`;
    tip.classList.remove('on');
    requestAnimationFrame(() => tip.classList.add('on'));
  });
  const hide = () => {
    hovered = null;
    map.getCanvas().style.cursor = '';
    tip.classList.remove('on');
  };
  map.on('mouseleave', 'plants', hide);
  map.on('movestart', hide);

  let current: string | null = null;
  let popup: Popup | null = null;
  const mark = (id: string | null) => {
    const apply = () => {
      if (current) map.setFeatureState({ source: 'plants', id: current }, { on: false });
      if (id) map.setFeatureState({ source: 'plants', id }, { on: true });
      current = id;
    };
    if (map.getSource('plants')) apply();
    else map.once('load', apply);
  };
  const clear = () => {
    const open = popup;
    popup = null;
    open?.remove();
    mark(null);
    onSelect(null);
  };
  const select = (id: string) => {
    const p = byId.get(id);
    if (!p) return;
    const open = popup;
    popup = null;
    open?.remove();
    mark(id);
    const content = card(p);
    content.querySelector('[data-close]')?.addEventListener('click', clear);
    const next = new Popup({ closeButton: false, closeOnClick: false, maxWidth: '20rem', offset: 14, className: 'map-card', focusAfterOpen: false })
      .setLngLat(p.geometry.coordinates)
      .setDOMContent(content)
      .addTo(map);
    popup = next;
    // Leave room above or below for the card.
    const camera = { center: p.geometry.coordinates, zoom: Math.max(map.getZoom(), 7.6), offset: [0, wide ? 120 : 60] as [number, number] };
    if (still) map.jumpTo({ center: camera.center, zoom: camera.zoom });
    else map.flyTo({ ...camera, duration: 800 });
    onSelect(id);
  };
  map.on('click', (e) => {
    const r = 6;
    const [hit] = map.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: ['plants'] });
    if (hit) select(hit.properties.id as string);
    else if (popup) clear();
  });

  return {
    select,
    clear,
    zoom: (by) => map.zoomTo(map.getZoom() + by, { duration: still ? 0 : 240 }),
    filter(ids) {
      const data = { type: 'FeatureCollection' as const, features: plants.filter((p) => ids.has(p.properties.id)) };
      const apply = () => map.getSource<GeoJSONSource>('plants')?.setData(data);
      if (map.getSource('plants')) void apply();
      else map.once('load', apply);
      if (current && !ids.has(current)) clear();
    },
  };
}
