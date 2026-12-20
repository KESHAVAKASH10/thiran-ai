/**
 * Official National Youth Physical Fitness Battery + Para/Adaptive Protocols
 * + Age & Gender Reference Norms (with transparent provenance)
 * + Weekly Home Fitness/Skill Training Plan Generator (no medical claims).
 */
export type BatteryTestId =
  | 'bmi'
  | 'plate_tapping'
  | 'sit_and_reach'
  | 'partial_curl_up'
  | 'dash_50m'
  | 'run_600m'
  | 'flamingo'
  | 'seated_chest_pass'
  | 'seated_flex_reach'
  | 'seated_arm_curl'
  | 'para_100m_wheelchair';

export type AthleteGender = 'female' | 'male' | 'other';

export interface BatteryTestSpec {
  id: BatteryTestId;
  title: string;
  component: string;
  unit: string;
  lowerIsBetter: boolean;
  isPara: boolean;
  measurementMode: 'tap' | 'stopwatch' | 'counter' | 'manual_or_camera' | 'bmi';
  description: string;
  protocolNote: string;
}

export const KHELO_INDIA_TESTS: BatteryTestSpec[] = [
  {
    id: 'bmi',
    title: 'BMI (Body Mass Index)',
    component: 'Body Composition',
    unit: 'kg/m²',
    lowerIsBetter: false,
    isPara: false,
    measurementMode: 'bmi',
    description: 'Calculated from height (cm) and weight (kg) measured on a flat surface.',
    protocolNote: 'Non-medical screening metric only. Tracked over time alongside activity & skill.',
  },
  {
    id: 'plate_tapping',
    title: 'Plate Tapping Test',
    component: 'Limb Coordination & Speed',
    unit: 's',
    lowerIsBetter: true,
    isPara: false,
    measurementMode: 'tap',
    description: 'Alternately tap left and right targets 25 full cycles (50 taps total) as fast as possible.',
    protocolNote: 'On-screen dual-target tap timer records exact millisecond completion.',
  },
  {
    id: 'sit_and_reach',
    title: 'Sit and Reach',
    component: 'Hamstring & Lower-Back Flexibility',
    unit: 'cm',
    lowerIsBetter: false,
    isPara: false,
    measurementMode: 'manual_or_camera',
    description: 'Measure maximum forward fingertip reach past toes on a fixed reference box.',
    protocolNote: 'Supports manual entry with optional verified-reference flag.',
  },
  {
    id: 'partial_curl_up',
    title: 'Partial Curl-Up',
    component: 'Abdominal Muscular Endurance',
    unit: 'reps',
    lowerIsBetter: false,
    isPara: false,
    measurementMode: 'counter',
    description: 'Count controlled partial curl-ups performed in 30 seconds at a steady rhythm.',
    protocolNote: 'Built-in 30-second countdown timer and tap/camera rep counter.',
  },
  {
    id: 'dash_50m',
    title: '50m Standing Start Dash',
    component: 'Acceleration & Sprint Speed',
    unit: 's',
    lowerIsBetter: true,
    isPara: false,
    measurementMode: 'stopwatch',
    description: 'Timed 50-metre sprint from a standing start line to finish marker.',
    protocolNote: 'Built-in stopwatch with Start/Stop and instant split logging.',
  },
  {
    id: 'run_600m',
    title: '600m Run / Walk',
    component: 'Cardiovascular Endurance',
    unit: 's',
    lowerIsBetter: true,
    isPara: false,
    measurementMode: 'stopwatch',
    description: 'Complete 600 metres running or walking at your best steady pace.',
    protocolNote: 'Recorded in total seconds with mm:ss display.',
  },
  {
    id: 'flamingo',
    title: 'Flamingo Balance Test',
    component: 'Static Balance',
    unit: 'falls',
    lowerIsBetter: true,
    isPara: false,
    measurementMode: 'counter',
    description: 'Balance on one leg for 60 seconds; count how many times balance is lost.',
    protocolNote: 'Fewer balance losses indicates stronger single-leg stability.',
  },
  // Para & Adaptive Protocols
  {
    id: 'seated_chest_pass',
    title: 'Seated Medicine-Ball Chest Pass',
    component: 'Para Upper-Body Power',
    unit: 'm',
    lowerIsBetter: false,
    isPara: true,
    measurementMode: 'manual_or_camera',
    description: 'Seated two-hand forward throw distance measured from chair baseline.',
    protocolNote: 'Adaptive alternative for athletes using wheelchairs or seated testing setups.',
  },
  {
    id: 'seated_flex_reach',
    title: 'Seated Adaptive Shoulder/Forward Reach',
    component: 'Para Mobility & Flexibility',
    unit: 'cm',
    lowerIsBetter: false,
    isPara: true,
    measurementMode: 'manual_or_camera',
    description: 'Controlled seated reach distance relative to fixed wheelchair/chair edge.',
    protocolNote: 'Designed for inclusive school screening with reference marker support.',
  },
  {
    id: 'seated_arm_curl',
    title: 'Seated Arm Curl (30s)',
    component: 'Para Upper-Body Endurance',
    unit: 'reps',
    lowerIsBetter: false,
    isPara: true,
    measurementMode: 'counter',
    description: 'Count controlled full-range seated arm curls completed in 30 seconds.',
    protocolNote: 'Accessible alternative to standing endurance drills.',
  },
  {
    id: 'para_100m_wheelchair',
    title: 'Adaptive 100m Propulsion / Sprint',
    component: 'Para Speed & Endurance',
    unit: 's',
    lowerIsBetter: true,
    isPara: true,
    measurementMode: 'stopwatch',
    description: 'Timed 100-metre wheelchair propulsion or supported adaptive dash.',
    protocolNote: 'Log conditions explicitly when comparing across sessions.',
  },
];

