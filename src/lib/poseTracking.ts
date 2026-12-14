/**
 * On-device exercise tracking: turns MediaPipe pose landmarks into rep counts
 * and hold times using joint-angle state machines. Everything runs locally in
 * the browser — no cloud calls, no API keys.
 *
 * Rep counting uses a hysteresis state machine per exercise: the tracked
 * measurement must pass one threshold and return past the other to count one
 * rep, with a minimum interval to reject jitter and half reps. Alternating
 * joint exercises (high knees, mountain climbers) run one machine per body
 * side, so each leg counts on its own. Symmetric exercises (squats, push-ups,
 * glute bridges, sit-ups) run a single shared machine over both sides — see
 * updateSymmetricReps.
 */

export interface PosePoint {
  x: number
  y: number
  visibility: number
}

// MediaPipe pose landmark indices (33-point model).
const NOSE = 0
const LEFT_SHOULDER = 11
const RIGHT_SHOULDER = 12
const LEFT_ELBOW = 13
const RIGHT_ELBOW = 14
const LEFT_WRIST = 15
const RIGHT_WRIST = 16
const LEFT_HIP = 23
const RIGHT_HIP = 24
const LEFT_KNEE = 25
const RIGHT_KNEE = 26
const LEFT_ANKLE = 27
const RIGHT_ANKLE = 28

/** Skeleton segments to draw on the camera overlay. */
export const POSE_CONNECTIONS: readonly [number, number][] = [
  [LEFT_SHOULDER, RIGHT_SHOULDER],
  [LEFT_SHOULDER, LEFT_ELBOW],
  [LEFT_ELBOW, LEFT_WRIST],
  [RIGHT_SHOULDER, RIGHT_ELBOW],
  [RIGHT_ELBOW, RIGHT_WRIST],
  [LEFT_SHOULDER, LEFT_HIP],
  [RIGHT_SHOULDER, RIGHT_HIP],
  [LEFT_HIP, RIGHT_HIP],
  [LEFT_HIP, LEFT_KNEE],
  [LEFT_KNEE, LEFT_ANKLE],
  [RIGHT_HIP, RIGHT_KNEE],
  [RIGHT_KNEE, RIGHT_ANKLE],
]

/** Joints to highlight on the camera overlay. */
export const POSE_JOINTS: readonly number[] = [
  LEFT_SHOULDER, RIGHT_SHOULDER, LEFT_ELBOW, RIGHT_ELBOW, LEFT_WRIST, RIGHT_WRIST,
  LEFT_HIP, RIGHT_HIP, LEFT_KNEE, RIGHT_KNEE, LEFT_ANKLE, RIGHT_ANKLE,
]

interface RepConfig {
  kind: 'reps'
  /**
   * 'joint' tracks a joint angle; 'armsUp' tracks hands-overhead (jumping
   * jacks); 'torsoUpright' tracks standing vs plank/crouch position (burpees);
   * 'hipLift' tracks the hips rising above the shoulders (glute bridges).
   */
  measure: 'joint' | 'armsUp' | 'torsoUpright' | 'hipLift'
  /** Landmark triplets (proximal, vertex, distal) — one per body side. */
  sides?: [number, number, number][]
  /**
   * Optional torso gate for joint measures: reps only count while the torso is
   * 'upright' (standing) or 'horizontal' (plank) — so similar joint angles in
   * the wrong body position are ignored.
   */
  torsoGate?: 'upright' | 'horizontal'
  /**
   * True when both body sides move together (squat, push-up, glute bridge,
   * sit-up): the per-side angles feed ONE shared state machine instead of two
   * independent ones, so a lagging or noisy side can't count a rep twice.
   */
  symmetric?: boolean
  /**
   * 'opens': the joint opens during the rep (squat, bridge) — rest = large angle.
   * 'closes': the joint closes during the rep (sit-up, high knees) — rest = small angle.
   */
  direction: 'opens' | 'closes'
  /** Angle (deg) marking the rest/bottom position of the rep. */
  downThreshold: number
  /** Angle (deg) marking the completed/top position of the rep. */
  upThreshold: number
  /**
   * Optional relaxed landmark-visibility floor for exercises whose joints get
   * cropped at close range or occluded (defaults to VISIBILITY_MIN).
   */
  minVisibility?: number
  minRepIntervalMs: number
  cues: { atDown: string; atUp: string }
}

