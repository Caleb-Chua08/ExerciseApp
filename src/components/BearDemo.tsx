interface BearDemoProps {
  exercise: string
}

interface DemoPose {
  /** Whole-body movement (squat, jump, bob, hold…). */
  figure?: string
  /** Head + torso + arms curl together (sit-ups). */
  upper?: string
  leftArm?: string
  rightArm?: string
  leftLeg?: string
  rightLeg?: string
}

/**
 * Maps each exercise to a set of CSS animation classes on the bear's body
 * parts, so the bear demonstrates the movement before the workout starts.
 */
const DEMO_POSES: Record<string, DemoPose> = {
  Squats: { figure: 'animate-bd-squat' },
  'Squat jumps': { figure: 'animate-bd-jump' },
  Burpees: { figure: 'animate-bd-jump' },
  'Push-ups': { figure: 'animate-bd-bob' },
  Lunges: {
    figure: 'animate-bd-lunge',
    leftLeg: 'animate-bd-leg-lift',
    rightLeg: 'animate-bd-leg-lift-r',
  },
  'Glute bridges': { figure: 'animate-bd-bob' },
  'Sit-ups': { upper: 'animate-bd-situp' },
  'Jumping jacks': {
    figure: 'animate-bd-hop',
    leftArm: 'animate-bd-arm-raise',
    rightArm: 'animate-bd-arm-raise-r',
  },
  'High knees': {
    leftArm: 'animate-bd-arm-swing',
    rightArm: 'animate-bd-arm-swing-r',
    leftLeg: 'animate-bd-leg-fast',
    rightLeg: 'animate-bd-leg-fast-r',
  },
  'Mountain climbers': {
    leftLeg: 'animate-bd-leg-fast',
    rightLeg: 'animate-bd-leg-fast-r',
  },
  Plank: { figure: 'animate-bd-hold' },
  'Wall sit': { figure: 'animate-bd-hold' },
}

export default function BearDemo({ exercise }: BearDemoProps) {
  const pose = DEMO_POSES[exercise] ?? { figure: 'animate-bd-squat' }

  return (
    <div aria-hidden className="relative h-44 w-36">
      {/* Ground shadow */}
      <div className="absolute bottom-1 left-1/2 h-2 w-24 -translate-x-1/2 rounded-full bg-ink/10" />

      <div className={`absolute inset-x-0 bottom-0 top-2 ${pose.figure ?? ''}`}>
        {/* Upper body: head + torso + arms (curls together for sit-ups) */}
        <div className={`absolute inset-x-0 bottom-10 top-0 origin-bottom ${pose.upper ?? ''}`}>
          {/* Head */}
          <div className="absolute left-1/2 top-0 h-14 w-16 -translate-x-1/2">
            <div className="absolute -top-2 left-0.5 h-5 w-5 rounded-full bg-bear">
              <div className="absolute inset-[5px] rounded-full bg-blush" />
            </div>
            <div className="absolute -top-2 right-0.5 h-5 w-5 rounded-full bg-bear">
              <div className="absolute inset-[5px] rounded-full bg-blush" />
            </div>
            <div className="absolute inset-0 rounded-[40%] bg-bear" />
            <div className="absolute left-[13px] top-[22px] h-2 w-1.5 rounded-full bg-bear-dark" />
            <div className="absolute right-[13px] top-[22px] h-2 w-1.5 rounded-full bg-bear-dark" />
            <div className="absolute left-1/2 top-[30px] h-4 w-6 -translate-x-1/2 rounded-full bg-bear-light">
              <div className="absolute left-1/2 top-1 h-1.5 w-2 -translate-x-1/2 rounded-full bg-bear-dark" />
            </div>
          </div>

          {/* Torso */}
          <div className="absolute left-1/2 top-[52px] h-16 w-20 -translate-x-1/2 rounded-2xl bg-bear" />

          {/* Arms (pivot at the shoulder) */}
          <div
            className={`absolute left-[28px] top-[56px] h-12 w-4 origin-top rounded-full bg-bear ${pose.leftArm ?? ''}`}
          />
          <div
            className={`absolute right-[28px] top-[56px] h-12 w-4 origin-top rounded-full bg-bear ${pose.rightArm ?? ''}`}
          />
        </div>

        {/* Legs (pivot at the hip) */}
        <div
          className={`absolute bottom-0 left-[48px] h-14 w-5 origin-top rounded-full bg-bear ${pose.leftLeg ?? ''}`}
        />
        <div
          className={`absolute bottom-0 right-[48px] h-14 w-5 origin-top rounded-full bg-bear ${pose.rightLeg ?? ''}`}
        />
      </div>
    </div>
  )
}
