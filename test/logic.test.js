import { describe, it, expect } from "vitest";
import { parseCommand, buildIds, chunk, isTooOld } from "../src/logic.js";

describe("parseCommand", () => {
  it("recognizes commands", () => {
    expect(parseCommand("/del")).toBe("del");
    expect(parseCommand("/deleteallfromhere")).toBe("del");
    expect(parseCommand("/except@mybot")).toBe("except");
    expect(parseCommand("/CONFIRM")).toBe("confirm");
  });
  it("ignores regular text and commands with arguments", () => {
    expect(parseCommand("hello")).toBeNull();
    expect(parseCommand("/del 100")).toBeNull();
    expect(parseCommand(undefined)).toBeNull();
  });
});

describe("buildIds", () => {
  it("returns the full range", () => expect(buildIds(1, 5)).toEqual([1, 2, 3, 4, 5]));
  it("removes excluded ids", () => expect(buildIds(1, 5, [2, 4])).toEqual([1, 3, 5]));
  it("ignores exclusions outside the range", () => expect(buildIds(1, 3, [99])).toEqual([1, 2, 3]));
});

describe("chunk", () => {
  it("splits into batches of 100", () => {
    const parts = chunk(Array.from({ length: 250 }, (_, i) => i));
    expect(parts.map((p) => p.length)).toEqual([100, 100, 50]);
  });
});

describe("isTooOld", () => {
  const day = 86400;
  it("allows messages within one week", () => expect(isTooOld(1000, 1000 + 6 * day)).toBe(false));
  it("rejects messages older than one week", () => expect(isTooOld(1000, 1000 + 8 * day)).toBe(true));
});