interface TimedConfig {
  kind: 'timed'
  pose: 'plank' | 'wallSit'
  cues: { inPose: string; outPose: string }
}

export type ExerciseConfig = RepConfig | TimedConfig

const REP_CONFIGS: Record<string, RepConfig> = {
  Squats: {
    kind: 'reps',
    measure: 'joint',
    symmetric: true,
    direction: 'opens',
    sides: [
      [LEFT_HIP, LEFT_KNEE, LEFT_ANKLE],
      [RIGHT_HIP, RIGHT_KNEE, RIGHT_ANKLE],
    ],
    // Lenient depth: ~80% of a full squat. The knee only needs to bend to
    // 115° (was 100°, near-parallel) for the rep to arm, so a half-depth
    // squat registers. Standing up past 155° still completes it.
    downThreshold: 115,
    upThreshold: 155,
    minRepIntervalMs: 900,
    cues: { atDown: 'Now stand back up', atUp: 'Lower into a squat' },
  },
  'Push-ups': {
    kind: 'reps',
    measure: 'joint',
    symmetric: true,
    direction: 'opens',
    sides: [
      [LEFT_SHOULDER, LEFT_ELBOW, LEFT_WRIST],
      [RIGHT_SHOULDER, RIGHT_ELBOW, RIGHT_WRIST],
    ],
    downThreshold: 105,
    upThreshold: 155,
    minRepIntervalMs: 700,
    cues: { atDown: 'Now push back up', atUp: 'Lower your chest' },
  },
  Lunges: {
    kind: 'reps',
    measure: 'joint',
    direction: 'opens',
    sides: [
      [LEFT_HIP, LEFT_KNEE, LEFT_ANKLE],
      [RIGHT_HIP, RIGHT_KNEE, RIGHT_ANKLE],
    ],
    // Lenient, close-range friendly. The front knee only needs to bend to
    // 125° (was 110°, a deep parallel-thigh lunge) for the rep to arm, so a
    // shallow lunge registers; a soft stand-up past 150° (was 160°, locked
    // out) completes it. The relaxed visibility floor (0.35 vs the standard
    // 0.5) lets reps count in a small room where the ankle crops out of frame
    // and the far leg is hidden behind the near one.
    downThreshold: 125,
    upThreshold: 150,
    minVisibility: 0.35,
    minRepIntervalMs: 700,
    cues: { atDown: 'Now rise back up', atUp: 'Step down into the lunge' },
  },
  'Glute bridges': {
    kind: 'reps',
    measure: 'hipLift',
    symmetric: true,
    direction: 'opens',
    // Pseudo-angle from hip rise (see measureHipLift): lying or standing with
    // hips at/below shoulder level reads ≤ ~145°, and a genuine bridge — hips
    // lifted ~10 cm+ above the shoulders — reads ≥ 160°. The previous
    // shoulder-hip-knee angle could not work at all: the resting bottom sits
    // at 128-144° depending on foot placement (so the old 120° threshold
    // never armed), and a straight bridge top (~172°) is indistinguishable
    // from standing (~180°), so no threshold pair could both detect the rep
    // and reject standing up. Measuring the lift itself fixes both. The
    // relaxed visibility floor (0.35 vs the standard 0.5) keeps reps counting
    // when the floor-level body crowds the frame edge at close range.
    downThreshold: 145,
    upThreshold: 160,
    minVisibility: 0.35,
    minRepIntervalMs: 700,
    cues: { atDown: 'Now lift your hips', atUp: 'Lower your hips' },
  },
  'Sit-ups': {
    kind: 'reps',
    measure: 'joint',
    symmetric: true,
    direction: 'closes',
    sides: [
      [LEFT_SHOULDER, LEFT_HIP, LEFT_KNEE],
      [RIGHT_SHOULDER, RIGHT_HIP, RIGHT_KNEE],
    ],
    downThreshold: 140,
    upThreshold: 100,
    minRepIntervalMs: 800,
    cues: { atDown: 'Now crunch up', atUp: 'Lie back down' },
  },
  'High knees': {
    kind: 'reps',
    measure: 'joint',
    direction: 'closes',
    torsoGate: 'upright',
    sides: [
      [LEFT_SHOULDER, LEFT_HIP, LEFT_KNEE],
      [RIGHT_SHOULDER, RIGHT_HIP, RIGHT_KNEE],
    ],
    downThreshold: 150,
    upThreshold: 120,
    minRepIntervalMs: 400,
    cues: { atDown: 'Drive a knee up', atUp: 'Now switch knees' },
  },
  'Jumping jacks': {
    kind: 'reps',
    measure: 'armsUp',
    direction: 'opens',
    downThreshold: 90,
    upThreshold: 160,
    minRepIntervalMs: 500,
    cues: { atDown: 'Jump your arms overhead', atUp: 'Jump back to start' },
  },
  Burpees: {
    kind: 'reps',
    measure: 'torsoUpright',
    direction: 'opens',
    downThreshold: 100,
    upThreshold: 150,
    minRepIntervalMs: 1000,
    cues: { atDown: 'Now jump back to standing', atUp: 'Drop down to a plank' },
  },
  'Mountain climbers': {
    kind: 'reps',
    measure: 'joint',
    direction: 'closes',
    torsoGate: 'horizontal',
    sides: [
      [LEFT_SHOULDER, LEFT_HIP, LEFT_KNEE],
      [RIGHT_SHOULDER, RIGHT_HIP, RIGHT_KNEE],
    ],
    downThreshold: 150,
    upThreshold: 120,
    minRepIntervalMs: 300,
    cues: { atDown: 'Drive a knee in', atUp: 'Switch legs' },
  },
  'Squat jumps': {
    kind: 'reps',
    measure: 'joint',
    symmetric: true,
    direction: 'opens',
    sides: [
      [LEFT_HIP, LEFT_KNEE, LEFT_ANKLE],
      [RIGHT_HIP, RIGHT_KNEE, RIGHT_ANKLE],
    ],
    downThreshold: 100,
    upThreshold: 155,
    minRepIntervalMs: 700,
    cues: { atDown: 'Explode up — jump!', atUp: 'Land soft and sink down' },
  },
}