export interface BatteryResultEntry {
  id: string;
  athleteId: string;
  athleteName: string;
  district: string;
  testId: BatteryTestId;
  value: number;
  unit: string;
  ageYears: number;
  gender: AthleteGender;
  verifiedReference: boolean;
  conditionsNote: string;
  percentile: number;
  band: string;
  isPara: boolean;
  createdAt: string;
}

export interface PercentileResult {
  percentile: number;
  band: 'Needs Focus' | 'Developing' | 'Good' | 'Very Good' | 'Excellent';
  sourceNote: string;
}

const NORMS_SOURCE_NOTE =
  'Illustrative school fitness reference bands for age groups 9–18 yrs. Replace with official board-approved district norm tables when connected.';

/**
 * Age- & gender-adjusted reference percentile estimator (1..99).
 * Uses transparent linear benchmarks so schools & parents understand the score context.
 */
export function computeTestPercentile(
  testId: BatteryTestId,
  rawValue: number,
  ageYears: number,
  gender: AthleteGender
): PercentileResult {
  const ageFactor = Math.max(0.85, Math.min(1.18, 0.85 + (ageYears - 9) * 0.032));
  const genderFactor = gender === 'male' ? 1.04 : gender === 'female' ? 0.96 : 1.0;

  let pct = 50;
  switch (testId) {
    case 'plate_tapping': {
      // Good ~ 14s (10yr) down to 10.5s (16yr)
      const targetGood = 15.5 / ageFactor;
      pct = 50 + (targetGood - rawValue) * 9;
      break;
    }
    case 'sit_and_reach':
    case 'seated_flex_reach': {
      const targetGood = 24 * (gender === 'female' ? 1.08 : 0.96);
      pct = 50 + (rawValue - targetGood) * 3.8;
      break;
    }
    case 'partial_curl_up':
    case 'seated_arm_curl': {
      const targetGood = 18 * ageFactor * genderFactor;
      pct = 50 + (rawValue - targetGood) * 4.2;
      break;
    }
    case 'dash_50m': {
      const targetGood = 9.4 / (ageFactor * (gender === 'male' ? 1.04 : 0.98));
      pct = 50 + (targetGood - rawValue) * 18;
      break;
    }
    case 'run_600m': {
      const targetGood = 175 / (ageFactor * (gender === 'male' ? 1.05 : 0.97));
      pct = 50 + (targetGood - rawValue) * 0.9;
      break;
    }
    case 'flamingo': {
      // Fewer falls = higher percentile
      pct = 96 - rawValue * 8;
      break;
    }
    case 'seated_chest_pass': {
      const targetGood = 4.2 * ageFactor * genderFactor;
      pct = 50 + (rawValue - targetGood) * 16;
      break;
    }
    case 'para_100m_wheelchair': {
      const targetGood = 28 / ageFactor;
      pct = 50 + (targetGood - rawValue) * 4;
      break;
    }
    case 'bmi': {
      // Healthy general youth reference center around 18.5-21.5
      const distFromCenter = Math.abs(rawValue - 19.5);
      pct = 92 - distFromCenter * 7;
      break;
    }
  }

  const percentile = Math.max(5, Math.min(99, Math.round(pct)));
  const band: PercentileResult['band'] =
    percentile >= 85
      ? 'Excellent'
      : percentile >= 65
        ? 'Very Good'
        : percentile >= 45
          ? 'Good'
          : percentile >= 25
            ? 'Developing'
            : 'Needs Focus';

  return { percentile, band, sourceNote: NORMS_SOURCE_NOTE };
}

