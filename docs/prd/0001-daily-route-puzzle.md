# Daily Route Puzzle PRD

## Problem Statement

Players want a daily geography puzzle that feels spatial, learnable, and shareable without becoming a generic trivia quiz. Existing route games provide the pleasure of connecting countries, but Geoapp should deepen that loop with country knowledge, map discovery, meaningful hints, and a defensible country/border policy.

## Solution

Build a v1 Expo Mobile App where every player receives the same UTC-day Route Puzzle from an App Server, with iOS as the initial launch target and future web expansion kept possible through shared contracts and game logic. The player connects a start country to a destination country by guessing countries that form a land-connected network. Guesses reveal country shapes and names on a mostly hidden map, receive immediate route feedback, and may unlock user-initiated flag and capital Checkpoint Challenges.

The official Daily Attempt is one attempt per UTC day. It succeeds when the destination becomes connected to the start country through active route guesses within the Guess Limit, and fails when the Guess Limit is exhausted. Completed puzzles receive a 0-100 Puzzle Score plus a breakdown; failed attempts receive a failure summary without a percentage score.

## User Stories

1. As a daily player, I want one shared Daily Puzzle per UTC day, so that I can compare the same challenge with other players.
2. As a player, I want to see a start country and destination country, so that I understand the connection I need to build.
3. As a player, I want to guess countries from a Country Select, so that spelling mistakes do not become the main challenge.
4. As a player, I want each guess to resolve to a known UN Member State in the curated game list, so that the game has consistent country identity.
5. As a player, I want the map to start mostly hidden, so that route knowledge matters.
6. As a player, I want guessed countries to reveal their borders and names, so that my discovered network becomes readable.
7. As a player, I want real Country Shapes, so that the puzzle teaches actual geography.
8. As a mobile player, I want Tiny Country Affordances, so that microstates remain usable when their shapes are too small to tap.
9. As a player, I want repeated guesses to be ignored without consuming a guess, so that accidental duplicates are not punished.
10. As a player, I want inactive guesses to still appear on the map, so that I can see how far off my guess was.
11. As a player, I want inactive guesses to consume guess budget, so that probing the map is not free.
12. As a player, I want inactive guesses to become active through Retroactive Activation, so that exploratory guesses can become useful later.
13. As a player, I want active guesses to unlock checkpoint stars, so that connected country knowledge is rewarded.
14. As a player, I want the destination to connect automatically when bordered by the active guessed-country network, so that I do not spend a guess on a Given Country.
15. As a player, I want the puzzle to end immediately when the destination connects, so that the solve moment is crisp.
16. As a player, I want unattempted checkpoints after completion to become Review Checkpoints, so that post-solve practice does not affect the official score.
17. As a player, I want a Guess Limit based on the Shortest Route, so that each Daily Puzzle has real stakes.
18. As a player, I want Daily Pairs curated to require 4 to 9 intermediate route guesses, so that puzzles are substantial but not exhausting.
19. As a player, I want Daily Pairs to come from one Connected Component, so that every route is possible using land borders only.
20. As a player, I want immediate Route Feedback after each budget-consuming guess, so that I can learn from the map while playing.
21. As a player, I want route feedback to distinguish optimal, viable, and stranded guesses, so that I understand whether my guessed network is strong, still workable, or doomed.
22. As a colorblind player, I want semantic feedback labels in addition to colors, so that feedback does not rely only on color.
23. As a first-time player, I want a First-Run Legend, so that I understand feedback colors, guess limits, hints, and checkpoint stars.
24. As a returning player, I want the legend to stay available but unobtrusive, so that I can focus on the daily puzzle.
25. As a player, I want a submission-ordered Guess List, so that I can review every guess that consumed budget.
26. As a player, I want the Guess List to mark inactive guesses, so that I can distinguish disconnected countries from the active network.
27. As a player, I want active Guess List rows to show compact star and checkpoint controls, so that Checkpoint Challenges are discoverable but not forced.
28. As a player, I want selecting a Guess List row to focus the corresponding map country, so that the list and map stay connected.
29. As a player, I want Flag Checkpoints to show four flag options, so that I can identify the flag for an active country.
30. As a player, I want Capital Checkpoints to use a text input that filters world capitals, so that capital guessing is assisted without becoming multiple choice.
31. As a player, I want each Checkpoint Challenge to have one scored attempt, so that checkpoint stars feel meaningful.
32. As a player, I want wrong checkpoint attempts to reveal the answer, so that the game teaches after it tests.
33. As a player, I want Checkpoint Challenges to appear as contextual panels or bottom sheets, so that route context remains visible.
34. As a player, I want each active route guess to have a three-star Route Guess Rating, so that country-level progress is easy to scan.
35. As a player, I want route feedback color not to affect Route Guess Rating, so that strategy feedback and country stars remain separate.
36. As a player, I want three single-use Route Hints, so that I have limited help when stuck.
37. As a player, I want to use hints in any order, so that I can choose the help I need.
38. As a player, I want to stack unused hints before the same guess, so that I can recover when I am truly stuck.
39. As a player, I want an Outline Hint, so that I can see nearby country outlines.
40. As a player, I want a Letter Shape Hint, so that I can identify one useful next country from shape and first letter.
41. As a player, I want a Shortest Path Hint, so that I can reveal one country from a shortest path between my active network and the destination.
42. As a player, I want stronger hints to carry larger Hint Penalties, so that choosing help is a meaningful trade-off.
43. As a player, I want hints not to affect my Daily Streak, so that learning aids do not feel forbidden.
44. As a player, I want a completed valid route within the Guess Limit to extend my Daily Streak, so that the streak rewards completion rather than perfection.
45. As a player, I want failed daily attempts to break the streak, so that the streak remains meaningful.
46. As a player, I want failed attempts to reveal the Shortest Route and become review only, so that I can learn after failing.
47. As a player, I want checkpoint stars earned before failure to appear in the failure summary, so that my knowledge progress is still visible.
48. As a player, I want completed puzzles to receive a percentage Puzzle Score out of 100, so that the result has a simple headline.
49. As a player, I want the Puzzle Score breakdown to show route efficiency, path quality, checkpoint accuracy, and hint penalties, so that I understand why I got the score.
50. As a player, I want a Perfect Score to require optimal path quality, efficient guessing, all checkpoint stars, and no hints, so that 100 feels earned.
51. As a player, I want the result to show Shortest Route Delta, so that I know how close my discovered path was to optimal.
52. As a player, I want spoiler-free Share Results, so that I can share without revealing country names.
53. As a player, I want the share pattern to represent every budget-consuming guess in submission order, so that it honestly reflects the attempt.
54. As a player, I want checkpoint results summarized as text rather than encoded into the route feedback pattern, so that sharing stays readable.
55. As a player, I want a Puzzle Archive, so that I can replay older Daily Puzzles after their UTC day ends.
56. As a player, I want archive stats to be separate from Daily Streak, so that practice does not change my official record.
57. As a player, I want archive puzzles to track best and latest results, so that I can improve over time.
58. As a player, I want v1 progress stored locally without an account, so that I can play immediately.
59. As a player, I want an About Section, so that I understand the country list policy, border data policy, and land-border-only rules.
60. As a player, I want the About Section to disclose excluded territories and disputed or partially recognized states, so that the game feels transparent.
61. As a player, I want countries without land-border route possibilities excluded from Daily Pairs, so that daily route puzzles remain solvable.
62. As a future player, I want an Island Add-On later, so that route-ineligible countries can still receive focused play without affecting the core daily route.

