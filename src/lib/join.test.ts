import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { EXAMPLE_CODE, normalizeRoomCode, ROOM_CODE_ALPHABET } from "./join";

describe("normalizeRoomCode", () => {
  it("ignores case and spaces", () => {
    expect(normalizeRoomCode(" g3 4r ")).toBe("G34R");
  });

  it.each([
    "awardbro.com/vote/g34r",
    "https://awardbro.com/vote/G34R/",
    "https://awardbro.com/vote/G34R?x=1#top",
  ])("reads the code from the link %s", link => {
    expect(normalizeRoomCode(link)).toBe("G34R");
  });
});

describe("EXAMPLE_CODE", () => {
  it("can never be a real show's code", () => {
    // The latest migration that defines generate_room_code() draws from this alphabet
    const dir = "prisma/migrations";
    const latest = readdirSync(dir, { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .map(entry => entry.name)
      .sort()
      .map(name => readFileSync(`${dir}/${name}/migration.sql`, "utf8"))
      .filter(sql => sql.includes("generate_room_code"))
      .at(-1);
    expect(latest).toContain(`'${ROOM_CODE_ALPHABET}'`);
    expect(
      [...EXAMPLE_CODE].some(char => !ROOM_CODE_ALPHABET.includes(char)),
    ).toBe(true);
  });
});
