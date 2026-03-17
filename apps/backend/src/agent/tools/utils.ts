export interface CronParseResult {
  valid: boolean;
  humanReadable?: string;
  reason?: string;
}

function inRange(value: number, min: number, max: number): boolean {
  return value >= min && value <= max;
}

function validatePart(part: string, min: number, max: number, name: string): string | null {
  if (part === "*") return null;

  const segments = part.split(",");
  for (const seg of segments) {
    if (!seg) return `${name} part contains empty segment`;

    if (seg.startsWith("*/")) {
      const stepVal = Number(seg.slice(2));
      if (!Number.isInteger(stepVal) || stepVal <= 0) return `${name} step value invalid`;
      continue;
    }

    if (seg.includes("-")) {
      const [a, b] = seg.split("-");
      const start = Number(a);
      const end = Number(b);
      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        !inRange(start, min, max) ||
        !inRange(end, min, max) ||
        start > end
      ) {
        return `${name} range ${seg} out of bounds`;
      }
      continue;
    }

    const v = Number(seg);
    if (!Number.isInteger(v) || !inRange(v, min, max)) {
      return `${name} value ${seg} out of bounds`;
    }
  }

  return null;
}

function toHumanReadable(minute: string, hour: string, dom: string, month: string, dow: string): string | undefined {
  const intMin = Number(minute);
  const intHour = Number(hour);

  const fmtTime = (h: number, m: number) => {
    const d = new Date(0, 0, 0, h, m);
    return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  };

  if (minute.startsWith("*/") && hour === "*" && dom === "*" && month === "*" && dow === "*") {
    const step = Number(minute.slice(2));
    if (Number.isInteger(step)) return `Every ${step} minutes`;
  }

  if (
    Number.isInteger(intMin) &&
    Number.isInteger(intHour) &&
    dom === "*" &&
    month === "*" &&
    (dow === "*" || dow === "0-6" || dow === "0-7")
  ) {
    return `Every day at ${fmtTime(intHour, intMin)}`;
  }

  if (
    Number.isInteger(intMin) &&
    Number.isInteger(intHour) &&
    dom === "*" &&
    month === "*" &&
    (dow === "1-5" || dow === "1,2,3,4,5")
  ) {
    return `Every weekday at ${fmtTime(intHour, intMin)}`;
  }

  if (
    Number.isInteger(intMin) &&
    Number.isInteger(intHour) &&
    dom === "*" &&
    month === "*" &&
    dow.match(/^\d$/)
  ) {
    const dayNum = Number(dow);
    const dayName =
      ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][
        dayNum === 7 ? 0 : dayNum
      ];
    return `Every ${dayName} at ${fmtTime(intHour, intMin)}`;
  }

  if (
    Number.isInteger(intMin) &&
    Number.isInteger(intHour) &&
    dom !== "*" &&
    month === "*" &&
    dow === "*"
  ) {
    return `On day ${dom} of every month at ${fmtTime(intHour, intMin)}`;
  }

  return undefined;
}

export function parseCron(expr: string): CronParseResult {
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) {
    return { valid: false, reason: "Cron expression must have exactly 5 parts" };
  }
  const [minPart, hourPart, domPart, monthPart, dowPart] = parts;

  const errors: (string | null)[] = [];
  errors.push(validatePart(minPart, 0, 59, "minute"));
  errors.push(validatePart(hourPart, 0, 23, "hour"));
  errors.push(validatePart(domPart, 1, 31, "day-of-month"));
  errors.push(validatePart(monthPart, 1, 12, "month"));
  errors.push(validatePart(dowPart, 0, 7, "day-of-week"));

  const firstError = errors.find((e) => e !== null);
  if (firstError) return { valid: false, reason: firstError ?? undefined };

  const human = toHumanReadable(minPart, hourPart, domPart, monthPart, dowPart);
  return { valid: true, humanReadable: human };
}

