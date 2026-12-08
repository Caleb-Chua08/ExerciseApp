import { useEffect, useRef, useState } from 'react'
import { CameraOff, Loader2, RefreshCw, Sparkles, SwitchCamera } from 'lucide-react'
import { FilesetResolver, PoseLandmarker, type NormalizedLandmark } from '@mediapipe/tasks-vision'
import Button from './Button'
import {
  createTrackerState,
  POSE_CONNECTIONS,
  POSE_JOINTS,
  updateTracker,
  type PosePoint,
  type TrackPhase,
  type TrackerFrame,
} from '../lib/poseTracking'

// Pinned to the installed @mediapipe/tasks-vision version; the pose model is
// Google's hosted lite landmarker. Both are fetched once and cached by the
// browser — all inference then runs locally on the device.
const WASM_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm'
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'
const DETECT_INTERVAL_MS = 33

type Status = 'loading-model' | 'starting-camera' | 'tracking' | 'error'
type ErrorSource = 'model' | 'camera'

interface CameraTrackerProps {
  exercise: string
  unit: 'reps' | 'seconds'
  /** When true, keep the camera + overlay running but stop counting (e.g. the
   *  current exercise's target is reached in multi-exercise circuits). */
  paused?: boolean
  /** Called once per AI-counted rep. */
  onRep: () => void
  /** Called once per accrued second (timed exercises). */
  onSecond: () => void
}

