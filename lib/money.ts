/** PostgreSQL integer monetary fields store hundredths of a major unit. */
export const MAX_MONEY = 21474836.47;

export function toMinorUnits(value: number): number;
export function toMinorUnits(value: number | null | undefined): number | null;
export function toMinorUnits(value: number | null | undefined): number | null {
  if (value == null) return null;
  if (!Number.isFinite(value) || value < 0 || value > MAX_MONEY) {
    throw new RangeError("Amount must be between 0 and 21,474,836.47");
  }
  return Math.round((value + Number.EPSILON * Math.max(1, value)) * 100);
}

export function fromMinorUnits(value: number): number;
export function fromMinorUnits(value: number | null | undefined): number | null;
export function fromMinorUnits(value: number | null | undefined): number | null {
  if (value == null) return null;
  if (!Number.isSafeInteger(value)) throw new RangeError("Invalid stored monetary amount");
  return value / 100;
}
