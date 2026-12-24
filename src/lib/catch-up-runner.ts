import { ScheduleError } from './notification-kinds';
import type { ReminderTiming } from './reminders';
import type { SavedData } from './subscriptions';
import { catchUpIdentifiers, type TrialCatchUp, trialCatchUps } from './trial-catch-up';

/**
 * Puts `catchUps` on the phone and cancels any catch-up not named in `allowed`.
 * Throws a `ScheduleError` if only some of them failed.
 */
export type ScheduleCatchUps = (catchUps: readonly TrialCatchUp[], allowed: readonly string[]) => Promise<void>;

/** Gives each late free trial its catch-up reminder exactly once. */
export interface CatchUpRunner {
  /** Notes the trials that were there when the app opened: they aren't new. Only the first call counts. */
  open: (data: SavedData) => void;
  /**
   * Schedules catch-ups for trials not dealt with yet, and cancels those whose trial is gone. Rejects
   * if any couldn't be scheduled; those are tried again on the next run.
   */
  run: (data: SavedData, timing: ReminderTiming) => Promise<void>;
}

/**
 * Creates the runner. Runs never overlap: each one waits for the one before, and only then compares
 * the data with what has been dealt with. So a quick second save can't repeat or postpone a
 * catch-up, and a run that works always includes whatever failed before it.
 *
 * @param schedule - Puts the catch-ups on the phone.
 * @param clock - Gives the current moment; replaced in tests.
 */
export function createCatchUpRunner(schedule: ScheduleCatchUps, clock: () => Date = () => new Date()): CatchUpRunner {
  let handled: ReadonlySet<string> | null = null;
  let queue: Promise<void> = Promise.resolve();

  const open = (data: SavedData) => {
    handled ??= new Set(catchUpIdentifiers(data));
  };

  const runNow = async (data: SavedData, timing: ReminderTiming) => {
    const names = catchUpIdentifiers(data);
    const catchUps = trialCatchUps(handled ?? new Set(), data, clock(), timing);
    try {
      await schedule(catchUps, names);
      handled = new Set(names);
    } catch (error) {
      // Without a list of which failed, none of them can be counted as done.
      const failed = error instanceof ScheduleError ? error.failed : catchUps.map((item) => item.identifier);
      handled = new Set(names.filter((name) => !failed.includes(name)));
      throw error;
    }
  };

  const run = (data: SavedData, timing: ReminderTiming): Promise<void> => {
    open(data);
    const result = queue.then(() => runNow(data, timing));
    // A failed run is reported to its caller, and must not stop the ones after it.
    queue = result.catch(() => undefined);
    return result;
  };

  return { open, run };
}
