import { describe, it, expect } from "vitest";
import { frame, parseUpstreamLine, sseHeaders } from "../api/_lib/sse";

describe("parseUpstreamLine", () => {
  it("extracts a token", () =>
    expect(parseUpstreamLine('data: {"choices":[{"delta":{"content":"Hi"}}]}')).toEqual({ done: false, token: "Hi" }));
  it("detects [DONE]", () => expect(parseUpstreamLine("data: [DONE]")).toEqual({ done: true, token: null }));
  it("ignores comments, blanks and malformed JSON", () => {
    expect(parseUpstreamLine(": keep-alive").token).toBeNull();
    expect(parseUpstreamLine("").token).toBeNull();
    expect(parseUpstreamLine("data: {oops").token).toBeNull();
  });
  it("ignores empty deltas", () =>
    expect(parseUpstreamLine('data: {"choices":[{"delta":{}}]}').token).toBeNull());
});

describe("frame / headers", () => {
  it("encodes SSE frames", () => {
    const text = new TextDecoder().decode(frame("done", {}));
    expect(text).toBe("event: done\ndata: {}\n\n");
  });
  it("exposes only whitelisted headers", () => {
    expect(Object.keys(sseHeaders()).sort()).toEqual(["cache-control", "content-type", "x-accel-buffering", "x-powered-by"]);
  });
});
