interface BearDemoProps {
  exercise: string
}

interface DemoConfig {
  /** Pose class (`bd--<pose>`) that drives the CSS choreography. */
  pose: string
  /** Front-view variant — jumping jacks read better head-on. */
  front?: boolean
  /** Key form cues a first-timer can follow while mirroring the bear. */
  cues: string[]
  /** Rhythm hint shown under the cues. */
  tempo: string
}

/**
 * Per-exercise demo setup. Each entry pairs a pose (a set of coordinated
 * joint keyframes in index.css) with the cues that matter most for doing
 * the movement correctly, so someone who has never done it can watch the
 * bear, read the cues, and copy both.
 */
const DEMOS: Record<string, DemoConfig> = {
  Squats: {
    pose: 'squats',
    cues: ['Feet shoulder-width apart', 'Sit back, weight in heels', 'Chest up, knees over toes'],
    tempo: 'Down slow, up steady — about 2 s per rep',
  },
  'Squat jumps': {
    pose: 'squat-jumps',
    cues: ['Crouch low, then explode up', 'Reach arms as you jump', 'Land soft on bent knees'],
    tempo: 'Explosive — about 1.5 s per rep',
  },
  'Push-ups': {
    pose: 'pushups',
    cues: ['Hands under shoulders', 'Body one straight line', 'Elbows back, lower chest slowly'],
    tempo: 'Controlled — about 2 s per rep',
  },
  Lunges: {
    pose: 'lunges',
    cues: ['Big step forward', 'Drop straight down, back knee hovers', 'Front knee over the ankle'],
    tempo: 'Alternating legs — about 2.5 s per rep',
  },
  'Glute bridges': {
    pose: 'glute-bridges',
    cues: ['Lie back, knees bent, feet flat', 'Drive through the heels', 'Squeeze glutes at the top'],
    tempo: 'Lift, pause, lower — about 2 s per rep',
  },
  'Sit-ups': {
    pose: 'situps',
    cues: ['Knees bent, feet on the floor', 'Hands gently behind the ears', 'Curl up — never yank the neck'],
    tempo: 'Curl up on an exhale — about 2 s per rep',
  },
  'Jumping jacks': {
    pose: 'jumping-jacks',
    front: true,
    cues: ['Jump feet wide, arms overhead', 'Keep a light, steady rhythm'],
    tempo: 'One beat out, one beat in — about 1 s per rep',
  },
  'High knees': {
    pose: 'high-knees',
    cues: ['Drive knees to hip height', 'Stay on the balls of your feet', 'Pump the opposite arm'],
    tempo: 'Quick, light steps — about 1 rep per second',
  },
  'Mountain climbers': {
    pose: 'mountain-climbers',
    cues: ['Start in a strong plank', 'Drive one knee at a time', 'Hips stay level, core braced'],
    tempo: 'Fast feet — about 1 rep per second',
  },
  Plank: {
    pose: 'plank',
    cues: ['Elbows under shoulders', 'Squeeze core and glutes', 'Breathe — hold one straight line'],
    tempo: 'Hold steady and breathe',
  },
  'Wall sit': {
    pose: 'wall-sit',
    cues: ['Back flat against the wall', 'Thighs parallel to the floor', 'Knees at 90° over the ankles'],
    tempo: 'Hold still and breathe',
  },
  Burpees: {
    pose: 'burpees',
    cues: ['Squat and plant hands down', 'Kick back to a plank', 'Jump up, reach for the sky'],
    tempo: 'One flowing rep — about 3 s each',
  },
}

const FALLBACK = DEMOS['Squats']

