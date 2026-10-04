const PARENTHETICAL = /\s*\([^)]*\)\s*/g;

export function parsePreferredName(displayName: string): string {
  const nickname = displayName.match(/\(([^)]+)\)/)?.[1]?.trim();
  if (nickname) {
    return nickname.split(/\s+/)[0];
  }

  return displayName.trim().split(/\s+/)[0] ?? "";
}

export function normalizeName(displayName: string): string {
  return displayName
    .replace(PARENTHETICAL, " ")
    .trim()
    .toLocaleLowerCase("en-US")
    .replace(/\s+/g, " ");
}

export function areNamesNear(left: string, right: string): boolean {
  const normalizedLeft = normalizeName(left);
  const normalizedRight = normalizeName(right);

  if (!normalizedLeft || !normalizedRight || normalizedLeft === normalizedRight) {
    return false;
  }

  const longest = Math.max(normalizedLeft.length, normalizedRight.length);
  if (Math.abs(normalizedLeft.length - normalizedRight.length) > 2) {
    return false;
  }

  const threshold = longest < 6 ? 1 : Math.min(2, Math.ceil(longest * 0.16));
  return levenshteinDistance(normalizedLeft, normalizedRight) <= threshold;
}

export function findExactNameMatch<T extends { normalizedName: string }>(
  students: readonly T[],
  displayName: string,
): T | undefined {
  const normalized = normalizeName(displayName);
  return students.find((student) => student.normalizedName === normalized);
}

export function findNearNameMatch<T extends { displayName: string }>(
  students: readonly T[],
  displayName: string,
): T | undefined {
  return students.find((student) => areNamesNear(student.displayName, displayName));
}

function levenshteinDistance(left: string, right: string): number {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);

  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    const current = [leftIndex];
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const substitutionCost = left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1;
      current[rightIndex] = Math.min(
        current[rightIndex - 1] + 1,
        previous[rightIndex] + 1,
        previous[rightIndex - 1] + substitutionCost,
      );
    }
    previous.splice(0, previous.length, ...current);
  }

  return previous[right.length];
}
