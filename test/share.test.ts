import { afterEach, describe, expect, it, vi } from "vitest";
import { shareResult } from "../src/share";

const rejects = (name: string) => vi.fn().mockRejectedValue(Object.assign(new Error(), { name }));
const works = () => vi.fn().mockResolvedValue(undefined);
const browser = (navigator: object, oldCopy = false) => {
  vi.stubGlobal("navigator", navigator);
  const field = { style: {}, select() {}, setSelectionRange() {}, remove() {} };
  vi.stubGlobal("document", { createElement: () => field, body: { append() {} }, execCommand: () => oldCopy });
};
afterEach(() => vi.unstubAllGlobals());

describe("sharing a result", () => {
  it("opens the share menu, and respects closing it", async () => {
    const writeText = works();
    browser({ share: works(), clipboard: { writeText } });
    expect(await shareResult("hi", true)).toBe("shared");
    browser({ share: rejects("AbortError"), clipboard: { writeText } });
    expect(await shareResult("hi", true)).toBe("cancelled");
    expect(writeText).not.toHaveBeenCalled();
  });

  it("copies when the menu fails or isn't wanted", async () => {
    browser({ share: rejects("NotAllowedError"), clipboard: { writeText: works() } });
    expect(await shareResult("hi", true)).toBe("copied");
    const share = works();
    browser({ share, clipboard: { writeText: works() } });
    expect(await shareResult("hi", false)).toBe("copied");
    expect(share).not.toHaveBeenCalled();
  });

  it("still copies on pages without either, and says so when nothing works", async () => {
    browser({}, true);
    expect(await shareResult("hi", true)).toBe("copied");
    browser({}, false);
    expect(await shareResult("hi", true)).toBe("blocked");
  });
});
