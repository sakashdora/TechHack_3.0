/**
 * Pure mathematical constants and calculations for the 13th-century
 * Konark Sun Temple Wheel (Surya Ratha Chakra).
 * Decoupled from Three.js rendering so all architectural proportions,
 * symmetry counts, exploded layers, and sundial calculations are unit-tested.
 */

export const KONARK_DIMENSIONS = {
  /** Outer radius of the carved sandstone felly (scaled so diameter ≈ 6.10 units, representing 9 ft 9 in / 2.97 m) */
  outerRadius: 3.05,
  /** Inner radius of the carved felly where spokes anchor */
  innerRimRadius: 2.52,
  /** Outer radius of the decorative scrollwork track on the rim face */
  rimTrackOuterRadius: 2.94,
  /** Inner radius of the decorative scrollwork track on the rim face */
  rimTrackInnerRadius: 2.63,
  /** Total structural thickness of the main rim along Z */
  rimDepth: 0.52,
  /** Broad circular lotus hub disc radius */
  hubRadius: 0.68,
  /** Protruding central axle boss radius */
  axleRadius: 0.28,
  /** Forward Z protrusion of the axle cap (acts as sundial gnomon) */
  axleProtrusionZ: 0.66,
  /** Radial center of the 8 major spoke diamond medallions */
  medallionCenterRadius: 1.24,
  /** Radius of each carved circular medallion inside the 8 major spokes */
  medallionRadius: 0.205,
  /** Number of major wide carved spokes (Ashta-Prahara = 8 × 3h = 24h) */
  majorSpokeCount: 8,
  /** Number of minor thin beaded spokes (bisecting each prahara into 90 min) */
  minorSpokeCount: 8,
  /** Number of carved stone lotus beads along each minor spoke */
  minorSpokeBeadCount: 12,
  /** Number of circular scrollwork medallions ringing the rim face */
  rimScrollMedallionCount: 36,
  /** Number of carved stone beads on the outer perimeter pearl border */
  outerBeadCount: 144,
  /** Number of carved stone beads on the inner rim sundial border (16 sectors × 8 beads = 128 or 64) */
  innerBeadCount: 128,
  /** Number of 3D lotus petals radiating around the hub collar */
  hubLotusPetalCount: 24,
} as const;

export type FinishId = 'restored' | 'weathered' | 'bronze' | 'limestone';

export interface MaterialFinishSpec {
  id: FinishId;
  label: string;
  subtitle: string;
  swatchHex: string;
  baseHex: string;
  creviceHex: string;
  highlightHex: string;
  roughness: number;
  metalness: number;
  bumpScale: number;
  accentRoughness: number;
  accentMetalness: number;
}

export const MATERIAL_FINISHES: Record<FinishId, MaterialFinishSpec> = {
  restored: {
    id: 'restored',
    label: 'Restored Khondalite',
    subtitle: 'Cleaned golden-ochre Konark sandstone',
    swatchHex: '#c89246',
    baseHex: '#c99347',
    creviceHex: '#5c3c18',
    highlightHex: '#d7a55b',
    roughness: 0.80,
    metalness: 0.04,
    bumpScale: 0.085,
    accentRoughness: 0.54,
    accentMetalness: 0.08,
  },
  weathered: {
    id: 'weathered',
    label: 'Temple Patina',
    subtitle: 'Iron-rich sun-aged reddish khondalite',
    swatchHex: '#9c6234',
    baseHex: '#a56939',
    creviceHex: '#3e2110',
    highlightHex: '#bb7f4d',
    roughness: 0.87,
    metalness: 0.03,
    bumpScale: 0.095,
    accentRoughness: 0.61,
    accentMetalness: 0.06,
  },
  bronze: {
    id: 'bronze',
    label: 'Ashtadhatu Bronze',
    subtitle: 'Cast ceremonial temple alloy',
    swatchHex: '#b3833c',
    baseHex: '#b8873f',
    creviceHex: '#382610',
    highlightHex: '#dbb167',
    roughness: 0.34,
    metalness: 0.86,
    bumpScale: 0.065,
    accentRoughness: 0.22,
    accentMetalness: 0.92,
  },
  limestone: {
    id: 'limestone',
    label: 'Museum Plaster',
    subtitle: 'High-contrast archival limestone study',
    swatchHex: '#cfc4b0',
    baseHex: '#d4cab6',
    creviceHex: '#6c6252',
    highlightHex: '#e3dbc9',
    roughness: 0.83,
    metalness: 0.02,
    bumpScale: 0.085,
    accentRoughness: 0.57,
    accentMetalness: 0.04,
  },
};

