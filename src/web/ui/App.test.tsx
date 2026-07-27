import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";

vi.mock("../api/dailyPuzzleClient", async () => {
  const fixture = await import("../../shared/fixtures/dailyPuzzleFixture");

  return {
    fetchTodayDailyPuzzle: async () => ({
      puzzle: fixture.fixtureDailyPuzzle,
      countries: fixture.fixtureCountries,
      adjacency: fixture.fixtureAdjacency
    })
  };
});

describe("App", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("shows the current Daily Puzzle and records a route guess", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText("0 / 7")).toBeInTheDocument();
    expect(screen.getAllByText("France")).not.toHaveLength(0);
    expect(screen.getAllByText("Turkey")).not.toHaveLength(0);
    expect(screen.getByText("0 / 7")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Country Select"), "Germany");
    await user.click(screen.getByRole("button", { name: "Guess" }));

    expect(screen.getByText("1 / 7")).toBeInTheDocument();
    expect(screen.getByRole("listitem")).toHaveTextContent("Germany");
    expect(screen.getByRole("status")).toHaveTextContent("Germany added to the map.");
  });
});
