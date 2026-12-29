import { describe, expect, it } from "vitest";
import { isNewBuild } from "../src/update";

const page = (build: string) => `<script type="module" src="./assets/index-${build}.js"></script>`;

describe("noticing a new version", () => {
  it("compares the build each page runs", () => {
    expect(isNewBuild(page("a1_-B"), page("c2"))).toBe(true);
    expect(isNewBuild(page("a1"), page("a1"))).toBe(false);
  });

  it("stays put when a page isn't a build, like development or a Wi-Fi login screen", () => {
    expect(isNewBuild(page("a1"), "<h1>Log in to Wi-Fi</h1>")).toBe(false);
    expect(isNewBuild('<script src="/src/main.tsx">', page("a1"))).toBe(false);
  });
});
