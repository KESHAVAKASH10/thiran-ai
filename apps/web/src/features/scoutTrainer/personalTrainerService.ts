import type { StrictResultRecord } from '@thiran/contracts';

export interface CorrectiveDrill {
  id: string;
  sportId: string;
  protocolId: string;
  mistakeLabel: string;
  mistakeLabelTa: string;
  drillName: string;
  drillNameTa: string;
  cue: string;
  cueTa: string;
  goalReps: number;
  requiresVideoUpload?: boolean;
}

export const CORRECTIVE_DRILLS: CorrectiveDrill[] = [
  {
    id: 'drill-squat-depth',
    sportId: 'squat',
    protocolId: 'proto_squat_depth',
    mistakeLabel: 'Shallow squat depth (knee > 95°)',
    mistakeLabelTa: 'ஆழம் குறைந்த ஸ்குவாட் (முழங்கால் > 95°)',
    drillName: 'Box-Touch Control Squat',
    drillNameTa: 'கட்டுப்பாட்டு ஸ்குவாட் பயிற்சி',
    cue: 'Sit hips back until thighs reach parallel, pause 1 second, then drive up cleanly.',
    cueTa: 'இடுப்பை பின்னோக்கி இறக்கி, 1 விநாடி நிறுத்தி மேலே எழவும்.',
    goalReps: 12,
  },
  {
    id: 'drill-pushup-line',
    sportId: 'pushup',
    protocolId: 'proto_pushup_form',
    mistakeLabel: 'Hips sagging or incomplete elbow bend',
    mistakeLabelTa: 'இடுப்பு தாழ்வு அல்லது முழங்கை மடிப்பு குறைவு',
    drillName: 'Slow Tempo Plank-to-Press',
    drillNameTa: 'மெதுவான புஷ்-அப் & பிளாங்க் பயிற்சி',
    cue: 'Squeeze core so shoulders, hips, and ankles form a straight line before bending elbows to 90°.',
    cueTa: 'உடல் நேர்க்கோட்டில் இருக்கும்படி வயிற்றை இறுக்கி, முழங்கையை 90° வரை மடக்கவும்.',
    goalReps: 10,
  },
  {
    id: 'drill-pullup-chin',
    sportId: 'pullup',
    protocolId: 'proto_pullup_rep',
    mistakeLabel: 'Incomplete top pull / half-range descent',
    mistakeLabelTa: 'முழுமையற்ற மேல் இழுப்பு',
    drillName: 'Controlled Full-Extension Pull-Up',
    drillNameTa: 'முழு நீட்சி புல்-அப் பயிற்சி',
    cue: 'Start from dead hang, drive elbows down until chin clears bar, lower smoothly.',
    cueTa: 'கீழிருந்து முழுமையாகத் தொங்கி, தாடை கம்பியைத் தாண்டும் வரை இழுக்கவும்.',
    goalReps: 6,
  },
  {
    id: 'drill-jump-landing',
    sportId: 'vertical_jump',
    protocolId: 'proto_vertical_jump',
    mistakeLabel: 'Stiff landing or low arm swing',
    mistakeLabelTa: 'மென்மையற்ற தரை இறக்கம்',
    drillName: 'Arm-Drive Counter-Movement Jump',
    drillNameTa: 'கை உந்துதல் உயரக் குதிப்பு',
    cue: 'Swing both arms upward aggressively and land softly with knees bent.',
    cueTa: 'இரு கைகளையும் வேகமாக மேலே வீசி, முழங்கால்களை வளைத்து மென்மையாக இறங்கவும்.',
    goalReps: 10,
  },
  {
    id: 'drill-sprint-knee',
    sportId: 'sprint',
    protocolId: 'proto_sprint_drive',
    mistakeLabel: 'Low shin drive or upright torso too early',
    mistakeLabelTa: 'தாழ்ந்த கால் உந்துதல்',
    drillName: 'High-Knee Wall Drive Rhythm',
    drillNameTa: 'உயர் முழங்கால் ஓட்டப் பயிற்சி',
    cue: 'Pump knees to hip height on every stride while keeping forward lean steady.',
    cueTa: 'முன்புற சாய்வுடன் ஒவ்வொரு அடியிலும் முழங்காலை இடுப்பு உயரத்திற்குத் தூக்கவும்.',
    goalReps: 20,
  },
  {
    id: 'drill-cricket-batting',
    sportId: 'cricket_batting',
    protocolId: 'proto_squat_depth',
    mistakeLabel: 'Cricket Batting — Losing head level or knee balance during drive',
    mistakeLabelTa: 'கிரிக்கெட் பேட்டிங் — அடிக்கும்போது சமநிலை மற்றும் தலை நிலை தவறுதல்',
    drillName: 'Batting Stance & Cover-Drive Squat',
    drillNameTa: 'பேட்டிங் நிலை மற்றும் கவர்-டிரைவ் பயிற்சி',
    cue: 'Set feet shoulder-width, bend both knees evenly, keep eyes level, and transfer weight forward smoothly.',
    cueTa: 'கால்களைத் தோள் அகலத்தில் வைத்து, முழங்கால்களைச் சமமாக வளைத்து, கண்களை நேராக வைத்து முன்னோக்கி அடிக்கவும்.',
    goalReps: 12,
  },
  {
    id: 'drill-cricket-bowling',
    sportId: 'cricket_bowling',
    protocolId: 'proto_sprint_drive',
    mistakeLabel: 'Cricket Bowling — Run-up rhythm, front-arm drop, or seam position',
    mistakeLabelTa: 'கிரிக்கெட் பௌலிங் — ஓட்டத் தாளம், முன்கை தாழ்வு அல்லது சீம் நிலை',
    drillName: 'Bowling Stride & Micro-Skill Video Upload',
    drillNameTa: 'பௌலிங் ஓட்டப் பயிற்சி மற்றும் வீடியோ பதிவேற்றம்',
    cue: 'Camera tracks run-up stride & body alignment automatically. For ball seam position or wrist spin, upload a short video clip below for coach review.',
    cueTa: 'கேமரா ஓட்டப் பாதையை மட்டுமே அளவிடும். பந்து சீம் நிலை அல்லது சுழல் கோணத்திற்கு கீழே வீடியோ பதிவேற்றவும்.',
    goalReps: 1,
    requiresVideoUpload: true,
  },
  {
    id: 'drill-football-dribble',
    sportId: 'football',
    protocolId: 'proto_sprint_drive',
    mistakeLabel: 'Football — Upright posture or slow stride turnover during dribble',
    mistakeLabelTa: 'கால்பந்து — ட்ரிபிளின்போது மெதுவான கால் அசைவு',
    drillName: 'Quick-Touch Dribble Rhythm',
    drillNameTa: 'விரைவு ட்ரிபிள் கால் அசைவுப் பயிற்சி',
    cue: 'Stay on the balls of your feet with short, quick alternating knee lifts.',
    cueTa: 'விரல் நுனிகளில் சமநிலையுடன் குறுகிய, விரைவான கால் மாற்றங்களைச் செய்யவும்.',
    goalReps: 16,
  },
  {
    id: 'drill-badminton-footwork',
    sportId: 'badminton',
    protocolId: 'proto_squat_depth',
    mistakeLabel: 'Badminton — Shallow lunge recovery & stiff knees',
    mistakeLabelTa: 'பேட்மிண்டன் — குறைந்த லஞ்ச் திரும்பல்',
    drillName: 'Split-Step Lunge Recovery',
    drillNameTa: 'ஸ்ப்ளிட்-ஸ்டெப் லஞ்ச் பயிற்சி',
    cue: 'Land softly on split-step, sink low into lunge, and push straight back to center.',
    cueTa: 'மென்மையாக இறங்கி, தாழ்ந்து, நேராக மையத்திற்குத் திரும்பவும்.',
    goalReps: 12,
  },
  {
    id: 'drill-kabaddi-raid',
    sportId: 'kabaddi',
    protocolId: 'proto_squat_depth',
    mistakeLabel: 'Kabaddi — Standing too upright on raid entry',
    mistakeLabelTa: 'கபடி — ரெய்டின்போது மிகவும் நிமிர்ந்து நிற்பது',
    drillName: 'Low-Stance Raid Agility Hold',
    drillNameTa: 'குறைந்த நிலை கபடி ரெய்டு பயிற்சி',
    cue: 'Keep hips low, chest forward, and stay coiled to escape quickly.',
    cueTa: 'இடுப்பைத் தாழ்த்தி, விரைவாக வெளியேறத் தயாராக நிற்கவும்.',
    goalReps: 12,
  },
];

