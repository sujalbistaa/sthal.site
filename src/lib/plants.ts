import raw from '../../public/data/plants.geojson?raw';
import geometry from '../data/map-geometry.json';

export interface PlantProps {
  id: string;
  name: string;
  river: string;
  basin: string;
  district: string;
  capacity_mw: number;
  voltage_kv: number | null;
  owner: 'NEA' | 'NEA subsidiary' | 'Private';
  status: 'listed_operating' | 'flood_affected_2026';
  in_contingency: boolean | null;
  score: number | null;
  score_parts: Record<'curtailment' | 'eligibility' | 'fiber' | 'flood' | 'seismic' | 'winter', number> | null;
  monthly_output_mw: number[];
  output_basis: 'measured' | 'modelled';
  sources: string[];
  updated_at: string;
}
export interface PlantFeature {
  type: 'Feature';
  geometry: { type: 'Point'; coordinates: [number, number] };
  properties: PlantProps;
}

export const plants: PlantFeature[] = (JSON.parse(raw) as { features: PlantFeature[] }).features;
export const mappedMw = Math.round(plants.reduce((t, p) => t + p.properties.capacity_mw, 0));

const [west, south, east, north] = geometry.bounds as [number, number, number, number];
const rad = Math.PI / 180;
const merc = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * rad) / 2));
const k = geometry.width / ((east - west) * rad);

/** Web Mercator, in the units of the static map (1200 wide). Matches MapLibre exactly. */
export const project = ([lon, lat]: readonly [number, number]) => ({
  x: +(k * (lon - west) * rad).toFixed(1),
  y: +(k * (merc(north) - merc(lat))).toFixed(1),
});
export const bounds = { west, south, east, north };

/** Dot area is proportional to MW. */
export const radius = (mw: number) => +Math.max(1.8, Math.sqrt(mw) * 1.05).toFixed(2);
export const mw = (n: number) => (n >= 100 ? String(Math.round(n)) : String(+n.toFixed(1)));
