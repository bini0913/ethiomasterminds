import { describe, expect, test } from "bun:test";
import { blockWarnings, checkPracticeAnswer, isPracticeReady } from "../src/lib/learnPractice";
import { isLearnSoundOn, setLearnSoundOn } from "../src/lib/learnSound";

describe("local practice never treats empty answers as correct", () => {
  test("requires every matching row before checking", () => {
    const block = { type: "matching", pairs: [{ left: "One", right: "1" }, { left: "Two", right: "2" }] };
    expect(isPracticeReady(block, "", { 0: "1" })).toBe(false);
    expect(checkPracticeAnswer(block, "", { 0: "1", 1: "2" })).toBe(true);
    expect(checkPracticeAnswer(block, "", { 0: "2", 1: "1" })).toBe(false);
  });
  test("empty matching exercises cannot pass", () => {
    expect(checkPracticeAnswer({ type: "matching", pairs: [] }, "", {})).toBe(false);
  });
  test("normalizes short answers without accepting missing keys", () => {
    expect(checkPracticeAnswer({ type: "short_answer", answers: ["Addis Ababa"] }, "  ADDIS   ABABA ", {})).toBe(true);
    expect(checkPracticeAnswer({ type: "short_answer" }, "undefined", {})).toBe(false);
  });
  test("false is a valid true/false answer", () => {
    expect(checkPracticeAnswer({ type: "true_false", answer: false }, "false", {})).toBe(true);
    expect(checkPracticeAnswer({ type: "true_false", answer: false }, "true", {})).toBe(false);
  });
  test("reports incomplete author content", () => {
    expect(blockWarnings({ type: "question", prompt: "Question", options: [{ id: "A", text: "" }, { id: "B", text: "Answer" }], answerKey: "C", explanation: "" })).toHaveLength(3);
    expect(blockWarnings({ type: "example", problem: "2 + 2", solution: "4" })).toEqual([]);
  });
});

test("sound defaults to muted and remains optional when storage is blocked", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { configurable: true, value: { get localStorage() { throw new Error("Blocked"); } } });
  try {
    expect(isLearnSoundOn()).toBe(false);
    setLearnSoundOn(true);
    expect(isLearnSoundOn()).toBe(true);
    setLearnSoundOn(false);
    expect(isLearnSoundOn()).toBe(false);
  } finally {
    if (original) Object.defineProperty(globalThis, "window", original);
    else Reflect.deleteProperty(globalThis, "window");
  }
});