export interface BeforeAfterComparison {
  sportId: string;
  sessionCount: number;
  before: {
    date: string;
    validReps: number;
    mistakes: number;
    accuracyPct: number;
    durationMs: number;
  };
  after: {
    date: string;
    validReps: number;
    mistakes: number;
    accuracyPct: number;
    durationMs: number;
  };
  validRepsDelta: number;
  accuracyDeltaPct: number;
  mistakesDelta: number;
  improved: boolean;
}

export function computeBeforeAfterComparison(
  results: StrictResultRecord[],
  sportId: string
): BeforeAfterComparison | null {
  const realForSport = results
    .filter((r) => !r.isSample && r.sportId === sportId)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

  if (realForSport.length < 2) return null;

  const first = realForSport[0];
  const latest = realForSport[realForSport.length - 1];

  const calcAcc = (r: StrictResultRecord) => {
    const total = r.validReps + r.invalidReps;
    return total > 0 ? Math.round((r.validReps / total) * 100) : 0;
  };

  const beforeAcc = calcAcc(first);
  const afterAcc = calcAcc(latest);
  const validRepsDelta = latest.validReps - first.validReps;
  const accuracyDeltaPct = afterAcc - beforeAcc;
  const mistakesDelta = latest.mistakesCount - first.mistakesCount;
  const improved = accuracyDeltaPct > 0 || validRepsDelta > 0 || mistakesDelta < 0;

  return {
    sportId,
    sessionCount: realForSport.length,
    before: {
      date: first.createdAt,
      validReps: first.validReps,
      mistakes: first.mistakesCount,
      accuracyPct: beforeAcc,
      durationMs: first.durationMs,
    },
    after: {
      date: latest.createdAt,
      validReps: latest.validReps,
      mistakes: latest.mistakesCount,
      accuracyPct: afterAcc,
      durationMs: latest.durationMs,
    },
    validRepsDelta,
    accuracyDeltaPct,
    mistakesDelta,
    improved,
  };
}
