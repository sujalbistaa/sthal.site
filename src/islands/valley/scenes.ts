import valley from '../../data/valley.json';

export type V3 = [number, number, number];

/** A line of type, placed on the stop's own picture and then left standing in the valley. */
export interface Line {
  text: string;
  /** Centre, in picture heights from the middle of the frame. */
  x: number;
  y: number;
  /** Height of a capital, as a share of the picture. */
  cap: number;
  /** How far away it stands, km. Nearer ridges pass in front. */
  far: number;
}
export interface View {
  /** East, south, height above the sea, in km. */
  eye: V3;
  look: V3;
  fov: number;
  lines: Line[];
}
/** Everything that changes with the hour and the weather. All numbers, so one stop can melt into the next. */
export interface Light {
  /** Compass direction and height of the sun or moon, degrees. */
  sun: [number, number];
  sunC: V3;
  skyHi: V3;
  skyLo: V3;
  skyK: number;
  hazeC: V3;
  haze: V3;
  cloud: [number, number, number, number];
  cirrus: number;
  stars: number;
  storm: number;
  snow: number;
  water: V3;
  /** Roughness, mud, wet ground. */
  wave: V3;
  lake: number;
  flood: number;
  quake: number;
  glowC: V3;
  glow: number;
  lamps: number;
  rain: number;
  flakes: number;
  flash: number;
  ink: V3;
  /** Exposure, bloom, saturation, contrast. */
  look: [number, number, number, number];
  tint: V3;
  shadow: V3;
}
export interface Scene {
  wide: View;
  tall: View;
  light: Light;
}

export const river = valley.river as V3[];
export const plantsAt = valley.plants as unknown as Record<string, V3>;
export const SIZE = valley.size;

