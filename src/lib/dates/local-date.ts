export function getLocalDateForTimeZone(
  instant: Date,
  timeZone: string,
): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
}

export function isValidLocalDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

export function addCalendarDays(localDate: string, days: number) {
  if (!isValidLocalDate(localDate) || !Number.isInteger(days)) {
    throw new RangeError("A valid local date and whole-day offset are required.");
  }
  const date = new Date(`${localDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function addCalendarMonths(localDate: string, months: number) {
  if (!isValidLocalDate(localDate) || !Number.isInteger(months)) {
    throw new RangeError("A valid local date and whole-month offset are required.");
  }
  const [year, month, day] = localDate.split("-").map(Number);
  const targetMonth = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDayOfTargetMonth = new Date(
    Date.UTC(
      targetMonth.getUTCFullYear(),
      targetMonth.getUTCMonth() + 1,
      0,
    ),
  ).getUTCDate();
  targetMonth.setUTCDate(Math.min(day!, lastDayOfTargetMonth));
  return targetMonth.toISOString().slice(0, 10);
}

export function getStartOfLocalDateUtc(localDate: string, timeZone: string) {
  if (!isValidLocalDate(localDate)) {
    throw new RangeError("A valid local date is required.");
  }

  const [year, month, day] = localDate.split("-").map(Number);
  const desiredLocalMidnight = Date.UTC(year, month - 1, day);
  let candidate = desiredLocalMidnight;
  const candidates = [candidate];

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(candidate));
    const values = Object.fromEntries(
      parts.map(({ type, value }) => [type, Number(value)]),
    );
    const representedLocalTime = Date.UTC(
      values.year,
      values.month - 1,
      values.day,
      values.hour,
      values.minute,
      values.second,
    );
    const adjustment = desiredLocalMidnight - representedLocalTime;
    candidate += adjustment;
    if (adjustment === 0) return new Date(candidate);
    candidates.push(candidate);
  }

  // Some zones change their UTC offset at midnight, so the correction can
  // oscillate between 23:00 on the previous date and 01:00 on the requested
  // date. In that case, return the earliest candidate that is actually on
  // the requested date instead of the last (possibly previous-day) guess.
  const firstInstantOnDate = candidates
    .filter(
      (timestamp) =>
        getLocalDateForTimeZone(new Date(timestamp), timeZone) === localDate,
    )
    .sort((left, right) => left - right)[0];
  if (firstInstantOnDate !== undefined) return new Date(firstInstantOnDate);

  throw new RangeError(`Local date ${localDate} does not exist in ${timeZone}.`);
}

export function getMiddleOfLocalDateUtc(localDate: string, timeZone: string) {
  const start = getStartOfLocalDateUtc(localDate, timeZone);
  let nextDate = addCalendarDays(localDate, 1);
  let end: Date;

  // A timezone can skip a whole calendar date when its offset changes.
  // Use the next date that exists to find the end of this local day.
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      end = getStartOfLocalDateUtc(nextDate, timeZone);
      return new Date(start.getTime() + (end.getTime() - start.getTime()) / 2);
    } catch (error) {
      if (
        !(error instanceof RangeError) ||
        !error.message.startsWith("Local date ")
      ) {
        throw error;
      }
      nextDate = addCalendarDays(nextDate, 1);
    }
  }

  throw new RangeError(`Could not find the end of local date ${localDate} in ${timeZone}.`);
}