export default function BearDemo({ exercise }: BearDemoProps) {
  const demo = DEMOS[exercise] ?? FALLBACK

  return (
    <div aria-hidden className="flex flex-col items-center">
      {/* Extra headroom above (viewBox starts at -36) so jump apices never clip */}
      <svg viewBox="0 -36 260 236" className={`bd bd--${demo.pose} h-44 w-60`}>
        {/* Ground shadow + props (outside the animated figure so they stay put) */}
        <ellipse className="bd-shadow" cx="118" cy="192" rx="44" ry="5" fill="var(--color-ink)" opacity="0.09" />
        <g className="bd-prop">
          <rect x="150" y="26" width="16" height="167" rx="4" fill="var(--color-line-strong)" />
          <rect x="152" y="176" width="14" height="15" rx="3" fill="var(--color-line)" />
        </g>
        {demo.front ? <FrontBear /> : <SideBear />}
      </svg>

      <ul className="mt-1 flex max-w-xs flex-wrap justify-center gap-1.5">
        {demo.cues.map((cue) => (
          <li
            key={cue}
            className="rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-semibold leading-relaxed text-accent"
          >
            {cue}
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-[11px] font-medium text-ink-faint">{demo.tempo}</p>
    </div>
  )
}

/** Side profile facing left — most exercises read best from the side. */
function SideBear() {
  return (
    <g className="bd-figure">
      <g className="bd-bob">
        {/* Far leg (behind the body) */}
        <g className="bd-legB">
          <rect x="111" y="118" width="14" height="46" rx="7" fill="var(--color-bear-shade)" />
          <g className="bd-shinB">
            <rect x="112.5" y="158" width="11" height="32" rx="5.5" fill="var(--color-bear-shade)" />
            <ellipse cx="114" cy="189" rx="9" ry="4.5" fill="var(--color-bear-light)" />
          </g>
        </g>

        {/* Torso, head, arms — everything above the hips leans together */}
        <g className="bd-torso">
          <circle cx="112" cy="121" r="15" fill="var(--color-bear)" />
          <rect x="103" y="58" width="31" height="70" rx="15" fill="var(--color-bear)" />
          <circle cx="106" cy="116" r="6" fill="var(--color-bear-light)" />

          <g className="bd-head">
            <circle cx="108" cy="12" r="8.5" fill="var(--color-bear)" />
            <circle cx="108" cy="12" r="4.5" fill="var(--color-blush)" />
            <circle cx="140" cy="12" r="8.5" fill="var(--color-bear)" />
            <circle cx="140" cy="12" r="4.5" fill="var(--color-blush)" />
            <circle cx="124" cy="33" r="22" fill="var(--color-bear)" />
            {/* Workout sweatband */}
            <rect x="107" y="20" width="34" height="7" rx="3.5" fill="var(--color-blush)" />
            <circle cx="142" cy="22" r="3.2" fill="var(--color-blush)" />
            <circle cx="116" cy="30" r="2.6" fill="var(--color-bear-dark)" />
            <ellipse cx="111" cy="39" rx="10.5" ry="8.5" fill="var(--color-bear-light)" />
            <ellipse cx="106.5" cy="35.5" rx="3" ry="2.4" fill="var(--color-bear-dark)" />
            <path d="M 105 44 Q 109 46.5 113 45" fill="none" stroke="var(--color-bear-dark)" strokeWidth="1.2" strokeLinecap="round" />
            <circle cx="122" cy="43" r="4" fill="var(--color-blush)" />
          </g>

          {/* Near arm */}
          <g className="bd-armF">
            <rect x="120" y="69" width="10" height="38" rx="5" fill="var(--color-bear)" />
            <g className="bd-foreF">
              <rect x="120.5" y="103" width="9" height="30" rx="4.5" fill="var(--color-bear)" />
              <circle cx="125" cy="135" r="5.5" fill="var(--color-bear-light)" />
            </g>
          </g>

          {/* Far arm */}
          <g className="bd-armB">
            <rect x="120" y="69" width="10" height="38" rx="5" fill="var(--color-bear-shade)" />
            <g className="bd-foreB">
              <rect x="120.5" y="103" width="9" height="30" rx="4.5" fill="var(--color-bear-shade)" />
              <circle cx="125" cy="135" r="5.5" fill="var(--color-bear-light)" />
            </g>
          </g>
        </g>

        {/* Near leg (in front of the body) */}
        <g className="bd-legF">
          <rect x="111" y="118" width="14" height="46" rx="7" fill="var(--color-bear)" />
          <g className="bd-shinF">
            <rect x="112.5" y="158" width="11" height="32" rx="5.5" fill="var(--color-bear)" />
            <ellipse cx="114" cy="189" rx="9" ry="4.5" fill="var(--color-bear-light)" />
          </g>
        </g>
      </g>
    </g>
  )
}

/** Head-on view — only used for jumping jacks, where the spread reads best. */
function FrontBear() {
  return (
    <g className="bd-figure">
      <g className="bd-bob">
        {/* Legs */}
        <g className="bd-legL">
          <rect x="114.5" y="144" width="13" height="36" rx="6.5" fill="var(--color-bear)" />
          <ellipse cx="118" cy="184" rx="8.5" ry="4.5" fill="var(--color-bear-light)" />
        </g>
        <g className="bd-legR">
          <rect x="132.5" y="144" width="13" height="36" rx="6.5" fill="var(--color-bear)" />
          <ellipse cx="142" cy="184" rx="8.5" ry="4.5" fill="var(--color-bear-light)" />
        </g>

        {/* Body */}
        <rect x="108" y="68" width="44" height="82" rx="22" fill="var(--color-bear)" />
        <ellipse cx="130" cy="116" rx="15" ry="22" fill="var(--color-bear-light)" />

        {/* Head */}
        <circle cx="106" cy="22" r="9" fill="var(--color-bear)" />
        <circle cx="106" cy="22" r="4.5" fill="var(--color-blush)" />
        <circle cx="154" cy="22" r="9" fill="var(--color-bear)" />
        <circle cx="154" cy="22" r="4.5" fill="var(--color-blush)" />
        <circle cx="130" cy="42" r="26" fill="var(--color-bear)" />
        <rect x="108" y="31" width="44" height="7" rx="3.5" fill="var(--color-blush)" />
        <circle cx="154" cy="34" r="3.2" fill="var(--color-blush)" />
        <circle cx="121" cy="40" r="2.8" fill="var(--color-bear-dark)" />
        <circle cx="139" cy="40" r="2.8" fill="var(--color-bear-dark)" />
        <ellipse cx="130" cy="52" rx="11" ry="8.5" fill="var(--color-bear-light)" />
        <ellipse cx="130" cy="49" rx="3.2" ry="2.6" fill="var(--color-bear-dark)" />
        <path d="M 126 56.5 Q 130 59 134 56.5" fill="none" stroke="var(--color-bear-dark)" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="112" cy="50" r="4.5" fill="var(--color-blush)" />
        <circle cx="148" cy="50" r="4.5" fill="var(--color-blush)" />

        {/* Arms */}
        <g className="bd-armL">
          <rect x="104.5" y="78" width="11" height="46" rx="5.5" fill="var(--color-bear)" />
          <circle cx="110" cy="126" r="6.5" fill="var(--color-bear-light)" />
        </g>
        <g className="bd-armR">
          <rect x="134.5" y="78" width="11" height="46" rx="5.5" fill="var(--color-bear)" />
          <circle cx="150" cy="126" r="6.5" fill="var(--color-bear-light)" />
        </g>
      </g>
    </g>
  )
}
