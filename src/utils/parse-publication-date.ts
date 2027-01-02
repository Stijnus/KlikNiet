function zonedLocalTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): Date {
  const localAsUtc = Date.UTC(year, month - 1, day, hour, minute);

  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: "Europe/Brussels",
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    const offsetAt = (timestamp: number): number => {
      const parts = formatter.formatToParts(new Date(timestamp));
      const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
      const formatted = Date.UTC(
        value("year"),
        value("month") - 1,
        value("day"),
        value("hour"),
        value("minute"),
        value("second"),
      );
      return formatted - timestamp;
    };

    // Iterating once handles the DST boundary between the guess and the
    // resolved instant.
    const firstGuess = localAsUtc - offsetAt(localAsUtc);
    return new Date(localAsUtc - offsetAt(firstGuess));
  } catch {
    return new Date(localAsUtc);
  }
}

export function parsePublicationDate(raw: string | null | undefined): string {
  const value = raw?.trim() ?? "";
  if (!value) return "";

  const direct = new Date(value);
  if (!Number.isNaN(direct.getTime())) return direct.toISOString();

  const match = value.match(
    /(\d{1,2})[./](\d{1,2})[./](\d{4})(?:\s*[-–—]\s*(\d{1,2})[:h.](\d{2}))?/,
  );
  if (!match) return "";

  const [, day, month, year, hour = "0", minute = "0"] = match;
  const numericDay = Number(day);
  const numericMonth = Number(month);
  const numericYear = Number(year);
  const numericHour = Number(hour);
  const numericMinute = Number(minute);

  if (
    numericDay < 1 || numericDay > 31 ||
    numericMonth < 1 || numericMonth > 12 ||
    numericHour > 23 || numericMinute > 59
  ) {
    return "";
  }

  // Date-only values stay at UTC midnight, matching the existing feed parsers.
  const date = hour === "0" && minute === "0" && !match[4]
    ? new Date(Date.UTC(numericYear, numericMonth - 1, numericDay))
    : zonedLocalTimeToUtc(numericYear, numericMonth, numericDay, numericHour, numericMinute);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}