## Implementation Decisions

- V1 centers on the Route Puzzle, not capital-only, flag-only, or mixed daily trivia modes.
- V1 is an Expo React Native mobile app, built iOS-first, with future web expansion treated as a follow-up client rather than the initial platform.
- Daily Puzzle data is served through an App Server contract that the Expo Mobile App and any Future Web Client can both consume.
- The Daily Puzzle API returns one complete Daily Play Packet so the player can finish the puzzle offline after the initial load succeeds.
- The Daily Play Packet references country IDs and required data versions rather than shipping the full geography corpus every day.
- The Shared Game Engine is framework-independent TypeScript and should stay free of React Native, React, browser APIs, and server APIs.
- The Expo Mobile App computes route validation, route feedback, shortest paths, hints, checkpoint availability, and scoring locally through the Shared Game Engine.
- Bundled Game Data includes canonical countries, capitals, flag asset keys, baseline country geometry references, and the curated Adjacency List.
- Baseline Country Shapes and flag assets are bundled in the app for v1 so map rendering and checkpoints continue to work offline.
- Push notifications are a mobile-first product requirement, but push registration, device-token persistence, and notification sending are out of the first playable skeleton slice.
- Players build a land-connected country network, not a strict ordered path.
- Daily Puzzle rotation uses UTC days.
- Each UTC day has one official Daily Attempt per local player.
- Local Progress is stored locally for v1; accounts, sync, and leaderboards are out of scope.
- The Country List Policy uses United Nations Member States as the baseline for the curated game list.
- The About Section must disclose the country list policy, border data policy, land-border-only rule, and notable exclusions.
- Route validation uses a curated Adjacency List as the game-rule source of truth.
- Map geometry is used for visual Country Shapes, not for deriving route validation at runtime.
- Land Borders exclude sea crossings, ferries, bridges, tunnels, and territory-based links unless an explicit future policy changes this.
- Daily Pairs are manually curated for v1, maintained at least 30 days ahead, selected within one Connected Component, and require 4 to 9 intermediate route guesses in the Shortest Route.
- Microstates with land borders can be Route-Eligible without being Endpoint-Eligible in v1.
- Countries without land-border route possibilities are excluded from Daily Pairs but may be used later by the Island Add-On.
- The Island Add-On is out of v1 visible scope and must not affect daily route completion, Daily Streak, or Share Results.
- The Guess Limit is `floor(shortest route length * 1.5)`.
- Repeated Guesses are ignored and do not consume a guess.
- Guesses that are not connected to the start-country network consume a guess, remain inactive, appear on the map and Guess List, and do not unlock checkpoints.
- Retroactive Activation makes previously inactive guesses active once later guesses connect them to the start-country network.
- Active guesses receive the route-connection star and unlock checkpoint controls.
- The puzzle completes immediately when the destination connects to the active guessed-country network.
- Failed Daily Attempts reveal the Shortest Route, enter review mode, award no Puzzle Score, and may show checkpoint stars earned before failure.
- Route Feedback is immediate, current-state-aware, and based on all possible completions rather than a single canonical answer path.
- Route Feedback uses semantic labels: optimal, viable, and stranded.
- Map Visibility starts with only start and destination visible; guessed countries reveal their borders and names.
- Tiny countries use insets or selectable markers when shapes are too small for reliable interaction.
- The Guess List is the primary checkpoint control surface and preserves submission order.
- Checkpoint Challenges are user-initiated, contextual panels or bottom sheets, never automatic interruption modals.
- Flag Checkpoints show four flag options.
- Capital Checkpoints use a text input that filters possible world capitals.
- Each checkpoint has one scored attempt and reveals the answer after the attempt.
- Unattempted checkpoints after completion or failure become Review Checkpoints and do not affect the Puzzle Score.
- Each active Route Guess can earn three stars: connection, flag, and capital.
- Puzzle Score is a percentage out of 100 for completed puzzles only.
- Perfect Score requires a guessed network that contains a shortest route, no more total guesses than the shortest route length, all available checkpoint stars earned before completion, and no route hints.
- Score breakdown includes Route Efficiency, Path Quality, Checkpoint Accuracy, and Hint Penalty.
- Share Results are spoiler-free and include no country names.
- Share Results include text stats and a submission-ordered route feedback pattern for every budget-consuming guess.
- Puzzle Archive unlocks a daily puzzle only after its UTC day ends.
- Archive puzzles can be replayed and track best and latest results separately from the official Daily Attempt.

