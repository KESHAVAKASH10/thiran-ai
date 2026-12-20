export interface RoomDimensions {
  widthM: number;
  lengthM: number;
}

export interface PlannerCamera {
  xM: number;
  yM: number;
  yawDeg: number;
  fovDeg: number;
}

export interface PlannerRectItem {
  id: string;
  label: string;
  xM: number;
  yM: number;
  widthM: number;
  lengthM: number;
}

export interface SpacePlannerState {
  room: RoomDimensions;
  camera: PlannerCamera;
  activityArea: PlannerRectItem;
  obstacles: PlannerRectItem[];
  selectedSportId: string;
  selectedProtocolId: string;
}

export interface OverlapReport {
  hasOverlap: boolean;
  overlappingObstacleIds: string[];
  cameraInsideActivityArea: boolean;
}

export const MIN_ROOM_METERS = 2.0;
export const MAX_ROOM_METERS = 25.0;

export const DEFAULT_SAMPLE_ROOM: SpacePlannerState = {
  room: { widthM: 5.0, lengthM: 4.0 },
  camera: { xM: 0.6, yM: 2.0, yawDeg: 0, fovDeg: 68 },
  activityArea: {
    id: 'activity-zone',
    label: 'Activity Zone',
    xM: 2.4,
    yM: 1.0,
    widthM: 2.0,
    lengthM: 2.0,
  },
  obstacles: [
    {
      id: 'obs-chair',
      label: 'Bench / Bag',
      xM: 0.6,
      yM: 0.4,
      widthM: 0.9,
      lengthM: 0.6,
    },
  ],
  selectedSportId: 'squat',
  selectedProtocolId: 'proto_squat_depth',
};

export function validateRoomDimensions(room: RoomDimensions): {
  valid: boolean;
  widthM: number;
  lengthM: number;
} {
  const valid =
    Number.isFinite(room.widthM) &&
    Number.isFinite(room.lengthM) &&
    room.widthM >= MIN_ROOM_METERS &&
    room.lengthM >= MIN_ROOM_METERS &&
    room.widthM <= MAX_ROOM_METERS &&
    room.lengthM <= MAX_ROOM_METERS;

  return {
    valid,
    widthM: Math.max(MIN_ROOM_METERS, Math.min(MAX_ROOM_METERS, Number(room.widthM) || MIN_ROOM_METERS)),
    lengthM: Math.max(MIN_ROOM_METERS, Math.min(MAX_ROOM_METERS, Number(room.lengthM) || MIN_ROOM_METERS)),
  };
}

export function clampRectInsideRoom(
  item: PlannerRectItem,
  room: RoomDimensions
): PlannerRectItem {
  const widthM = Math.max(0.4, Math.min(item.widthM, room.widthM));
  const lengthM = Math.max(0.4, Math.min(item.lengthM, room.lengthM));
  const xM = Math.max(0, Math.min(item.xM, room.widthM - widthM));
  const yM = Math.max(0, Math.min(item.yM, room.lengthM - lengthM));
  return {
    ...item,
    xM: Number(xM.toFixed(2)),
    yM: Number(yM.toFixed(2)),
    widthM: Number(widthM.toFixed(2)),
    lengthM: Number(lengthM.toFixed(2)),
  };
}

export function clampCameraInsideRoom(
  camera: PlannerCamera,
  room: RoomDimensions
): PlannerCamera {
  return {
    ...camera,
    xM: Number(Math.max(0.15, Math.min(room.widthM - 0.15, camera.xM)).toFixed(2)),
    yM: Number(Math.max(0.15, Math.min(room.lengthM - 0.15, camera.yM)).toFixed(2)),
    yawDeg: ((camera.yawDeg % 360) + 360) % 360,
    fovDeg: Math.max(40, Math.min(100, camera.fovDeg)),
  };
}

function rectsOverlap(a: PlannerRectItem, b: PlannerRectItem): boolean {
  return (
    a.xM < b.xM + b.widthM &&
    a.xM + a.widthM > b.xM &&
    a.yM < b.yM + b.lengthM &&
    a.yM + a.lengthM > b.yM
  );
}

export function detectPlannerOverlaps(state: SpacePlannerState): OverlapReport {
  const overlappingObstacleIds = state.obstacles
    .filter((obs) => rectsOverlap(obs, state.activityArea))
    .map((obs) => obs.id);

  const cameraInsideActivityArea =
    state.camera.xM >= state.activityArea.xM &&
    state.camera.xM <= state.activityArea.xM + state.activityArea.widthM &&
    state.camera.yM >= state.activityArea.yM &&
    state.camera.yM <= state.activityArea.yM + state.activityArea.lengthM;

  return {
    hasOverlap: overlappingObstacleIds.length > 0 || cameraInsideActivityArea,
    overlappingObstacleIds,
    cameraInsideActivityArea,
  };
}

/**
 * Shared 2D meters -> 3D Three.js floor-plan coordinate round-trip.
 * Room center maps to Three.js (0, 0, 0).
 */
export function plannerPointToThree(
  xM: number,
  yM: number,
  room: RoomDimensions
): [number, number, number] {
  return [xM - room.widthM / 2, 0, yM - room.lengthM / 2];
}

export function threePointToPlanner(
  tx: number,
  tz: number,
  room: RoomDimensions
): { xM: number; yM: number } {
  return {
    xM: Number((tx + room.widthM / 2).toFixed(2)),
    yM: Number((tz + room.lengthM / 2).toFixed(2)),
  };
}

/**
 * Builds the Assess handoff URL passing only query parameters supported by AssessPage.
 */
export function buildAssessHandoffUrl(state: SpacePlannerState): string {
  const params = new URLSearchParams({
    sport: state.selectedSportId,
    protocol: state.selectedProtocolId,
  });
  return `/assess?${params.toString()}`;
}