const TIMED_CONFIGS: Record<string, TimedConfig> = {
  Plank: {
    kind: 'timed',
    pose: 'plank',
    cues: { inPose: 'Hold it — nice form!', outPose: 'Get into a plank — body straight and level' },
  },
  'Wall sit': {
    kind: 'timed',
    pose: 'wallSit',
    cues: { inPose: 'Hold — thighs parallel to the floor', outPose: 'Sit against a wall, knees at 90°' },
  },
}

export function getExerciseConfig(exercise: string): ExerciseConfig | null {
  return REP_CONFIGS[exercise] ?? TIMED_CONFIGS[exercise] ?? null
}

export type TrackPhase = 'up' | 'down' | 'unknown'

export interface TrackerState {
  phase: TrackPhase
  /** Per-body-side machine phases (joint exercises). */
  sidePhases: TrackPhase[]
  /** Per-body-side smoothed measurements. */
  smoothed: (number | null)[]
  lastRepAt: number
  /** Floating accumulation of hold time for timed exercises. */
  holdSeconds: number
  /** Whole seconds already emitted for timed exercises. */
  holdEmitted: number
  lastUpdateMs: number | null
}

export function createTrackerState(): TrackerState {
  return {
    phase: 'unknown',
    sidePhases: [],
    smoothed: [],
    lastRepAt: 0,
    holdSeconds: 0,
    holdEmitted: 0,
    lastUpdateMs: null,
  }
}

export interface TrackerFrame {
  /** True exactly once per completed rep. */
  repCounted: boolean
  /** Whole seconds accrued this frame (timed exercises only). */
  secondsDelta: number
  phase: TrackPhase
  /** Smoothed measurement in degrees, when measurable. */
  angle: number | null
  personVisible: boolean
  /** Short coaching cue to show on the overlay. */
  cue: string
}

const VISIBILITY_MIN = 0.5
const SMOOTHING = 0.35
const MAX_FRAME_GAP_MS = 250

/** Angle at vertex b formed by points a-b-c, in degrees. */
function angleAt(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
  const v1x = ax - bx
  const v1y = ay - by
  const v2x = cx - bx
  const v2y = cy - by
  const mag = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y)
  if (mag < 1e-6) return 180
  const cos = Math.min(1, Math.max(-1, (v1x * v2x + v1y * v2y) / mag))
  return (Math.acos(cos) * 180) / Math.PI
}