## Testing Decisions

- The primary test seam is the pure Route Puzzle domain engine.
- Tests should exercise external behavior: given country data, adjacency data, a Daily Pair, guesses, checkpoint attempts, and hint usage, the engine should return the expected attempt state.
- Domain tests should cover active and inactive guesses, Retroactive Activation, Repeated Guesses, Dead-End Route Guesses, destination connection, Guess Limit failure, and completed Valid Routes.
- Domain tests should cover route feedback labels based on all possible completions and the player's current guessed-country network.
- Domain tests should cover Route Guess Rating, checkpoint availability, one scored checkpoint attempt, answer reveal state, Review Checkpoints, and score exclusion after completion or failure.
- Domain tests should cover Puzzle Score calculation, Perfect Score requirements, Route Efficiency, Path Quality, Shortest Route Delta, Checkpoint Accuracy, and Hint Penalties.
- Domain tests should cover Route Hint behavior: single-use hints, any-order usage, stacking before one guess, and different penalty weights.
- Data-validation tests should verify that the Adjacency List only references known countries, is symmetric, honors the static border policy, and produces expected Connected Components.
- Data-validation tests should verify that the Daily Schedule is at least 30 days ahead, uses Endpoint-Eligible countries, uses same-component Daily Pairs, and respects the 4 to 9 intermediate-guess Shortest Route range.
- UI tests should be lighter and focus on high-value user behavior: Country Select submission, map visibility, Guess List state, checkpoint panels/bottom sheets, hints, completion/failure result display, archive locking, share result generation, First-Run Legend, and About Section disclosure.

## Out of Scope

- User accounts, authentication, cloud sync, and leaderboards.
- Web app implementation for v1, while preserving a Future Web Client as a product option.
- Native SwiftUI implementation for v1; iOS launches through Expo React Native unless a later ADR reopens the client-platform decision.
- Push notification implementation in the first playable skeleton slice.
- PRs or external request triage as part of the product.
- Capital-only or flag-only daily modes.
- Island Add-On implementation in v1.
- Sea crossings, ferries, bridges, tunnels, and territory-based route links.
- Runtime route validation derived from polygon geometry.
- Personalized daily puzzles.
- Multiple official Daily Attempts per UTC day.
- Showing today’s puzzle in the archive before the UTC day ends.
- Including country names in Share Results.
- A separate tutorial mode.
- Current-events-driven border updates.

## Further Notes

- The repository currently has domain docs and ADRs but no application code.
- The exact map/border data source is intentionally deferred until implementation, but it must be static and versioned.
- The GitHub issue tracker is configured in repo docs, but this workspace currently needs GitHub tooling or a remote connection before this PRD can be published as a GitHub issue.