export default function CameraTracker({ exercise, unit, paused = false, onRep, onSecond }: CameraTrackerProps) {
  const [status, setStatus] = useState<Status>('loading-model')
  const [errorSource, setErrorSource] = useState<ErrorSource>('camera')
  const [errorMsg, setErrorMsg] = useState('')
  const [facing, setFacing] = useState<'user' | 'environment'>('user')
  const [modelAttempt, setModelAttempt] = useState(0)
  const [cameraAttempt, setCameraAttempt] = useState(0)
  const [landmarker, setLandmarker] = useState<PoseLandmarker | null>(null)
  const [phase, setPhase] = useState<TrackPhase>('unknown')
  const [cue, setCue] = useState('')
  const [flash, setFlash] = useState<{ key: number; label: string } | null>(null)
  const [aspect, setAspect] = useState(3 / 4)

  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const trackerRef = useRef(createTrackerState())
  const facingRef = useRef(facing)
  const uiRef = useRef({ phase: 'unknown' as TrackPhase, cue: '' })
  const callbacksRef = useRef({ onRep, onSecond })
  const exerciseRef = useRef(exercise)
  const pausedRef = useRef(paused)

  useEffect(() => {
    callbacksRef.current = { onRep, onSecond }
    exerciseRef.current = exercise
    pausedRef.current = paused
    facingRef.current = facing
  })

  // Reset tracking state when the exercise changes (multi-exercise circuits)
  // without restarting the camera stream.
  useEffect(() => {
    trackerRef.current = createTrackerState()
    uiRef.current = { phase: 'unknown', cue: '' }
    setPhase('unknown')
    setCue('')
  }, [exercise])

  // Load the pose model once (and again on retry after a model error).
  useEffect(() => {
    let cancelled = false
    let instance: PoseLandmarker | null = null
    ;(async () => {
      try {
        const fileset = await FilesetResolver.forVisionTasks(WASM_BASE)
        instance = await createLandmarker(fileset)
        if (cancelled) {
          instance.close()
          return
        }
        setLandmarker(instance)
      } catch {
        if (cancelled) return
        setErrorSource('model')
        setErrorMsg("Couldn't load the AI pose model. Check your connection and try again.")
        setStatus('error')
      }
    })()
    return () => {
      cancelled = true
      instance?.close()
    }
  }, [modelAttempt])

  // Open the camera and run the detection loop (restarts on flip / retry).
  useEffect(() => {
    if (!landmarker) return
    const video = videoRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!video || !canvas || !ctx) return

    let cancelled = false
    let rafId = 0
    let flashTimer: number | undefined
    let stream: MediaStream | null = null
    let lastDetectAt = 0
    let lastTimestamp = 0

    const showFlash = (label: string) => {
      setFlash({ key: performance.now(), label })
      window.clearTimeout(flashTimer)
      flashTimer = window.setTimeout(() => setFlash(null), 1000)
    }

    const handleFrame = (frame: TrackerFrame) => {
      if (!pausedRef.current) {
        if (frame.repCounted) {
          callbacksRef.current.onRep()
          showFlash('Rep!')
        }
        if (frame.secondsDelta > 0) {
          for (let i = 0; i < frame.secondsDelta; i++) callbacksRef.current.onSecond()
          showFlash(`+${frame.secondsDelta} sec`)
        }
      }
      if (uiRef.current.phase !== frame.phase) {
        uiRef.current.phase = frame.phase
        setPhase(frame.phase)
      }
      if (uiRef.current.cue !== frame.cue) {
        uiRef.current.cue = frame.cue
        setCue(frame.cue)
      }
    }

    const draw = (points: NormalizedLandmark[] | null) => {
      const w = canvas.width
      const h = canvas.height
      ctx.clearRect(0, 0, w, h)
      if (!points || points.length < 29) return
      ctx.save()
      // The preview video is mirrored for the front camera; mirror the overlay
      // to match so the skeleton stays aligned with the person.
      if (facingRef.current === 'user') {
        ctx.translate(w, 0)
        ctx.scale(-1, 1)
      }
      const lineWidth = Math.max(2, w * 0.008)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.strokeStyle = 'rgba(214, 51, 108, 0.9)'
      ctx.lineWidth = lineWidth
      ctx.beginPath()
      for (const [a, b] of POSE_CONNECTIONS) {
        const pa = points[a]
        const pb = points[b]
        if (!pa || !pb) continue
        ctx.moveTo(pa.x * w, pa.y * h)
        ctx.lineTo(pb.x * w, pb.y * h)
      }
      ctx.stroke()
      const radius = Math.max(3, w * 0.011)
      for (const i of POSE_JOINTS) {
        const p = points[i]
        if (!p) continue
        ctx.beginPath()
        ctx.arc(p.x * w, p.y * h, radius, 0, Math.PI * 2)
        ctx.fillStyle = '#ffffff'
        ctx.fill()
        ctx.lineWidth = lineWidth * 0.75
        ctx.stroke()
      }
      ctx.restore()
    }

    const processFrame = (now: number) => {
      // detectForVideo requires strictly increasing timestamps.
      const timestamp = Math.max(now, lastTimestamp + 1)
      lastTimestamp = timestamp
      let points: NormalizedLandmark[] | null
      try {
        const result = landmarker.detectForVideo(video, timestamp)
        points = result.landmarks[0] ?? null
      } catch {
        return
      }
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        const nextAspect = video.videoWidth / video.videoHeight
        setAspect((prev) => (Math.abs(prev - nextAspect) < 0.01 ? prev : nextAspect))
      }
      draw(points)
      const frame = updateTracker(
        trackerRef.current,
        exerciseRef.current,
        points as PosePoint[] | null,
        video.videoWidth / video.videoHeight,
        now,
      )
      handleFrame(frame)
    }

    const onFrame = () => {
      if (cancelled) return
      const now = performance.now()
      if (video.readyState >= 2 && video.videoWidth > 0 && now - lastDetectAt >= DETECT_INTERVAL_MS) {
        lastDetectAt = now
        processFrame(now)
      }
      rafId = requestAnimationFrame(onFrame)
    }

    const start = async () => {
      try {
        setStatus('starting-camera')
        setErrorMsg('')
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
        if (cancelled) return
        video.srcObject = stream
        await video.play()
        if (cancelled) return
        setStatus('tracking')
        rafId = requestAnimationFrame(onFrame)
      } catch (err) {
        if (cancelled) return
        setErrorSource('camera')
        setErrorMsg(describeCameraError(err))
        setStatus('error')
      }
    }

    start()

    return () => {
      cancelled = true
      cancelAnimationFrame(rafId)
      window.clearTimeout(flashTimer)
      stream?.getTracks().forEach((track) => track.stop())
      video.srcObject = null
    }
  }, [landmarker, facing, cameraAttempt])

  const handleRetry = () => {
    if (errorSource === 'model') setModelAttempt((a) => a + 1)
    else setCameraAttempt((a) => a + 1)
  }

  const mirrored = facing === 'user'

  return (
    <div className="animate-rise-in mt-6">
      <div
        className="relative mx-auto w-full overflow-hidden rounded-2xl border border-line bg-ink shadow-card"
        style={{ aspectRatio: aspect, maxHeight: 'min(70vh, 560px)' }}
      >
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`absolute inset-0 h-full w-full object-cover ${mirrored ? 'scale-x-[-1]' : ''}`}
        />
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full object-cover" />

        <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-ink/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm">
          {status === 'loading-model' || status === 'starting-camera' ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              {status === 'loading-model' ? 'Loading AI pose model…' : 'Starting camera…'}
            </>
          ) : status === 'tracking' ? (
            <>
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              AI tracking
            </>
          ) : (
            <>
              <CameraOff className="h-3.5 w-3.5" aria-hidden />
              Camera off
            </>
          )}
        </div>

        {status === 'tracking' && (
          <button
            type="button"
            onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}
            className="absolute right-3 top-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-ink/70 text-white backdrop-blur-sm transition-colors duration-150 hover:bg-ink/90"
            aria-label="Switch camera"
          >
            <SwitchCamera className="h-4 w-4" aria-hidden />
          </button>
        )}

        {flash && (
          <span
            key={flash.key}
            className="animate-tick absolute right-3 top-14 rounded-full bg-accent px-3 py-1 text-xs font-bold text-white shadow-card"
          >
            {flash.label}
          </span>
        )}

        {status === 'tracking' && phase !== 'unknown' && (
          <span className="absolute bottom-14 left-1/2 -translate-x-1/2 rounded-full bg-white/90 px-3 py-1 text-xs font-bold uppercase tracking-wide text-accent shadow-card">
            {phase === 'down' ? 'Down' : unit === 'seconds' ? 'Holding' : 'Up'}
          </span>
        )}

        {status === 'tracking' && cue && (
          <p className="absolute inset-x-3 bottom-3 rounded-xl bg-ink/70 px-3 py-2 text-center text-xs font-medium text-white backdrop-blur-sm">
            {cue}
          </p>
        )}

        {status === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-canvas/95 p-6 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
              <CameraOff className="h-6 w-6" aria-hidden />
            </span>
            <p className="max-w-xs text-sm font-medium text-ink">{errorMsg}</p>
            <Button size="sm" onClick={handleRetry}>
              <RefreshCw className="h-4 w-4" aria-hidden />
              Retry
            </Button>
            <p className="text-xs text-ink-soft">Manual counting below still works.</p>
          </div>
        )}
      </div>

      <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-xs text-ink-faint">
        <Sparkles className="h-3.5 w-3.5" aria-hidden />
        {status === 'tracking'
          ? unit === 'seconds'
            ? 'Hold time counts automatically — stay in frame'
            : 'Reps count automatically — keep your whole body in frame'
          : 'Position your camera so your whole body is visible'}
      </p>
    </div>
  )
}

async function createLandmarker(
  fileset: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>,
): Promise<PoseLandmarker> {
  const buildOptions = (delegate: 'GPU' | 'CPU') =>
    ({
      baseOptions: { modelAssetPath: MODEL_URL, delegate },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    }) as const
  try {
    return await PoseLandmarker.createFromOptions(fileset, buildOptions('GPU'))
  } catch {
    // Fall back to CPU when WebGL is unavailable.
    return await PoseLandmarker.createFromOptions(fileset, buildOptions('CPU'))
  }
}

function describeCameraError(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError' || err.name === 'SecurityError') {
      return 'Camera access was blocked. Allow camera access, then tap retry.'
    }
    if (err.name === 'NotFoundError' || err.name === 'OverconstrainedError') {
      return 'No usable camera was found on this device.'
    }
  }
  return 'The camera could not be started. Tap retry to try again.'
}
