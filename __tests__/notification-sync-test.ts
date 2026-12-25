import { ScheduleError } from '../src/lib/notification-kinds';
import { type PlannedNotification, replaceNotifications } from '../src/lib/notification-sync';

const plan = (identifier: string): PlannedNotification => ({
  identifier,
  title: identifier,
  body: '',
  data: {},
  at: new Date(2026, 11, 26, 9),
});

const isOld = ({ identifier }: { identifier: string }) => identifier.startsWith('old');

/** A pretend phone holding `scheduled`; cancelling or scheduling anything in `broken` fails. */
function phoneWith(scheduled: string[], broken: string[] = []) {
  const names = new Set(scheduled);
  const check = (identifier: string) => {
    if (broken.includes(identifier)) {
      throw new Error(`${identifier} broke`);
    }
  };
  return {
    names,
    list: async () => [...names].map((identifier) => ({ identifier })),
    cancel: async (identifier: string) => {
      check(identifier);
      names.delete(identifier);
    },
    schedule: async ({ identifier }: PlannedNotification) => {
      check(identifier);
      names.add(identifier);
    },
  };
}

/** Runs it and returns the problem: which couldn't be scheduled, and the message. Null when all went well. */
async function problem(phone: ReturnType<typeof phoneWith>, planned: string[]) {
  try {
    await replaceNotifications(phone, isOld, planned.map(plan), 'reminders');
    return null;
  } catch (error) {
    return error instanceof ScheduleError ? { failed: error.failed, message: error.message } : error;
  }
}

describe('replaceNotifications', () => {
  it('cancels the old ones, schedules the new ones and leaves the rest alone', async () => {
    const phone = phoneWith(['old-1', 'other', 'old-2']);
    expect(await problem(phone, ['new-1', 'new-2'])).toBe(null);
    expect([...phone.names]).toEqual(['other', 'new-1', 'new-2']);
  });

  it('only cancels when there is nothing to schedule', async () => {
    const phone = phoneWith(['old-1', 'other']);
    expect(await problem(phone, [])).toBe(null);
    expect([...phone.names]).toEqual(['other']);
  });

  it('still cancels and schedules the rest when one old one cannot be cancelled', async () => {
    const phone = phoneWith(['old-1', 'old-2'], ['old-1']);
    expect(await problem(phone, ['new-1'])).toEqual({
      failed: [],
      message: "1 of 2 old reminders couldn't be cancelled: old-1 broke",
    });
    expect([...phone.names]).toEqual(['old-1', 'new-1']);
  });

  it('still schedules when the old ones cannot be listed', async () => {
    const phone = phoneWith([]);
    phone.list = async () => {
      throw new Error('no list');
    };
    expect(await problem(phone, ['new-1'])).toEqual({
      failed: [],
      message: "old reminders couldn't be checked: no list",
    });
    expect([...phone.names]).toEqual(['new-1']);
  });

  it('names only the ones that could not be scheduled', async () => {
    const phone = phoneWith([], ['new-1']);
    expect(await problem(phone, ['new-1', 'new-2'])).toEqual({
      failed: ['new-1'],
      message: "1 of 2 reminders couldn't be scheduled: new-1 broke",
    });
    expect([...phone.names]).toEqual(['new-2']);
  });

  it('reports both kinds of problem together', async () => {
    const phone = phoneWith(['old-1'], ['old-1', 'new-1']);
    expect(await problem(phone, ['new-1'])).toEqual({
      failed: ['new-1'],
      message:
        "1 of 1 old reminders couldn't be cancelled: old-1 broke; 1 of 1 reminders couldn't be scheduled: new-1 broke",
    });
  });
});