/**
 * Joint angle for one body side. Landmarks are normalized to the video frame,
 * so x is scaled by the width/height aspect before measuring — otherwise
 * angles are skewed on non-square frames.
 */
function measureSide(
  points: PosePoint[],
  side: [number, number, number],
  aspect: number,
  minVisibility: number = VISIBILITY_MIN,
): number | null {
  const [a, b, c] = side
  const pa = points[a]
  const pb = points[b]
  const pc = points[c]
  if (!pa || !pb || !pc) return null
  if (pa.visibility < minVisibility || pb.visibility < minVisibility || pc.visibility < minVisibility) {
    return null
  }
  return angleAt(pa.x * aspect, pa.y, pb.x * aspect, pb.y, pc.x * aspect, pc.y)
}

/**
 * Jumping-jack progress as a pseudo angle: both wrists overhead → 170, both
 * between shoulder and head → 120, both below the shoulders → 60.
 */
function measureArmsUp(points: PosePoint[]): number | null {
  const nose = points[NOSE]
  const ls = points[LEFT_SHOULDER]
  const rs = points[RIGHT_SHOULDER]
  const lw = points[LEFT_WRIST]
  const rw = points[RIGHT_WRIST]
  if (!nose || !ls || !rs || !lw || !rw) return null
  const visibility = Math.min(nose.visibility, ls.visibility, rs.visibility, lw.visibility, rw.visibility)
  if (visibility < VISIBILITY_MIN) return null
  const shoulderY = (ls.y + rs.y) / 2
  if (lw.y < nose.y && rw.y < nose.y) return 170
  if (lw.y < shoulderY && rw.y < shoulderY) return 120
  return 60
}

/**
 * Torso angle from vertical: 0° = standing upright, 90° = lying/plank.
 * Returns null when shoulders or hips are not clearly visible.
 */
function torsoAngleFromVertical(points: PosePoint[], aspect: number): number | null {
  const ls = points[LEFT_SHOULDER]
  const rs = points[RIGHT_SHOULDER]
  const lh = points[LEFT_HIP]
  const rh = points[RIGHT_HIP]
  if (!ls || !rs || !lh || !rh) return null
  if (Math.min(ls.visibility, rs.visibility, lh.visibility, rh.visibility) < VISIBILITY_MIN) return null
  const shoulder = midpoint(ls, rs, aspect)
  const hip = midpoint(lh, rh, aspect)
  return (Math.atan2(Math.abs(shoulder.x - hip.x), Math.abs(shoulder.y - hip.y)) * 180) / Math.PI
}

/**
 * Burpee progress as a pseudo angle: standing upright → ~170, plank/crouch →
 * ~80, so the shared opens/closes state machine applies.
 */
function measureTorsoUpright(points: PosePoint[], aspect: number): number | null {
  const theta = torsoAngleFromVertical(points, aspect)
  return theta === null ? null : 170 - theta
}

function midpoint(a: PosePoint, b: PosePoint, aspect: number): { x: number; y: number } {
  return { x: ((a.x + b.x) / 2) * aspect, y: (a.y + b.y) / 2 }
}

/** 'yes' = in pose, 'no' = visible but not in pose, 'unseen' = can't tell. */
type PoseCheck = 'yes' | 'no' | 'unseen'

/** Shoulder-hip pairs measured for the glute-bridge hip-rise check. */
const HIP_LIFT_PAIRS: [number, number][] = [
  [LEFT_SHOULDER, LEFT_HIP],
  [RIGHT_SHOULDER, RIGHT_HIP],
]

/**
 * Glute-bridge progress as a pseudo angle built from how far the hip sits
 * ABOVE the shoulder, normalized by torso length — so it is invariant to
 * camera distance and works from a close, low, side-on device:
 * lying or standing (hips level with or below the shoulders) → ≤ ~145,
 * hips lifted into a bridge → ≥ 160.
 * The shoulder-hip-knee angle used previously could not work: with knees
 * bent, the resting bottom sits at 128-144° depending on foot placement, and
 * a straight bridge top is collinear — indistinguishable from standing.
 */
