import { describe, expect, it } from "vitest";
import { extractWithLLM } from "./llmExtract.js";

const GOOD = {
  title: "Garlic Rice",
  instructions: "Cook rice. Add garlic.",
  ingredients: [{ name: "garlic", amount: "2 cloves" }],
};

function reply(content, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () =>
      status === 200
        ? { choices: [{ message: { content: typeof content === "string" ? content : JSON.stringify(content) } }] }
        : { error: { message: `HTTP ${status}` } },
  };
}

function scripted(...responses) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push(JSON.parse(init.body));
    const next = responses[Math.min(calls.length - 1, responses.length - 1)];
    if (next === "hang") {
      return new Promise((_, reject) => {
        init.signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
      });
    }
    return next;
  };
  return { fetchImpl, calls };
}

const base = { kind: "text", text: "Garlic Rice\nIngredients\n2 cloves garlic", apiKey: "k", model: "m", timeoutMs: 1000, sleep: async () => {} };

describe("extractWithLLM", () => {
  it("returns the draft after one successful attempt", async () => {
    const { fetchImpl } = scripted(reply(GOOD));
    const res = await extractWithLLM({ ...base, fetchImpl });
    expect(res.draft).toEqual(GOOD);
    expect(res.attempts.map((a) => a.outcome)).toEqual(["ok"]);
    expect(res.attempts[0].stage).toBe("llm-text");
  });

  it("retries once after a 500", async () => {
    const { fetchImpl } = scripted(reply(null, 500), reply(GOOD));
    const res = await extractWithLLM({ ...base, fetchImpl });
    expect(res.attempts.map((a) => a.outcome)).toEqual(["http_error", "ok"]);
    expect(res.attempts[0].status).toBe(500);
    expect(res.draft).toEqual(GOOD);
  });

  it("retries after a 429", async () => {
    const { calls, fetchImpl } = scripted(reply(null, 429), reply(GOOD));
    await extractWithLLM({ ...base, fetchImpl });
    expect(calls).toHaveLength(2);
  });

  it("does not retry other 4xx errors", async () => {
    const { calls, fetchImpl } = scripted(reply(null, 400), reply(GOOD));
    const res = await extractWithLLM({ ...base, fetchImpl });
    expect(calls).toHaveLength(1);
    expect(res.draft).toBeNull();
    expect(res.attempts.map((a) => a.outcome)).toEqual(["http_error"]);
  });

  it("times out a hanging request without retrying (drill finding: two timeouts doubled the wait)", async () => {
    const { calls, fetchImpl } = scripted("hang", reply(GOOD));
    const res = await extractWithLLM({ ...base, fetchImpl, timeoutMs: 10 });
    expect(calls).toHaveLength(1);
    expect(res.attempts.map((a) => a.outcome)).toEqual(["timeout"]);
    expect(res.draft).toBeNull();
  });

  it("defaults to a 15 s timeout", async () => {
    let seen = null;
    const realSetTimeout = globalThis.setTimeout;
    globalThis.setTimeout = (fn, ms, ...rest) => {
      if (seen == null) seen = ms;
      return realSetTimeout(fn, 0, ...rest);
    };
    try {
      const { fetchImpl } = scripted("hang");
      const { timeoutMs, ...rest } = base;
      await extractWithLLM({ ...rest, fetchImpl });
    } finally {
      globalThis.setTimeout = realSetTimeout;
    }
    expect(seen).toBe(15000);
  });

  it("treats valid JSON with the wrong shape as bad_json", async () => {
    const { fetchImpl } = scripted(reply({ title: "x", ingredients: "garlic" }), reply("not json at all"));
    const res = await extractWithLLM({ ...base, fetchImpl });
    expect(res.attempts.map((a) => a.outcome)).toEqual(["bad_json", "bad_json"]);
    expect(res.draft).toBeNull();
  });

  it("reports an empty draft as empty without retrying (review I2)", async () => {
    const { calls, fetchImpl } = scripted(reply({ title: "", instructions: "", ingredients: [] }), reply(GOOD));
    const res = await extractWithLLM({ ...base, fetchImpl });
    expect(calls).toHaveLength(1);
    expect(res.draft).toBeNull();
    expect(res.attempts.map((a) => a.outcome)).toEqual(["empty"]);
  });

  it("counts a title-only draft as empty", async () => {
    const { fetchImpl } = scripted(reply({ title: "Something", instructions: " ", ingredients: [] }));
    const res = await extractWithLLM({ ...base, fetchImpl });
    expect(res.attempts.map((a) => a.outcome)).toEqual(["empty"]);
  });

  it("classifies a timeout while reading the body as timeout, not bad_json (review m3)", async () => {
    const fetchImpl = async (_url, init) => ({
      ok: true,
      status: 200,
      json: () =>
        new Promise((_, reject) => {
          init.signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
        }),
    });
    const res = await extractWithLLM({ ...base, fetchImpl, timeoutMs: 10 });
    expect(res.attempts.map((a) => a.outcome)).toEqual(["timeout"]);
  });

  it("never throws when fetch itself rejects", async () => {
    const fetchImpl = async () => {
      throw new Error("ECONNRESET");
    };
    const res = await extractWithLLM({ ...base, fetchImpl });
    expect(res.draft).toBeNull();
    expect(res.attempts.map((a) => a.outcome)).toEqual(["http_error", "http_error"]);
  });

  it("injects faults without calling the network", async () => {
    const { calls, fetchImpl } = scripted(reply(GOOD));
    const bad = await extractWithLLM({ ...base, fetchImpl, fault: "bad_json" });
    expect(bad.attempts.map((a) => a.outcome)).toEqual(["bad_json", "bad_json"]);
    const http = await extractWithLLM({ ...base, fetchImpl, fault: "http_500" });
    expect(http.attempts.map((a) => a.outcome)).toEqual(["http_error", "http_error"]);
    const slow = await extractWithLLM({ ...base, fetchImpl, fault: "timeout", timeoutMs: 5 });
    expect(slow.attempts.map((a) => a.outcome)).toEqual(["timeout"]);
    expect(calls).toHaveLength(0);
  });

  it("sends a strict JSON-schema request at temperature 0", async () => {
    const { calls, fetchImpl } = scripted(reply(GOOD));
    await extractWithLLM({ ...base, fetchImpl });
    expect(calls[0].temperature).toBe(0);
    expect(calls[0].model).toBe("m");
    expect(calls[0].response_format.type).toBe("json_schema");
    expect(calls[0].response_format.json_schema.strict).toBe(true);
    expect(JSON.stringify(calls[0].messages)).toContain("2 cloves garlic");
  });

  it("sends images as an image_url content part", async () => {
    const { calls, fetchImpl } = scripted(reply(GOOD));
    const res = await extractWithLLM({ ...base, kind: "image", text: undefined, imageDataUrl: "data:image/png;base64,AAAA", fetchImpl });
    const user = calls[0].messages.find((m) => m.role === "user");
    expect(user.content.some((p) => p.type === "image_url" && p.image_url.url === "data:image/png;base64,AAAA")).toBe(true);
    expect(res.attempts[0].stage).toBe("llm-vision");
  });
});
