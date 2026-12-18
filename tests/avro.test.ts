import { describe, it, expect } from "vitest";
import { avroConvert } from "../src/lib/avro";

describe("avroConvert", () => {
  const cases: Array<[string, string]> = [
    ["ami", "আমি"],
    ["amar", "আমার"],
    ["tumi", "তুমি"],
    ["bangla", "বাংলা"],
    ["khobor", "খবর"],
    ["bondhu", "বন্ধু"],
    ["biggan", "বিজ্ঞান"],
    ["bonggo", "বঙ্গ"],
    ["bhalO", "ভালো"],
    ["kormo", "কর্ম"],
    ["prothom", "প্রথম"],
    ["123", "১২৩"],
    ["k,,", "ক্"],
  ];
  for (const [latin, bangla] of cases) {
    it(`${latin} -> ${bangla}`, () => expect(avroConvert(latin)).toBe(bangla));
  }
  it("passes unknown characters through", () => expect(avroConvert("ami!")).toBe("আমি!"));
});