function measureHipLift(
  points: PosePoint[],
  pair: [number, number],
  aspect: number,
  minVisibility: number,
): number | null {
  const ps = points[pair[0]]
  const ph = points[pair[1]]
  if (!ps || !ph) return null
  if (ps.visibility < minVisibility || ph.visibility < minVisibility) return null
  // Torso length is rigid, so dividing by it makes the measure independent
  // of how far the person is from the camera.
  const torsoLen = Math.hypot((ph.x - ps.x) * aspect, ph.y - ps.y)
  if (torsoLen < 1e-6) return null
  // y is down in image space: hip above shoulder → negative drop.
  const drop = (ph.y - ps.y) / torsoLen
  return 120 - drop * 200
}

/**
 * Plank uses a relaxed visibility floor: viewed from the side at close range,
 * the body crowds the frame edges and the far-side limbs are occluded by the
 * near-side ones, so MediaPipe scores those landmarks well below the normal
 * VISIBILITY_MIN. Demanding the full 0.5 made the plank impossible to detect
 * in a small room.
 */
const PLANK_VISIBILITY_MIN = 0.3

/** Whichever body side reports higher visibility for this joint pair. */
function bestOf(points: PosePoint[], a: number, b: number): PosePoint | null {
  const pa = points[a]
  const pb = points[b]
  if (!pa) return pb ?? null
  if (!pb) return pa
  return pa.visibility >= pb.visibility ? pa : pb
}

function scalePoint(p: PosePoint, aspect: number): { x: number; y: number } {
  return { x: p.x * aspect, y: p.y }
}

function checkPlank(points: PosePoint[], aspect: number): PoseCheck {
  // One visible side is enough: from the side view the far shoulder/hip/knee
  // is hidden behind the near one and cannot be trusted.
  const shoulder = bestOf(points, LEFT_SHOULDER, RIGHT_SHOULDER)
  const hip = bestOf(points, LEFT_HIP, RIGHT_HIP)
  const knee = bestOf(points, LEFT_KNEE, RIGHT_KNEE)
  if (!shoulder || !hip) return 'unseen'
  if (shoulder.visibility < PLANK_VISIBILITY_MIN || hip.visibility < PLANK_VISIBILITY_MIN) {
    return 'unseen'
  }

  const s = scalePoint(shoulder, aspect)
  const h = scalePoint(hip, aspect)
  // 0° means the torso line is horizontal (lying down); 90° means upright.
  // 45° (was 35°) tolerates a phone propped low or slightly tilted, which is
  // typical in a small room.
  const torsoAngle = (Math.atan2(Math.abs(h.y - s.y), Math.abs(h.x - s.x)) * 180) / Math.PI

  const k = knee !== null && knee.visibility >= PLANK_VISIBILITY_MIN ? scalePoint(knee, aspect) : null
  if (k) {
    // 130° (was 140°) still rules out piked/saggy hips but forgives the
    // foreshortening of a close, low camera.
    const straightness = angleAt(s.x, s.y, h.x, h.y, k.x, k.y)
    return torsoAngle <= 45 && straightness >= 130 ? 'yes' : 'no'
  }

  // Knees cropped out of frame (small room, close device): trust the torso
  // alone. From the side, only a near-horizontal torso reads < 40°, so this
  // stays specific to lying in a plank.
  return torsoAngle <= 40 ? 'yes' : 'no'
}

function checkWallSit(points: PosePoint[], aspect: number): PoseCheck {
  const required = [
    LEFT_SHOULDER, RIGHT_SHOULDER, LEFT_HIP, RIGHT_HIP, LEFT_KNEE, RIGHT_KNEE, LEFT_ANKLE, RIGHT_ANKLE,
  ]
  if (!required.every((i) => (points[i]?.visibility ?? 0) >= VISIBILITY_MIN)) return 'unseen'
  const kneeAngle =
    measureSide(points, [LEFT_HIP, LEFT_KNEE, LEFT_ANKLE], aspect) ??
    measureSide(points, [RIGHT_HIP, RIGHT_KNEE, RIGHT_ANKLE], aspect)
  if (kneeAngle === null) return 'unseen'
  // 0° means the torso is vertical (sitting upright against a wall).
  const torsoFromVertical = torsoAngleFromVertical(points, aspect)
  if (torsoFromVertical === null) return 'unseen'
  return kneeAngle >= 85 && kneeAngle <= 115 && torsoFromVertical <= 35 ? 'yes' : 'no'
}