/** Position on the river, km from where the map begins. */
export function along(s: number): V3 {
  const t = Math.min(Math.max(s / valley.step, 0), river.length - 1.001);
  const i = Math.floor(t);
  const f = t - i;
  const a = river[i]!;
  const b = river[i + 1]!;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

const day: Light = {
  sun: [135, 38], sunC: [3.6, 3.3, 2.9], skyHi: [0.1, 0.22, 0.5], skyLo: [0.5, 0.66, 0.85], skyK: 3.2,
  hazeC: [0.3, 0.42, 0.6], haze: [0.03, 2.2, 0.6], cloud: [3, 1, 0, 0], cirrus: 0.5, stars: 0, storm: 0, snow: 9,
  water: [0.02, 0.09, 0.1], wave: [0.1, 0, 0], lake: 0, flood: 0, quake: 0, glowC: [1, 0.6, 0.2], glow: 0, lamps: 0,
  rain: 0, flakes: 0, flash: 0, ink: [1, 1, 1], look: [1, 0.05, 1.25, 1.2], tint: [1, 1, 1], shadow: [0, 0, 0],
};
const at = (wide: View, tall: View, light: Partial<Light>): Scene => ({ wide, tall, light: { ...day, ...light } });

export const scenes: Scene[] = [
  // Sunrise, above the cloud
  at(
    { eye: [2, 61, 3.6], look: [32, 27, 5.6], fov: 24, lines: [{ text: 'How a site', x: 0, y: 0.15, cap: 0.28, far: 60 }, { text: 'is scored', x: 0, y: -0.17, cap: 0.28, far: 22 }] },
    { eye: [2, 61, 3.6], look: [32, 27, 1.2], fov: 38, lines: [{ text: 'How a site', x: 0, y: 0.27, cap: 0.15, far: 60 }, { text: 'is scored', x: 0, y: 0.1, cap: 0.15, far: 22 }] },
    { sun: [92, 5], sunC: [4.6, 2.2, 1.1], skyHi: [0.05, 0.12, 0.34], skyLo: [0.78, 0.42, 0.3], skyK: 4.5, hazeC: [0.2, 0.2, 0.32], haze: [0.03, 1.6, 1], cloud: [1.9, 0.8, 0.95, 1.4], cirrus: 0.8, look: [1, 0.05, 1.3, 1.25] },
  ),
  // Morning, a lake with nowhere to go
  at(
    { eye: [6.5, 54.2, 0.95], look: [9.6, 45.5, 1.02], fov: 38, lines: [{ text: 'Curtailed energy', x: 0, y: 0.02, cap: 0.3, far: 3.4 }] },
    { eye: [6.5, 54.2, 0.95], look: [9.6, 45.5, 0.2], fov: 48, lines: [{ text: 'Curtailed', x: 0, y: 0.25, cap: 0.14, far: 3.4 }, { text: 'energy', x: 0, y: 0.08, cap: 0.14, far: 3.4 }] },
    { sun: [108, 13], sunC: [6.6, 4.3, 2.2], skyHi: [0.07, 0.18, 0.44], skyLo: [0.82, 0.66, 0.54], hazeC: [0.22, 0.28, 0.4], haze: [0.06, 1.1, 1], cirrus: 0.9, lake: 1, wave: [0.03, 0, 0] },
  ),
  // Late afternoon
  at(
    { eye: [6.4, 50.5, 2.5], look: [13.4, 35, 2.2], fov: 30, lines: [{ text: 'Legal eligibility', x: 0, y: 0.15, cap: 0.3, far: 30 }] },
    { eye: [6.4, 50.5, 2.5], look: [13.4, 35, 0.4], fov: 44, lines: [{ text: 'Legal', x: 0, y: 0.31, cap: 0.14, far: 30 }, { text: 'eligibility', x: 0, y: 0.15, cap: 0.14, far: 11 }] },
    { sun: [262, 17], sunC: [5.6, 4, 2.3], skyHi: [0.06, 0.18, 0.48], skyLo: [0.5, 0.62, 0.76], hazeC: [0.2, 0.3, 0.44], haze: [0.055, 1.5, 1], glowC: [1, 0.1, 0.07], glow: 1, cirrus: 1 },
  ),
  // Blue hour
  at(
    { eye: [17.5, 34.5, 2.6], look: [24.5, 26, 2.5], fov: 34, lines: [{ text: 'Fiber', x: -0.5, y: 0.17, cap: 0.28, far: 12 }, { text: 'distance', x: 0.36, y: 0.17, cap: 0.28, far: 24 }] },
    { eye: [17.5, 34.5, 2.6], look: [25, 27.4, 0.9], fov: 46, lines: [{ text: 'Fiber', x: -0.06, y: 0.32, cap: 0.14, far: 30 }, { text: 'distance', x: 0, y: 0.15, cap: 0.14, far: 8 }] },
    { sun: [290, 9], sunC: [0.1, 0.12, 0.2], skyHi: [0.01, 0.028, 0.1], skyLo: [0.12, 0.14, 0.26], hazeC: [0.025, 0.04, 0.095], haze: [0.05, 1.8, 0.5], stars: 0.5, glowC: [1, 0.46, 0.12], glow: 1, lamps: 1, look: [1.5, 0.1, 1.2, 1.2] },
  ),
  // Storm
  at(
    { eye: [27.1, 24.6, 2.35], look: [28.2, 15, 2.15], fov: 38, lines: [{ text: 'Flood and', x: 0, y: 0.18, cap: 0.26, far: 3.2 }, { text: 'glacial lakes', x: 0, y: -0.12, cap: 0.26, far: 3.4 }] },
    { eye: [27.1, 24.6, 2.35], look: [28.2, 15, 0.9], fov: 50, lines: [{ text: 'Flood and', x: 0, y: 0.3, cap: 0.12, far: 3.2 }, { text: 'glacial', x: 0, y: 0.155, cap: 0.12, far: 3.2 }, { text: 'lakes', x: 0, y: 0.01, cap: 0.12, far: 3.2 }] },
    { sun: [160, 40], sunC: [1.1, 1.1, 1.05], skyHi: [0.1, 0.13, 0.17], skyLo: [0.5, 0.56, 0.6], hazeC: [0.2, 0.24, 0.27], haze: [0.13, 1.1, 0.2], storm: 1, cloud: [2.6, 0.5, 0, 0], flood: 1, water: [0.2, 0.14, 0.085], wave: [0.5, 1, 0.8], rain: 1, flash: 1, cirrus: 0, look: [1.3, 0.06, 0.95, 1.3] },
  ),
  // Sunset, looking towards the epicentre
  at(
    { eye: [35, 29, 5.2], look: [22, 20, 4.4], fov: 32, lines: [{ text: 'Earthquake', x: 0, y: 0.18, cap: 0.27, far: 60 }, { text: 'hazard', x: 0, y: -0.13, cap: 0.27, far: 13 }] },
    { eye: [35, 29, 5.2], look: [21, 21.6, 1.4], fov: 44, lines: [{ text: 'Earthquake', x: 0, y: 0.31, cap: 0.13, far: 60 }, { text: 'hazard', x: 0, y: 0.1, cap: 0.13, far: 13 }] },
    { sun: [288, 3.4], sunC: [5.5, 1.5, 0.5], skyHi: [0.07, 0.07, 0.24], skyLo: [0.85, 0.26, 0.13], hazeC: [0.15, 0.08, 0.14], haze: [0.06, 1.6, 1], quake: 1, cirrus: 1, look: [1, 0.08, 1.3, 1.25] },
  ),
  // Winter night, full moon
  at(
    { eye: [31, 27, 4.4], look: [43.7, 14.5, 6.3], fov: 32, lines: [{ text: 'Winter output', x: 0, y: 0.1, cap: 0.3, far: 30 }] },
    { eye: [31, 27, 4.4], look: [43.7, 14.5, 5.3], fov: 40, lines: [{ text: 'Winter', x: 0, y: 0.31, cap: 0.14, far: 30 }, { text: 'output', x: 0, y: 0.155, cap: 0.14, far: 30 }] },
    { sun: [205, 24], sunC: [0.62, 0.8, 1.15], skyHi: [0.004, 0.01, 0.03], skyLo: [0.035, 0.065, 0.14], hazeC: [0.025, 0.04, 0.085], haze: [0.03, 2, 0.3], stars: 1, snow: 2.4, cirrus: 0.1, flakes: 0.5, look: [1.3, 0.08, 1.05, 1.25] },
  ),
  // The whole block of earth, from outside
  at(
    { eye: [-20, 118, 66], look: [6, 33, 0], fov: 43, lines: [] },
    { eye: [-30, 130, 96], look: [32, 40, -35], fov: 57, lines: [] },
    { sun: [300, 24], sunC: [4.4, 3.6, 2.8], skyHi: [0.004, 0.005, 0.006], skyLo: [0.02, 0.022, 0.024], hazeC: [0.01, 0.01, 0.01], haze: [0.0002, 2, 0], cirrus: 0, glowC: [1, 0.5, 0.2], look: [1.1, 0.04, 1.2, 1.25] },
  ),
];
