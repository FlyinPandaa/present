import { describe, expect, it } from "vitest";

import {
  areNamesNear,
  findExactNameMatch,
  normalizeName,
  parsePreferredName,
} from "./names";

describe("student names", () => {
  it("uses a nickname from parentheses in messages", () => {
    expect(parsePreferredName("Alejandro (Alex) Rodriguez")).toBe("Alex");
  });

  it("uses the first name when no nickname is present", () => {
    expect(parsePreferredName("  Priya   Nair ")).toBe("Priya");
  });

  it("normalizes case, spacing, and nickname text", () => {
    expect(normalizeName(" Alejandro (Alex)   Rodriguez ")).toBe(
      "alejandro rodriguez",
    );
  });

  it("finds exact matches after normalization", () => {
    const student = {
      displayName: "Alejandro (Alex) Rodriguez",
      normalizedName: "alejandro rodriguez",
    };
    expect(findExactNameMatch([student], "ALEJANDRO RODRIGUEZ")).toBe(student);
  });

  it("finds small likely typos without treating exact names as near matches", () => {
    expect(areNamesNear("Jon Smith", "John Smith")).toBe(true);
    expect(areNamesNear("Priya Nair", "Priya Nair")).toBe(false);
    expect(areNamesNear("Jordan Lee", "Morgan Chen")).toBe(false);
  });
});