export type CameraPresetId = 'hero' | 'front' | 'hub' | 'rim' | 'profile';

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: readonly [number, number, number];
  target: readonly [number, number, number];
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  hero: {
    id: 'hero',
    label: '3/4 Hero',
    position: [2.95, 0.55, 10.15],
    target: [0, -0.35, 0.08],
  },
  front: {
    id: 'front',
    label: 'Front Elevation',
    position: [0, 0.0, 10.65],
    target: [0, -0.35, 0],
  },
  hub: {
    id: 'hub',
    label: 'Axle & Medallions',
    position: [1.15, 0.45, 4.35],
    target: [0, -0.08, 0.25],
  },
  rim: {
    id: 'rim',
    label: 'Rim Scrollwork',
    position: [1.55, 2.35, 4.15],
    target: [0.55, 2.35, 0.15],
  },
  profile: {
    id: 'profile',
    label: 'Side Relief',
    position: [7.6, 0.45, 5.2],
    target: [0, -0.25, 0.18],
  },
};

export type AnatomyPartId =
  | 'all'
  | 'axle'
  | 'hub'
  | 'majorSpokes'
  | 'minorSpokes'
  | 'rim'
  | 'backing';

export interface AnatomyPartInfo {
  id: AnatomyPartId;
  label: string;
  sanskrit: string;
  summary: string;
  metric: string;
  cameraPreset: CameraPresetId;
}

export const ANATOMY_PARTS: AnatomyPartInfo[] = [
  {
    id: 'all',
    label: 'Complete Wheel',
    sanskrit: 'Surya Ratha Chakra',
    summary:
      'One of 24 monumental stone wheels carved around the base of the 13th-century Konark Sun Temple, functioning both as Surya’s chariot wheel and an astronomical sundial.',
    metric: '2.97 m diameter · 16 spokes',
    cameraPreset: 'hero',
  },
  {
    id: 'axle',
    label: 'Axle Cap',
    sanskrit: 'Nabhi',
    summary:
      'Strongly projecting cylindrical boss with a carved floral rosette face. Acting as the sundial gnomon, its shadow falls across the spokes to mark solar time.',
    metric: 'Protruding gnomon boss',
    cameraPreset: 'hub',
  },
  {
    id: 'hub',
    label: 'Lotus Hub',
    sanskrit: 'Padma-Nabhi',
    summary:
      'Multi-tiered circular collar sculpted with 24 radiating lotus petals and a concentric pearl-bead border uniting all 16 radial spokes.',
    metric: '24 sculpted lotus petals',
    cameraPreset: 'hub',
  },
  {
    id: 'majorSpokes',
    label: '8 Major Spokes',
    sanskrit: 'Ashta-Prahara',
    summary:
      'Eight broad spokes spaced every 45°, each swelling into a carved diamond housing that frames a recessed circular relief medallion depicting dancers, deities, and royal motifs.',
    metric: '8 × 3-hour praharas',
    cameraPreset: 'hub',
  },
  {
    id: 'minorSpokes',
    label: '8 Beaded Spokes',
    sanskrit: 'Ardha-Prahara',
    summary:
      'Eight slender turned spokes bisecting the major intervals at 22.5° offsets, adorned with 12 sculpted stone lotus-beads each and recessed in depth behind the major spokes.',
    metric: '90-minute subdivisions',
    cameraPreset: 'front',
  },
  {
    id: 'rim',
    label: 'Carved Rim',
    sanskrit: 'Nemi',
    summary:
      'Thick monolithic sandstone felly featuring 36 interlocking circular foliate scroll medallions bounded by outer and inner carved pearl-bead time rings.',
    metric: '36 scroll medallions · 272 rim beads',
    cameraPreset: 'rim',
  },
  {
    id: 'backing',
    label: 'Temple Relief',
    sanskrit: 'Pista Wall',
    summary:
      'Recessed temple plinth masonry visible behind the spokes in situ, featuring stepped horizontal moldings and vertical carved geometric pilasters.',
    metric: 'Toggleable freestanding / relief',
    cameraPreset: 'front',
  },
];

export interface SpokeDescriptor {
  index: number;
  angleRad: number;
  angleDeg: number;
  kind: 'major' | 'minor';
}

/**
 * Generates exact angular layout for all 8 major spokes (0°, 45°, ..., 315° starting from 12 o'clock / +Y)
 * and 8 minor beaded spokes halfway between them (22.5°, 67.5°, ..., 337.5°).
 */
export function getSpokeDescriptors(): {
  major: SpokeDescriptor[];
  minor: SpokeDescriptor[];
} {
  const major: SpokeDescriptor[] = [];
  const minor: SpokeDescriptor[] = [];

  for (let i = 0; i < KONARK_DIMENSIONS.majorSpokeCount; i++) {
    const angleDeg = i * 45;
    // Start at 12 o'clock (+Y = PI/2) and proceed clockwise so spoke 0 is straight up (matching the real wheel)
    const angleRad = Math.PI / 2 - (angleDeg * Math.PI) / 180;
    major.push({ index: i, angleRad, angleDeg, kind: 'major' });
  }

  for (let i = 0; i < KONARK_DIMENSIONS.minorSpokeCount; i++) {
    const angleDeg = i * 45 + 22.5;
    const angleRad = Math.PI / 2 - (angleDeg * Math.PI) / 180;
    minor.push({ index: i, angleRad, angleDeg, kind: 'minor' });
  }

  return { major, minor };
}

