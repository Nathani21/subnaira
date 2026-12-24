import { createCatchUpRunner } from '../src/lib/catch-up-runner';
import { ScheduleError } from '../src/lib/notification-kinds';
import { emptySavedData, type SavedData } from '../src/lib/subscriptions';
import type { TrialCatchUp } from '../src/lib/trial-catch-up';

const timing = { daysBefore: 1, hour: 9 };
const nameOf = (id: string) => `trial-catch-up:${id}:2026-12-23`;

/** Saved data with a free trial ending 23 December for each id. */
const trials = (...ids: string[]): SavedData => ({
  ...emptySavedData(),
  subscriptions: ids.map((id) => ({
    id,
    name: id,
    amount: 650_000,
    currency: 'NGN',
    cycle: 'monthly',
    firstCharge: '2026-12-23',
    freeTrial: true,
  })),
});

/** A runner on a pretend phone, at 14:00 on 22 December: too late for the normal 9:00 reminder. */
function setUp() {
  const phone = new Map<string, Date>();
  const broken = new Set<string>();
  const time = { now: new Date(2026, 11, 22, 14) };
  const schedule = async (catchUps: readonly TrialCatchUp[], allowed: readonly string[]) => {
    // Give other runs a chance to get in the way, as the real phone would.
    await new Promise<void>((resolve) => setTimeout(resolve, 1));
    for (const name of phone.keys()) {
      if (!allowed.includes(name)) {
        phone.delete(name);
      }
    }
    const failed = catchUps.map((item) => item.identifier).filter((name) => broken.has(name));
    for (const { identifier, at } of catchUps) {
      if (!broken.has(identifier)) {
        phone.set(identifier, at);
      }
    }
    if (failed.length > 0) {
      throw new ScheduleError('failed', failed);
    }
  };
  return { phone, broken, time, runner: createCatchUpRunner(schedule, () => time.now) };
}

/** 'ok' or 'failed', so tests can wait for a run that is meant to fail. */
const outcome = (run: Promise<void>) =>
  run.then(
    () => 'ok',
    () => 'failed',
  );

describe('createCatchUpRunner', () => {
  it('schedules a catch-up for a late trial', async () => {
    const { phone, runner } = setUp();
    runner.open(trials());
    await runner.run(trials('a'), timing);
    expect([...phone]).toEqual([[nameOf('a'), new Date(2026, 11, 22, 15)]]);
  });

  it('schedules nothing for trials that were there when the app opened', async () => {
    const { phone, runner } = setUp();
    runner.open(trials('a'));
    await runner.run(trials('a'), timing);
    expect(phone.size).toBe(0);
  });

  it('counts a trial saved after opening, even if the first run comes later', async () => {
    const { phone, runner } = setUp();
    runner.open(trials());
    // Notifications were off, so nothing ran; the data has changed since.
    runner.open(trials('a'));
    await runner.run(trials('a'), timing);
    expect([...phone.keys()]).toEqual([nameOf('a')]);
  });

  it('cancels a leftover catch-up on the first run', async () => {
    const { phone, runner } = setUp();
    phone.set(nameOf('deleted'), new Date(2026, 11, 22, 15));
    runner.open(trials());
    await runner.run(trials(), timing);
    expect(phone.size).toBe(0);
  });

  it('does not postpone a catch-up when another save overlaps', async () => {
    const { phone, time, runner } = setUp();
    runner.open(trials());
    const first = runner.run(trials('a'), timing);
    const second = runner.run(trials('a'), timing);
    await first;
    time.now = new Date(2026, 11, 22, 14, 30);
    await second;
    expect(phone.get(nameOf('a'))).toEqual(new Date(2026, 11, 22, 15));
  });

  it('retries only the one that failed', async () => {
    const { phone, broken, time, runner } = setUp();
    runner.open(trials());
    broken.add(nameOf('b'));
    expect(await outcome(runner.run(trials('a', 'b'), timing))).toBe('failed');
    broken.clear();
    time.now = new Date(2026, 11, 22, 16);
    expect(await outcome(runner.run(trials('a', 'b'), timing))).toBe('ok');
    expect(phone.get(nameOf('a'))).toEqual(new Date(2026, 11, 22, 15));
    expect(phone.get(nameOf('b'))).toEqual(new Date(2026, 11, 22, 17));
  });

  it('keeps reporting a failure until it is fixed, even when saves overlap', async () => {
    const { broken, runner } = setUp();
    runner.open(trials());
    broken.add(nameOf('a'));
    const runs = [runner.run(trials('a'), timing), runner.run(trials('a'), timing)];
    expect(await Promise.all(runs.map(outcome))).toEqual(['failed', 'failed']);
  });

  it('stops reporting a failure once its trial is deleted', async () => {
    const { broken, runner } = setUp();
    runner.open(trials());
    broken.add(nameOf('a'));
    const runs = [runner.run(trials('a'), timing), runner.run(trials(), timing)];
    expect(await Promise.all(runs.map(outcome))).toEqual(['failed', 'ok']);
  });

  it('is not confused by a trial removed and put back while an earlier run is failing', async () => {
    const { phone, broken, runner } = setUp();
    runner.open(trials());
    broken.add(nameOf('a'));
    const first = outcome(runner.run(trials('a'), timing));
    const later = [runner.run(trials(), timing), runner.run(trials('a'), timing)].map(outcome);
    expect(await first).toBe('failed');
    broken.clear();
    expect(await Promise.all(later)).toEqual(['ok', 'ok']);
    const scheduled = phone.get(nameOf('a'));
    await runner.run(trials('a'), timing);
    expect(phone.get(nameOf('a'))).toBe(scheduled);
  });

  it('retries everything when the phone gives no details', async () => {
    let fail = true;
    const planned: number[] = [];
    const runner = createCatchUpRunner(
      async (catchUps) => {
        planned.push(catchUps.length);
        if (fail) {
          throw new Error('no details');
        }
      },
      () => new Date(2026, 11, 22, 14),
    );
    runner.open(trials());
    await outcome(runner.run(trials('a', 'b'), timing));
    fail = false;
    await runner.run(trials('a', 'b'), timing);
    await runner.run(trials('a', 'b'), timing);
    expect(planned).toEqual([2, 2, 0]);
  });
});
