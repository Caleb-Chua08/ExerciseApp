import program from '../data/program.json'
import { diffInDays } from './dates'

export interface PlannedExercise {
  exercise: string
  unit: 'reps' | 'seconds'
  target: number
}

export type DaySchedule =
  | { kind: 'unscheduled' }
  | { kind: 'rest'; dayNumber: number; week: number }
  | {
      kind: 'workout'
      /** Ordered circuit of exercises for the day (each ≥15 min sessions). */
      exercises: PlannedExercise[]
      dayNumber: number
      week: number
    }

/** Sequential cycle of workout/rest days — repeats forever. */
const cycle = program.cycle as Array<{ type: 'workout' | 'rest'; exercises?: string[] }>

const repTable = program.repTable as Array<{ week: number; reps: Record<string, number> }>

/** Number of weeks in one program cycle before the difficulty increment repeats. */
export const CYCLE_WEEKS = repTable.length

/** Total days in one full program cycle. */
export const CYCLE_LENGTH_DAYS = CYCLE_WEEKS * 7

/** Exercises tracked in seconds (holds) rather than reps. */
const timedExercises = new Set(program.timedExercises as string[])

/** Rough MET-based energy estimate per rep (or per second for holds), ~70 kg adult. */
const kcalPerUnit = program.kcalPerUnit as Record<string, number>

/** Typical seconds of work per rep, used for session duration estimates. */
const secondsPerRep = program.secondsPerRep as Record<string, number>

/** Rest between circuit exercises, included in duration estimates. */
export const REST_BETWEEN_EXERCISES_SECONDS = 80

/** Energy balance: losing 1 kg of body fat requires ≈ 7,700 kcal of deficit. */
export const KCAL_PER_KG = 7700

/** Weight-loss goal this plan is calibrated to support within a month. */
export const GOAL_KG_PER_MONTH = 3

/** kcal burned per rep — or per second for hold exercises (plank, wall sit). */
export function getKcalPerUnit(exercise: string): number {
  return kcalPerUnit[exercise] ?? 0.1
}

/** Estimated session length in seconds: work time + rest between exercises. */
export function estimateSessionSeconds(exercises: PlannedExercise[]): number {
  const work = exercises.reduce(
    (sum, e) => sum + (e.unit === 'seconds' ? e.target : e.target * (secondsPerRep[e.exercise] ?? 3)),
    0,
  )
  const rest = Math.max(0, exercises.length - 1) * REST_BETWEEN_EXERCISES_SECONDS
  return Math.round(work + rest)
}

/**
 * Resolves the schedule for a calendar date based on when the user started the
 * program. Days step through the repeating weekly cycle: six circuit sessions
 * (each a chain of exercises totalling ≥15 minutes) and one rest day.
 * Difficulty ramps up across the 4 weeks of the rep table, and every full pass
 * through the rep table adds a little more (progressive overload): +2 reps per
 * cycle for rep exercises, +10 seconds per cycle for holds.
 */
export function getDaySchedule(isoDate: string, startDate: string): DaySchedule {
  const dayNumber = diffInDays(isoDate, startDate) + 1
  if (dayNumber < 1) return { kind: 'unscheduled' }

  const weekIndex = Math.floor((dayNumber - 1) / 7)
  const cycleNumber = Math.floor(weekIndex / repTable.length)
  const weekRow = repTable[weekIndex % repTable.length]
  const entry = cycle[(dayNumber - 1) % cycle.length]

  if (!entry || entry.type === 'rest' || !entry.exercises?.length) {
    return { kind: 'rest', dayNumber, week: weekIndex + 1 }
  }

  const exercises: PlannedExercise[] = entry.exercises.map((name) => {
    const timed = timedExercises.has(name)
    return {
      exercise: name,
      unit: timed ? 'seconds' : 'reps',
      target: (weekRow.reps[name] ?? 0) + cycleNumber * (timed ? 10 : 2),
    }
  })

  return { kind: 'workout', exercises, dayNumber, week: weekIndex + 1 }
}
