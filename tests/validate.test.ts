import { describe, it, expect } from "vitest";
import { validateBody } from "../api/_lib/validate";

const base = {
  orgId: "11111111-1111-4111-8111-111111111111",
  missionId: "22222222-2222-4222-8222-222222222222",
  move: 1, mode: "text", lang: "en",
  messages: [{ role: "user", content: "Plan a launch" }],
};

describe("validateBody", () => {
  it("accepts a valid body", () => expect(validateBody(base)).not.toBeNull());
  it("rejects bad uuid", () => expect(validateBody({ ...base, orgId: "nope" })).toBeNull());
  it("rejects bad move", () => expect(validateBody({ ...base, move: 5 })).toBeNull());
  it("rejects bad mode", () => expect(validateBody({ ...base, mode: "audio" })).toBeNull());
  it("rejects empty content", () => expect(validateBody({ ...base, messages: [{ role: "user", content: "" }] })).toBeNull());
  it("rejects oversize content", () =>
    expect(validateBody({ ...base, messages: [{ role: "user", content: "x".repeat(40001) }] })).toBeNull());
  it("rejects non-image data URLs", () =>
    expect(validateBody({ ...base, messages: [{ role: "user", content: [{ type: "image_url", image_url: { url: "https://x.test/a.png" } }] }] })).toBeNull());
  it("rejects more than 4 images", () => {
    const img = { type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } };
    const parts = [{ type: "text", text: "hi" }, img, img, img, img, img];
    expect(validateBody({ ...base, messages: [{ role: "user", content: parts }] })).toBeNull();
  });
  it("accepts text + image parts", () => {
    const parts = [{ type: "text", text: "hi" }, { type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } }];
    expect(validateBody({ ...base, mode: "vision", messages: [{ role: "user", content: parts }] })).not.toBeNull();
  });
  it("rejects multiple messages", () =>
    expect(validateBody({ ...base, messages: [base.messages[0], base.messages[0]] })).toBeNull());
});