/**
 * Advances the tracker by one frame. Mutates `state`; returns what happened.
 * `points` is the full 33-landmark array (or null when nothing was detected).
 */
export function updateTracker(
  state: TrackerState,
  exercise: string,
  points: PosePoint[] | null,
  aspect: number,
  nowMs: number,
): TrackerFrame {
  const config = getExerciseConfig(exercise)
  const frame: TrackerFrame = {
    repCounted: false,
    secondsDelta: 0,
    phase: state.phase,
    angle: null,
    personVisible: false,
    cue: '',
  }

  if (!config || !points || points.length < 29) {
    resetToUnseen(state, nowMs, frame, 'Step back so your whole body is visible')
    return frame
  }

  if (config.kind === 'timed') {
    return updateTimed(state, config, points, aspect, nowMs, frame)
  }
  return updateReps(state, config, points, aspect, nowMs, frame)
}

function resetToUnseen(state: TrackerState, nowMs: number, frame: TrackerFrame, cue: string): TrackerFrame {
  state.phase = 'unknown'
  state.sidePhases = []
  state.smoothed = []
  state.lastUpdateMs = nowMs
  frame.phase = 'unknown'
  frame.cue = cue
  return frame
}

function updateReps(
  state: TrackerState,
  config: RepConfig,
  points: PosePoint[],
  aspect: number,
  nowMs: number,
  frame: TrackerFrame,
): TrackerFrame {
  // Optional torso-position gate: only count while the body is in the right
  // overall position (e.g. plank for mountain climbers, standing for high knees).
  if (config.measure === 'joint' && config.torsoGate) {
    const theta = torsoAngleFromVertical(points, aspect)
    const gateOpen = theta !== null && (config.torsoGate === 'upright' ? theta <= 40 : theta >= 55)
    if (!gateOpen) {
      frame.personVisible = true
      state.phase = 'unknown'
      frame.phase = 'unknown'
      frame.cue = config.torsoGate === 'horizontal' ? 'Get into a plank position' : 'Stand upright in frame'
      return frame
    }
  }

  const measurements =
    config.measure === 'joint'
      ? (config.sides ?? []).map((side) => measureSide(points, side, aspect, config.minVisibility))
      : config.measure === 'armsUp'
        ? [measureArmsUp(points)]
        : config.measure === 'hipLift'
          ? HIP_LIFT_PAIRS.map((pair) =>
              measureHipLift(points, pair, aspect, config.minVisibility ?? VISIBILITY_MIN),
            )
          : [measureTorsoUpright(points, aspect)]

  if (measurements.every((m) => m === null)) {
    return resetToUnseen(state, nowMs, frame, 'Make sure your whole body is in frame')
  }

  frame.personVisible = true

  // Symmetric moves: both sides share one machine, so one rep = one count.
  if (config.symmetric) {
    updateSymmetricReps(state, config, measurements, nowMs, frame)
    return frame
  }

  const usable = measurements.filter((m): m is number => m !== null)
  frame.angle = Math.min(...usable)

  // (Re)initialize per-side machine state when the exercise changes.
  if (state.sidePhases.length !== measurements.length) {
    state.sidePhases = measurements.map(() => 'unknown' as TrackPhase)
    state.smoothed = measurements.map(() => null)
  }

  const isDown = (angle: number) =>
    config.direction === 'opens' ? angle <= config.downThreshold : angle >= config.downThreshold
  const isUp = (angle: number) =>
    config.direction === 'opens' ? angle >= config.upThreshold : angle <= config.upThreshold

  measurements.forEach((raw, i) => {
    if (raw === null) return
    const prev = state.smoothed[i]
    const angle = prev === null ? raw : prev + SMOOTHING * (raw - prev)
    state.smoothed[i] = angle

    const phase = state.sidePhases[i]
    if (phase === 'unknown') {
      // Arm the machine from wherever the person currently is.
      if (isUp(angle)) state.sidePhases[i] = 'up'
      else if (isDown(angle)) state.sidePhases[i] = 'down'
    } else if (phase === 'up') {
      if (isDown(angle)) state.sidePhases[i] = 'down'
    } else if (isUp(angle) && nowMs - state.lastRepAt >= config.minRepIntervalMs) {
      state.sidePhases[i] = 'up'
      state.lastRepAt = nowMs
      frame.repCounted = true
    }
  })

  // Aggregate phase for the UI badge: any side at the bottom wins.
  if (state.sidePhases.includes('down')) frame.phase = 'down'
  else if (state.sidePhases.includes('up')) frame.phase = 'up'
  else frame.phase = 'unknown'
  state.phase = frame.phase

  frame.cue =
    frame.phase === 'down'
      ? config.cues.atDown
      : frame.phase === 'up'
        ? config.cues.atUp
        : 'Get into position'
  return frame
}