/**
 * Computes evenly spaced radial positions for the turned stone beads along each minor spoke.
 */
export function getMinorSpokeBeadRadii(): number[] {
  const count: number = KONARK_DIMENSIONS.minorSpokeBeadCount;
  const startR = KONARK_DIMENSIONS.hubRadius + 0.16;
  const endR = KONARK_DIMENSIONS.innerRimRadius - 0.14;
  const radii: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = count <= 1 ? 0.5 : i / (count - 1);
    radii.push(startR + t * (endR - startR));
  }
  return radii;
}

export interface ExplodedOffsets {
  backingZ: number;
  rimZ: number;
  minorSpokesZ: number;
  majorSpokesZ: number;
  hubZ: number;
  axleZ: number;
}

/**
 * Computes axial Z offsets for each architectural layer given normalized explode amount [0, 1].
 */
export function computeExplodedOffsets(explodeFactor: number): ExplodedOffsets {
  const f = Math.max(0, Math.min(1, explodeFactor));
  if (f === 0) {
    return {
      backingZ: 0,
      rimZ: 0,
      minorSpokesZ: 0,
      majorSpokesZ: 0,
      hubZ: 0,
      axleZ: 0,
    };
  }
  return {
    backingZ: -0.95 * f,
    rimZ: -0.25 * f,
    minorSpokesZ: 0.25 * f,
    majorSpokesZ: 0.72 * f,
    hubZ: 1.28 * f,
    axleZ: 1.85 * f,
  };
}

export interface SundialReading {
  /** Input decimal hours in [6, 18] */
  solarHour: number;
  /** Formatted clock string e.g. "09:30 AM" */
  formattedTime: string;
  /** Traditional Konark Prahara label (1-4 daytime praharas) */
  praharaLabel: string;
  /** Shadow angle on the wheel face in radians (measured from 12 o'clock clockwise -> bottom half for daytime) */
  shadowAngleRad: number;
  /** 3D directional sun light position [x, y, z] */
  sunLightPosition: [number, number, number];
  /** Warm color temperature factor [0 = golden sunrise/sunset, 1 = crisp midday] */
  elevationFactor: number;
}

/**
 * Computes the Konark Sundial sun position and shadow direction for a given daytime solar hour (6.0 to 18.0).
 * At 6:00 AM sun is low East (+X), casting shadow West (-X).
 * At 12:00 PM sun is high overhead (+Y, slightly +Z), casting shadow straight down (-Y, 6 o'clock spoke).
 * At 6:00 PM sun is low West (-X), casting shadow East (+X).
 */
export function computeSundialState(rawHour: number): SundialReading {
  const solarHour = Math.max(6, Math.min(18, rawHour));
  const totalMinutes = Math.round(solarHour * 60);
  const hours24 = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const formattedTime = `${String(hours12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`;

  let praharaLabel = 'Prahara I · Morning';
  if (solarHour < 9) {
    praharaLabel = 'Prahara I · Dawn to Mid-Morning';
  } else if (solarHour < 12) {
    praharaLabel = 'Prahara II · Late Morning';
  } else if (solarHour < 15) {
    praharaLabel = 'Prahara III · Early Afternoon';
  } else {
    praharaLabel = 'Prahara IV · Late Afternoon';
  }

  // Normalized day progression: 0 at 6:00 AM, 0.5 at 12:00 PM, 1.0 at 6:00 PM
  const dayT = (solarHour - 6) / 12;
  // Sun arc angle in XY plane: 0 (right/+X at sunrise) -> PI/2 (top/+Y at noon) -> PI (left/-X at sunset)
  const sunArcRad = dayT * Math.PI;
  const lightDist = 11;
  const sunX = Math.cos(sunArcRad) * lightDist;
  const sunY = Math.sin(sunArcRad) * lightDist + 1.1;
  // Keep sun slightly forward (+Z) so the protruding axle casts a crisp raking shadow across the sculpted relief
  const sunZ = 5.4 + Math.sin(sunArcRad) * 2.2;

  // Shadow points opposite the sun's XY angle on the wheel face:
  // At 6 AM (sunArc = 0, +X) -> shadow points left (PI)
  // At 12 PM (sunArc = PI/2, +Y) -> shadow points down (-PI/2)
  // At 6 PM (sunArc = PI, -X) -> shadow points right (0)
  const shadowAngleRad = sunArcRad + Math.PI;
  const elevationFactor = Math.sin(sunArcRad);

  return {
    solarHour,
    formattedTime,
    praharaLabel,
    shadowAngleRad,
    sunLightPosition: [sunX, sunY, sunZ],
    elevationFactor,
  };
}
