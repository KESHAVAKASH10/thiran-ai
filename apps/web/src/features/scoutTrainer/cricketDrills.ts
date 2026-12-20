/**
 * Cricket Personal Coach & Drill Engine
 * Adapted cleanly from GitHub branch `feat/3d-viz-assets` commit `988cedae` (`engine/geometry/cricketDrills.js`).
 */

export interface CricketDrill {
  id: string;
  category: 'batting' | 'bowling';
  name: string;
  difficulty: 'Beginner' | 'Intermediate';
  targetReps: number;
  unit: string;
  description: string;
  cues: string[];
  trackedMetrics: string[];
}

export interface CricketDrillEvaluation {
  drillId: string;
  drillName: string;
  category: 'batting' | 'bowling';
  completed: number;
  successful: number;
  targetReps: number;
  accuracy: number;
  status: 'Match Ready' | 'On Track' | 'Building Rhythm' | 'Needs Work';
  statusColor: string;
  coachTip: string;
  nextGoal: string;
}

export const CRICKET_DRILLS: CricketDrill[] = [
  {
    id: 'shadow_batting',
    category: 'batting',
    name: 'Shadow Batting (Front-Foot & Back-Foot Defense)',
    difficulty: 'Beginner',
    targetReps: 20,
    unit: 'reps',
    description:
      'Stand in front of a mirror or record yourself on your phone. Practice stepping into a straight front-foot defense and transferring weight onto your back foot for a back-foot defense.',
    cues: [
      'Keep your head directly over the ball',
      'Keep your front elbow high',
      'Keep your eyes level throughout the shot',
    ],
    trackedMetrics: ['head_stability', 'front_elbow_angle', 'weight_transfer'],
  },
  {
    id: 'ball_drop_drill',
    category: 'batting',
    name: 'Ball Drop Drill (Solo or Partner)',
    difficulty: 'Beginner',
    targetReps: 15,
    unit: 'clean drives',
    description:
      'Hold a ball out in front of you at shoulder height (or have a partner drop it from a short distance). Let it bounce once, step forward with your front foot toward the pitch of the ball, and drive it straight along the ground.',
    cues: [
      'Play the ball directly under your eyes',
      'Step toward the pitch of the ball instead of reaching out',
      'Drive straight along the ground',
    ],
    trackedMetrics: ['stride_alignment', 'head_over_contact', 'follow_through'],
  },
  {
    id: 'towel_drill',
    category: 'bowling',
    name: 'Towel Drill (Alignment & Follow-Through)',
    difficulty: 'Beginner',
    targetReps: 15,
    unit: 'target strikes',
    description:
      'Place a target (cone, water bottle, or stump) at a good length. Practice your bowling action holding a small rolled-up towel in your bowling hand instead of a ball. Snap your wrist and whip the towel to strike the top of the target.',
    cues: [
      'Drive your body toward the target instead of falling away',
      'Snap your wrist at the top of the release',
      'Hold a smooth, full extension through the follow-through',
    ],
    trackedMetrics: ['shoulder_alignment', 'release_extension', 'head_level'],
  },
  {
    id: 'target_box_bowling',
    category: 'bowling',
    name: 'Target Box Bowling (Spot Bowling)',
    difficulty: 'Intermediate',
    targetReps: 24,
    unit: 'deliveries',
    description:
      'Chalk a square box or lay a towel down on the good length spot (roughly 4–6 meters in front of the batting stumps for pacers, or closer for spinners). Bowl 24 deliveries (4 overs) and count how many times you hit the box.',
    cues: [
      'Focus on repeatable length before adding speed or turn',
      'Keep your non-bowling arm pulling down straight',
      'Track hits out of 24 deliveries (4 overs)',
    ],
    trackedMetrics: ['box_hits', 'total_deliveries', 'consistency_score'],
  },
];

export function evaluateCricketDrill(params: {
  drillId: string;
  completed?: number;
  successful?: number;
}): CricketDrillEvaluation {
  const { drillId, completed = 0, successful = 0 } = params;
  const drill = CRICKET_DRILLS.find((d) => d.id === drillId);
  if (!drill) {
    throw new Error(`Unknown cricket drill: ${drillId}`);
  }

  const safeCompleted = Math.max(0, completed);
  const safeSuccessful = Math.min(safeCompleted, Math.max(0, successful));
  const accuracy =
    safeCompleted > 0 ? Math.round((safeSuccessful / safeCompleted) * 100) : 0;

  let status: CricketDrillEvaluation['status'] = 'Needs Work';
  let statusColor = '#ef4444';
  let coachTip = `Slow down the movement and focus on one cue: ${drill.cues[0]}.`;

  if (accuracy >= 85) {
    status = 'Match Ready';
    statusColor = '#22c55e';
    coachTip = `Great control (${accuracy}%). You're ready to progress—add match-pace tempo or slightly shrink the target area.`;
  } else if (accuracy >= 60) {
    status = 'On Track';
    statusColor = '#eab308';
    coachTip = `Solid consistency (${accuracy}%). Keep repeating this set and focus on: ${drill.cues[1]}.`;
  } else if (accuracy >= 40) {
    status = 'Building Rhythm';
    statusColor = '#f97316';
    coachTip = `You're building the habit (${accuracy}%). Do one more relaxed set focusing on: ${drill.cues[0]}.`;
  }

  return {
    drillId: drill.id,
    drillName: drill.name,
    category: drill.category,
    completed: safeCompleted,
    successful: safeSuccessful,
    targetReps: drill.targetReps,
    accuracy,
    status,
    statusColor,
    coachTip,
    nextGoal:
      accuracy >= 85
        ? 'Increase speed/tempo or reduce target size'
        : `Hit at least ${Math.ceil(drill.targetReps * 0.7)}/${drill.targetReps} ${drill.unit}`,
  };
}