/**
 * One shared rep machine for symmetric exercises. It arms 'down' from
 * whichever side is most flexed and counts when whichever side extends first
 * — a second count then requires a genuinely new rep, so a lagging or noisy
 * side can no longer register the same squat twice.
 */
function updateSymmetricReps(
  state: TrackerState,
  config: RepConfig,
  raw: (number | null)[],
  nowMs: number,
  frame: TrackerFrame,
): void {
  // (Re)initialize when the exercise changed or the person was lost.
  if (state.sidePhases.length !== 1 || state.smoothed.length !== 2) {
    state.sidePhases = ['unknown']
    state.smoothed = [null, null]
  }

  const usable = raw.filter((m): m is number => m !== null)
  const minRaw = Math.min(...usable)
  const maxRaw = Math.max(...usable)
  const prevMin = state.smoothed[0] ?? null
  const prevMax = state.smoothed[1] ?? null
  const minAngle = prevMin === null ? minRaw : prevMin + SMOOTHING * (minRaw - prevMin)
  const maxAngle = prevMax === null ? maxRaw : prevMax + SMOOTHING * (maxRaw - prevMax)
  state.smoothed[0] = minAngle
  state.smoothed[1] = maxAngle
  frame.angle = minAngle

  // Hysteresis with one lenient check per direction: 'opens' (squat-like)
  // arms when any side is deeply bent (min) and completes when any side is
  // fully extended (max); 'closes' (sit-up-like) mirrors it.
  const isDown =
    config.direction === 'opens'
      ? minAngle <= config.downThreshold
      : maxAngle >= config.downThreshold
  const isUp =
    config.direction === 'opens'
      ? maxAngle >= config.upThreshold
      : minAngle <= config.upThreshold

  const phase = state.sidePhases[0]
  if (phase === 'unknown') {
    // Arm the machine from wherever the person currently is.
    if (isUp) state.sidePhases[0] = 'up'
    else if (isDown) state.sidePhases[0] = 'down'
  } else if (phase === 'up') {
    if (isDown) state.sidePhases[0] = 'down'
  } else if (isUp && nowMs - state.lastRepAt >= config.minRepIntervalMs) {
    state.sidePhases[0] = 'up'
    state.lastRepAt = nowMs
    frame.repCounted = true
  }

  frame.phase = state.sidePhases[0]
  state.phase = frame.phase
  frame.cue =
    frame.phase === 'down'
      ? config.cues.atDown
      : frame.phase === 'up'
        ? config.cues.atUp
        : 'Get into position'
}

function updateTimed(
  state: TrackerState,
  config: TimedConfig,
  points: PosePoint[],
  aspect: number,
  nowMs: number,
  frame: TrackerFrame,
): TrackerFrame {
  const dtMs = state.lastUpdateMs === null ? 0 : Math.min(MAX_FRAME_GAP_MS, nowMs - state.lastUpdateMs)
  state.lastUpdateMs = nowMs

  const check = config.pose === 'plank' ? checkPlank(points, aspect) : checkWallSit(points, aspect)
  if (check === 'unseen') {
    frame.phase = 'unknown'
    frame.cue =
      config.pose === 'plank'
        ? 'Put the device on the floor at your side — keep shoulders and hips in view'
        : 'Make sure your whole body is in frame'
    return frame
  }

  frame.personVisible = true
  const inPose = check === 'yes'
  if (inPose) {
    state.holdSeconds += dtMs / 1000
    const whole = Math.floor(state.holdSeconds)
    if (whole > state.holdEmitted) {
      frame.secondsDelta = whole - state.holdEmitted
      state.holdEmitted = whole
    }
  }

  frame.phase = inPose ? 'up' : 'unknown'
  frame.cue = inPose ? config.cues.inPose : config.cues.outPose
  return frame
}