export interface WeeklyPlanDay {
  day: string;
  focus: string;
  drill: string;
  durationMin: number;
  homeFriendly: boolean;
}

/**
 * Generates a simple 7-day fitness & skill practice plan from weakest test areas.
 * Contains strictly fitness & movement-skill guidance — NO medical advice or diagnoses.
 */
export function generateWeeklyPlanFromResults(results: BatteryResultEntry[]): {
  weakAreas: string[];
  disclaimer: string;
  days: WeeklyPlanDay[];
} {
  const weakest = [...results]
    .sort((a, b) => a.percentile - b.percentile)
    .slice(0, 3)
    .map((r) => r.testId);

  const areaLabels: Record<BatteryTestId, string> = {
    bmi: 'Daily Active Play',
    plate_tapping: 'Coordination & Hand Speed',
    sit_and_reach: 'Flexibility & Mobility',
    partial_curl_up: 'Core Endurance',
    dash_50m: 'Sprint Speed & Power',
    run_600m: 'Stamina & Pacing',
    flamingo: 'Single-Leg Balance',
    seated_chest_pass: 'Seated Upper-Body Power',
    seated_flex_reach: 'Seated Mobility',
    seated_arm_curl: 'Seated Arm Endurance',
    para_100m_wheelchair: 'Adaptive Propulsion Speed',
  };

  const drills: Record<BatteryTestId, { focus: string; drill: string; durationMin: number }> = {
    bmi: { focus: 'Active Play', drill: 'Brisk walking, skipping rope & playful shuttle jogs', durationMin: 25 },
    plate_tapping: { focus: 'Coordination', drill: 'Tabletop dual-tap speed sets (3 × 25 cycles) & ball toss', durationMin: 15 },
    sit_and_reach: { focus: 'Flexibility', drill: 'Gentle hamstring sweep, butterfly hold & cat-cow flow', durationMin: 15 },
    partial_curl_up: { focus: 'Core Control', drill: 'Dead-bug holds, slow partial curl-ups (3 × 10) & plank', durationMin: 15 },
    dash_50m: { focus: 'Acceleration', drill: 'High-knee wall drives, A-skips & 6 × 20m sprint bursts', durationMin: 20 },
    run_600m: { focus: 'Endurance', drill: 'Interval jog-walk (2 min jog / 1 min walk × 5 rounds)', durationMin: 22 },
    flamingo: { focus: 'Balance', drill: 'Single-leg stands (3 × 30s each side) + heel-to-toe walks', durationMin: 15 },
    seated_chest_pass: { focus: 'Upper Power', drill: 'Seated towel/cushion press & rhythmic chest extensions', durationMin: 15 },
    seated_flex_reach: { focus: 'Seated Mobility', drill: 'Seated trunk twists, overhead reaches & shoulder circles', durationMin: 15 },
    seated_arm_curl: { focus: 'Arm Endurance', drill: 'Seated water-bottle curls (3 × 12) with steady breathing', durationMin: 15 },
    para_100m_wheelchair: { focus: 'Propulsion', drill: 'Short sprint pushes (6 × 15s) with full recovery', durationMin: 20 },
  };

  const focusIds: BatteryTestId[] =
    weakest.length > 0 ? weakest : ['flamingo', 'sit_and_reach', 'partial_curl_up'];
  const d0 = drills[focusIds[0]];
  const d1 = drills[focusIds[1] ?? 'sit_and_reach'];
  const d2 = drills[focusIds[2] ?? 'partial_curl_up'];

  const days: WeeklyPlanDay[] = [
    { day: 'Mon', ...d0, homeFriendly: true },
    { day: 'Tue', ...d1, homeFriendly: true },
    { day: 'Wed', ...d2, homeFriendly: true },
    { day: 'Thu', focus: 'Active Recovery', drill: 'Light walking, mobility stretches & deep breathing', durationMin: 15, homeFriendly: true },
    { day: 'Fri', ...d0, homeFriendly: true },
    { day: 'Sat', focus: 'Fun Sport Play', drill: 'Play badminton, kabaddi, football or group games outdoors', durationMin: 35, homeFriendly: true },
    { day: 'Sun', focus: 'Rest & Check-in', drill: 'Rest day — hydrate, sleep well & log weekly reflection', durationMin: 10, homeFriendly: true },
  ];

  return {
    weakAreas: focusIds.map((id) => areaLabels[id]),
    disclaimer:
      'General youth fitness and movement-skill suggestions only — not medical advice, diagnosis, or treatment.',
    days,
  };
}
