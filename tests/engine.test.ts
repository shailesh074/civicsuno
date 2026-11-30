import { describe, expect, it } from "vitest";
import { runDemoEngine } from "@/lib/complaint-engine";
import { emptyDraft } from "@/lib/constants";
import type { AssistantRequest, AssistantResponse, Language } from "@/types/complaint";

/** Drives the engine like the client does: full history, draft and asked-fields carried forward. */
function converse(language: Language, utterances: string[]) {
  let draft = emptyDraft(language);
  let askedFields: AssistantRequest["askedFields"] = [];
  let lastAsked: AssistantRequest["lastAsked"] = null;
  const turns: AssistantRequest["turns"] = [{ role: "assistant", text: "greeting" }];
  const replies: AssistantResponse[] = [];
  for (const u of utterances) {
    turns.push({ role: "user", text: u });
    const r = runDemoEngine({ language, turns: [...turns], draft, askedFields, lastAsked }, "demo", null);
    replies.push(r);
    draft = r.draft;
    askedFields = r.askedFields;
    lastAsked = r.nextField;
    turns.push({ role: "assistant", text: r.reply });
  }
  return { replies, draft, turns };
}

describe("three-turn complaint (each turn contributes to the same complaint)", () => {
  it("Kannada pothole", () => {
    const { replies, draft, turns } = converse("kn-IN", [
      "ನಮ್ಮ ಏರಿಯಾದಲ್ಲಿ ರಸ್ತೆ ಮೇಲೆ ದೊಡ್ಡ ಗುಂಡಿ ಇದೆ",
      "ಬಿಟಿಎಂ ಎರಡನೇ ಹಂತ, ಬಸ್ ನಿಲ್ದಾಣದ ಹತ್ತಿರ",
      "ವಾಹನಗಳಿಗೆ ತೊಂದರೆ ಆಗುತ್ತಿದೆ",
    ]);
    expect(replies[0].nextField).toBe("locality");
    expect(replies.at(-1)!.ready).toBe(true);
    expect(draft).toMatchObject({ category: "road_damage", locality: "BTM Layout 2nd Stage", urgency: "normal" });
    expect(draft.landmark).toContain("ಬಸ್");
    expect(turns.filter((t) => t.role === "user")).toHaveLength(3);
  });

  it("Hindi garbage", () => {
    const { replies, draft } = converse("hi-IN", ["हमारी गली में बहुत कूड़ा जमा हो गया है", "जयनगर में, सरकारी स्कूल के पास", "हाँ, बहुत बदबू आ रही है"]);
    expect(replies.at(-1)!.ready).toBe(true);
    expect(draft).toMatchObject({ category: "garbage", locality: "Jayanagar", urgency: "high" });
  });

  it("English streetlight", () => {
    const { replies, draft } = converse("en-IN", ["Streetlight not working.", "Indiranagar, opposite the CMH hospital gate", "Yes, it is dangerous at night"]);
    expect(replies[0].intent).toBe("civic_complaint");
    expect(replies[0].nextField).toBe("locality");
    expect(replies.at(-1)!.ready).toBe(true);
    expect(draft).toMatchObject({ category: "streetlight", locality: "Indiranagar", urgency: "high" });
  });
});

describe("intent guard: unrelated speech never creates or changes a complaint", () => {
  for (const [lang, text] of [
    ["en-IN", "Tell me a joke."],
    ["en-IN", "What's the weather tomorrow?"],
    ["hi-IN", "कोई चुटकुला सुनाओ"],
    ["kn-IN", "ನಾಳೆ ಹವಾಮಾನ ಹೇಗಿದೆ"],
  ] as [Language, string][]) {
    it(`rejects "${text}"`, () => {
      const { replies, draft } = converse(lang, [text]);
      expect(replies[0].intent).toBe("off_topic");
      expect(replies[0].ready).toBe(false);
      expect(draft).toEqual(emptyDraft(lang));
    });
  }

  it("off-topic answer to the location question does not become the locality", () => {
    const { replies, draft } = converse("en-IN", ["There is a pothole on the road.", "tell me a joke"]);
    expect(replies[1].intent).toBe("off_topic");
    expect(draft.locality).toBeNull();
    expect(replies[1].reply).toMatch(/civic problems/);
    expect(replies[1].nextField).toBe("locality");
  });

  it("filler / garbled speech asks to repeat and changes nothing", () => {
    const { replies, draft } = converse("en-IN", ["There is a pothole on the road.", "hmm"]);
    expect(replies[1].intent).toBe("unclear");
    expect(draft.locality).toBeNull();
  });
});

describe("clarification", () => {
  it("pothole without location asks for the locality", () => {
    const { replies } = converse("en-IN", ["There is a pothole on the road."]);
    expect(replies[0]).toMatchObject({ intent: "civic_complaint", ready: false, nextField: "locality" });
  });

  it("pothole with location extracts it and only asks what's still needed", () => {
    const { replies, draft } = converse("en-IN", ["There is a pothole near the BTM second-stage bus stop."]);
    expect(draft.locality).toBe("BTM Layout 2nd Stage");
    expect(draft.landmark).toMatch(/near the BTM/i);
    expect(replies[0].nextField).toBe("urgency");
  });
});
