# Geoapp

Geoapp is a daily geography puzzle app centered on country-connection challenges. Its domain language distinguishes the connected-country backbone from optional knowledge checks attached to each active guessed country.

> The web app in `web/` uses a simpler model, described in [ADR 0010](docs/adr/0010-web-app-with-telegram-reminders.md). The terms below describe the earlier native app.

## Language

**Route Puzzle**:
A puzzle where the player connects a start country to a destination country by guessing countries that form a land-connected network.
_Avoid_: Travel game, path game, ordered path puzzle

**Daily Puzzle**:
The route puzzle shared by all players for a given UTC calendar day.
_Avoid_: Personalized puzzle, random puzzle, local-day puzzle

**Free Daily Puzzle**:
The complete official Daily Puzzle experience available to every player without payment. It includes the core route puzzle, route guessing, route feedback, completion or failure, official streak eligibility, and spoiler-free sharing.
_Avoid_: Trial puzzle, limited daily puzzle, teaser puzzle

**Premium Expansion**:
Paid features that deepen replay, learning, personalization, history, or convenience around the Free Daily Puzzle without changing the fairness of the official daily attempt.
_Avoid_: Pay-to-solve, paid official advantage, premium-only daily puzzle

**Official Attempt Fairness**:
The rule that Premium Access must not provide extra guesses, extra hints, score protection, streak protection, or other advantages inside an official Daily Attempt.
_Avoid_: Paid hints, premium scoring advantage, paid streak recovery

**No-Ads Monetization**:
The rule that v1 monetization comes from Premium Access rather than generic ads shown to free players.
_Avoid_: Ad-supported free tier, rewarded ads, interstitial ads

**Basic Daily Reminder**:
A free push notification setting that reminds the player about the Daily Puzzle using the default reminder behavior.
_Avoid_: Premium notification, targeted nudge

**Premium Reminder Customization**:
Premium Access notification features such as custom reminder timing, multiple reminder styles, streak-risk reminders, archive reminders, practice reminders, or targeted practice nudges.
_Avoid_: Basic daily reminder, paid daily access

**Premium Access**:
The player's paid entitlement to Premium Expansion features. Premium Access can come from a monthly subscription, yearly subscription, or lifetime purchase.
_Avoid_: Paid hints, consumable boosts, pay-per-puzzle

**Symbolic Premium Pricing**:
The intended low-friction pricing posture for Premium Access: approximately $1/month, $10/year, or $20 lifetime in the base storefront, using the nearest available platform price points at launch.
_Avoid_: High-priced subscription, exact global price guarantee

**Freemium-Aware Architecture**:
The product and technical approach of designing Premium Access boundaries before paid purchases launch, so archive, practice, stats, and personalization can be gated cleanly later without weakening the Free Daily Puzzle.
_Avoid_: Paid launch requirement, retrofitted paywall, payment-first architecture

**Freemium Foundation**:
The initial implementation slice for Premium Access concepts, feature gates, and Soft Paywall structure without StoreKit, RevenueCat, real checkout, or premature gates for features that do not exist yet.
_Avoid_: Payment implementation, archive paywall before archive exists, stats paywall before stats exist

**Feature Gate**:
A typed free-or-premium access rule for a product feature. Initial Feature Gates are bundled in the client with free defaults and Premium Access checks, while leaving room for later server overrides or remote configuration.
_Avoid_: Hard-coded paywall, per-screen payment check, server-required free feature

**Purchase Entitlement**:
The app's local proof that the player currently has Premium Access, restored or refreshed through the platform purchase system. Initial premium does not require a Geoapp account.
_Avoid_: User account, cloud profile, login session

**Premium Access Service**:
The provider-neutral app boundary that answers whether a player has Premium Access and exposes purchase or restore actions when paid purchases are implemented. Product logic should depend on Premium Access, not on a specific payment provider.
_Avoid_: StoreKit business logic, RevenueCat business logic, receipt scattered through UI

**Lifetime Purchase**:
A one-time purchase that grants permanent Premium Access for the player account or local entitlement model selected by the app.
_Avoid_: Consumable unlock, season pass

**Supporter Lifetime Purchase**:
An initially available lifetime purchase positioned as early/supporter pricing. It may be removed from sale later if Geoapp's ongoing content or server costs make lifetime access a poor default offer.
_Avoid_: Permanent lifetime offer, limited subscription

**Platform Family Sharing**:
Premium Access sharing through platform-supported purchase sharing when available. Geoapp should not build custom family accounts or make family sharing a primary product pillar in early versions.
_Avoid_: Geoapp household, classroom account, custom family plan

**Education Plan**:
A future school, classroom, or group monetization model. Education Plans are out of v1 freemium scope and should not drive early Premium Access, account, or entitlement design.
_Avoid_: V1 classroom mode, teacher account, school subscription

**Expo Mobile App**:
The v1 platform for Geoapp: an Expo React Native app built mobile-first with iOS as the initial launch target, while keeping the game engine and API contract portable.
_Avoid_: Web-first app, desktop-only site

**Future Web Client**:
A later client surface that can reuse the App Server contract and Shared Game Engine after the mobile-first Daily Puzzle experience is proven.
_Avoid_: V1 web requirement, separate web rules

**App Server**:
The server-side application surface that publishes Daily Puzzle data and other shared game endpoints to clients. The Expo Mobile App and any Future Web Client should consume the same server-owned puzzle contract.
_Avoid_: Client-only fixture, web-only backend

**Shared Game Engine**:
The framework-independent TypeScript rules module for Daily Puzzle behavior. It should be usable by the Expo Mobile App and App Server, testable without React Native, React, browser APIs, or server APIs, and responsible for offline attempt validation after the Daily Puzzle payload loads.
_Avoid_: React game logic, server-only rules, native-only rules

**Daily Play Packet**:
The complete server response for a Daily Puzzle. It contains the puzzle identifiers, start and destination country IDs, guess limit, required data versions, scoring and hint configuration, and any daily metadata needed for offline play after initial load.
_Avoid_: Drip-fed puzzle data, per-guess server validation

**Bundled Game Data**:
Static, versioned country data shipped with the client app, including canonical country names, capitals, route eligibility, endpoint eligibility, flag asset keys, baseline country geometry references, and the curated adjacency list.
_Avoid_: Daily-downloaded geography corpus, server-only country data

**Daily Attempt**:
The player's single official attempt at the daily puzzle for a UTC calendar day. Once completed or failed, it is locked until the puzzle becomes available in the archive.
_Avoid_: Replay, practice attempt

**Local Progress**:
Player progress stored locally for v1, including daily attempts, streaks, archive stats, and settings. V1 does not require an account.
_Avoid_: Account progress, cloud sync, leaderboard identity

**Daily Pair**:
The start and destination countries selected for a daily puzzle. Daily pairs come from a curated set within one connected component whose shortest route requires 4 to 9 intermediate route guesses; component selection should rotate deliberately for variety.
_Avoid_: Random endpoints, arbitrary pair

**Daily Schedule**:
The manually curated sequence of daily pairs used for v1 daily puzzles. The schedule should maintain at least 30 days of future daily pairs.
_Avoid_: Random generator, fully automated schedule

**Route-Eligible Country**:
A country that can participate in land-border route puzzles. Countries without land-border route possibilities can remain in the game for checkpoint-based modes while being excluded from daily route pairs.
_Avoid_: Playable country, included country

**Connected Component**:
A group of countries connected to each other by land borders in the adjacency list. Daily pairs must come from the same connected component.
_Avoid_: Continent, region

**Endpoint-Eligible Country**:
A country that can appear as the start or destination in a daily pair. Microstates with land borders can be route-eligible without being endpoint-eligible in v1.
_Avoid_: Featured country, daily country

**Island Add-On**:
A later-version, post-route experience featuring one country excluded from daily route pairs because it lacks land-border route possibilities. It should not be shown until implemented and should not be required for daily route completion, daily streaks, or daily share results.
_Avoid_: Daily puzzle, generic trivia mode, capital sprint, flag grid

**Island Rating**:
A three-star rating for an Island Add-On: one star for identifying the country from its outline or map location, one star for a correct flag checkpoint, and one star for a correct capital checkpoint.
_Avoid_: Island score, trivia score

**Puzzle Archive**:
A collection of previous daily puzzles that players can replay with separate archive stats and without affecting the current daily streak. Archive puzzles become available only after their UTC day ends and can be replayed, tracking best and latest results separately from the original daily attempt.
_Avoid_: Practice mode, random mode

**Practice Puzzle**:
An extra non-official route puzzle that can be played outside the Daily Puzzle. Practice Puzzles do not affect Daily Streak, official Daily Attempt state, or official Daily Share Results.
_Avoid_: Second daily puzzle, bonus daily, streak puzzle

**Free Practice Allowance**:
Three generic Practice Puzzles per week available to free players so they can try practice without replacing Premium Access.
_Avoid_: Unlimited free practice, targeted free practice

**Targeted Practice**:
A Premium Access learning feature that recommends Practice Puzzles focused on regions, countries, capitals, flags, or route patterns where the player has weaker historical performance.
_Avoid_: Personalized daily puzzle, paid official advantage

**Recent Archive Window**:
The three most recent archived Daily Puzzles available to free players after each puzzle's UTC day ends.
_Avoid_: Free full archive, replay mode

**Full Archive Access**:
The Premium Access feature that unlocks the complete Puzzle Archive beyond the Recent Archive Window.
_Avoid_: Premium daily puzzle, paid streak recovery

**Premium Theme**:
A cosmetic visual theme included in Premium Access. Premium Themes must not affect scoring, hint behavior, route feedback, or any official attempt rule.
_Avoid_: Gameplay modifier, paid route advantage

**Soft Paywall**:
A contextual premium prompt shown when a free player opens a Premium Expansion feature. It previews the feature's value, offers upgrade and restore actions when purchases exist, and provides a free alternative without interrupting the Free Daily Puzzle.
_Avoid_: Hard blocker, interstitial ad, forced checkout

**Premium Preview**:
A limited view of a Premium Expansion feature that shows the feature exists and communicates its value without revealing the useful depth reserved for Premium Access.
_Avoid_: Hidden premium feature, free full premium content

**Daily Streak**:
The count of consecutive daily puzzles completed by the player with a valid route within the guess limit. Failed daily attempts break the streak; star ratings and route hints do not affect it.
_Avoid_: Perfect streak, mastery streak

**Basic Stats**:
Free progress summaries that support the daily habit, such as current streak, best streak, total solves, today's result, and simple solve rate.
_Avoid_: Premium stats, detailed analytics

**Advanced Stats**:
Premium progress analysis that helps players understand long-term learning patterns, such as full archive history, per-country performance, checkpoint accuracy trends, hint usage trends, route efficiency history, shortest route delta history, calendar heatmaps, and difficult-country summaries.
_Avoid_: Basic streak, today's result

**Given Country**:
The start or destination country supplied by a route puzzle. Given countries are not route guesses and do not trigger checkpoint challenges; the destination is connected automatically when bordered by the active guessed-country network.
_Avoid_: Prompt country, endpoint guess

**Country**:
The only geographic unit used in route puzzles and checkpoint challenges: a United Nations Member State in the curated game list.
_Avoid_: State, county, province, territory, dependency

**Country List Policy**:
The product rule that the curated game list is based on United Nations Member States only. The app should explain this policy in an about section so players understand why territories, dependencies, and disputed or partially recognized states may be absent.
_Avoid_: ISO country list, World Bank economy list, countries or areas

**Border Data Policy**:
The product rule that route adjacency and map borders come from a static, versioned geography dataset. The app should disclose the border data source and version in an about section instead of changing daily puzzles in response to current events.
_Avoid_: Live border policy, current-events geography

**Country Select**:
A typeahead input that filters known countries and resolves each route guess to a country. Aliases can help search, but submitted guesses must select a known country.
_Avoid_: Free-text country input, fuzzy country matching

**Land Border**:
A direct land adjacency between two countries' sovereign territory in the chosen static dataset. Route puzzles only allow movement across land borders.
_Avoid_: Ferry route, flight path, sea crossing, bridge, tunnel, territory border

**Adjacency List**:
The curated game-rule data that defines which countries share land borders. Map geometry can inform the list, but route validation uses the adjacency list rather than deriving borders from shapes at runtime; territory-based border exceptions should be documented explicitly.
_Avoid_: Geometry-derived adjacency, polygon touch detection

**Route Guess**:
A country submitted by the player during a route puzzle.
_Avoid_: Answer, entry

**Repeated Guess**:
A country submitted after it has already been guessed in the same route puzzle. Repeated guesses are ignored and do not consume a guess.
_Avoid_: Duplicate answer, second attempt

**Route Feedback**:
Immediate color feedback shown on route guesses based on the player's current guessed-country network and all possible completions. Optimal feedback indicates the guessed country belongs to any shortest route, viable feedback indicates a still-solvable network within the guess limit, and stranded feedback indicates no network can finish within the guess limit from the current state; active/inactive route connection is shown as a separate state rather than as another feedback color.
_Avoid_: Distance clue, correctness label, five-state feedback

**Invalid Route Guess**:
A real country submitted by the player that is not connected to the start country through guessed countries. It consumes one guess, is not active, and does not trigger checkpoint challenges, but it is still shown on the map as feedback.
_Avoid_: Off-route guess, rejected guess

**Dead-End Route Guess**:
A connected country submitted by the player even though the current guessed-country network can no longer finish within the guess limit. The player continues guessing until the guess limit is exhausted.
_Avoid_: Invalid route guess, rejected guess

**Active Route Guess**:
A route guess connected to the start country, either directly by land border or through other active route guesses. Only active route guesses can earn checkpoint stars.
_Avoid_: Scorable route guess, color-qualified guess, invalid route guess

**Retroactive Activation**:
The rule that an inactive route guess becomes active if later guesses connect it to the start country through the guessed-country network. Retroactive activation grants the route-connection star and unlocks checkpoint challenges.
_Avoid_: Backfill scoring, delayed acceptance

**Valid Route**:
A completed country network where the destination country is connected to the start country through active route guesses. The puzzle ends immediately when this connection is made.
_Avoid_: Correct route, official route, ordered path

**Shortest Route**:
A valid route with the fewest possible route guesses for the day's start and destination countries. Shorter routes are preferred for scoring, but longer valid routes can still complete the puzzle.
_Avoid_: Only route, required route

**Guess Limit**:
The maximum number of route guesses allowed for a route puzzle: the shortest route length multiplied by 1.5, rounded down.
_Avoid_: Life count, mistake limit

**Streak-Qualified Solve**:
A completed daily puzzle with a valid route within the guess limit. Only streak-qualified solves extend the daily streak.
_Avoid_: Completion, solved puzzle

**Failed Daily Attempt**:
A daily puzzle attempt where the player reaches the guess limit without completing a valid route. The shortest route is revealed, further play becomes review only, no puzzle score is awarded, and checkpoint stars earned before failure can appear in the failure summary.
_Avoid_: Game over, abandoned puzzle

**Puzzle Score**:
The aggregate percentage score for a completed route puzzle, where 100 represents a perfect score. It is shown alongside its component breakdown: route efficiency, path quality, checkpoint accuracy, and hint penalties.
_Avoid_: Grade, rank

**Share Result**:
A spoiler-free summary of a daily attempt that can include puzzle number or date, solved or failed status, guesses used, shortest route delta, checkpoint stars, route hints, puzzle score, and a submission-ordered route feedback pattern for every budget-consuming guess, but not country names. Checkpoint results appear in the text summary rather than the route feedback pattern.
_Avoid_: Solution share, route reveal

**Entitlement-Neutral Share Result**:
The rule that official Daily Share Results do not show whether the player is free or premium and do not include premium branding, paywall prompts, or upgrade messaging.
_Avoid_: Premium share badge, upsell share text, paid status flex

**About Section**:
A required v1 surface that explains the country list policy, border data policy, land-border-only route rules, and why territories, dependencies, disputed states, partially recognized states, sea crossings, bridges, tunnels, and territory-based links may be absent.
_Avoid_: Marketing page, help page

**First-Run Legend**:
An interactive explanation shown during a player's first daily attempt that introduces route feedback colors, guess limits, route hints, and checkpoint stars without requiring a separate tutorial.
_Avoid_: Tutorial mode, onboarding course

**Perfect Score**:
A puzzle score of 100, requiring a guessed network that contains a shortest route, no more total guesses than the shortest route length, all available checkpoint stars earned before completion, and no route hints used.
_Avoid_: Completion, streak-qualified solve

**Route Guess Rating**:
A three-star rating for an active route guess: one star for connecting the country to the active guessed-country network, one star for a correct flag checkpoint, and one star for a correct capital checkpoint. Route feedback color does not affect the route guess rating.
_Avoid_: Per-country score, checkpoint score

**Route Efficiency**:
The score component that rewards using fewer total route guesses to complete a route puzzle.
_Avoid_: Speed, distance

**Path Quality**:
The score component that rewards the shortest completed path available within the player's active guessed-country network, especially matching the shortest route.
_Avoid_: Route efficiency, guess count

**Shortest Route Delta**:
The difference between the shortest route length and the shortest completed path available within the player's active guessed-country network.
_Avoid_: Extra guesses, mistake count

**Checkpoint Accuracy**:
The score component that rewards correct flag and capital checkpoint challenges attempted before a route puzzle is completed.
_Avoid_: Bonus round score, trivia score

**Hint Penalty**:
The score reduction applied when a player uses route hints during a route puzzle. Stronger hints have larger penalties.
_Avoid_: Help cost, clue deduction

**Route Hint**:
A single-use hint that helps the player identify a valid next country in the route. Each puzzle offers three selectable route hints that can be used in any order and stacked before the same route guess; hints do not help with checkpoint challenges.
_Avoid_: Checkpoint hint, trivia hint

**Outline Hint**:
A low-penalty route hint that reveals country outlines near the active guessed-country network.
_Avoid_: Full map reveal, name hint

**Letter Shape Hint**:
A medium-penalty route hint that reveals one useful next country's shape and first letter.
_Avoid_: Full country reveal, capital hint

**Shortest Path Hint**:
A high-penalty route hint that reveals one country from a shortest path between the current active guessed-country network and the destination.
_Avoid_: Random hint, direction hint

**Map Visibility**:
The rule that the map initially shows only the start country and destination country, then shows each guessed country's shape without drawing country names directly on the country. Country names appear through focused map legend or tooltip UI; route hints can reveal additional route information such as borders or first letters.
_Avoid_: Full map, always-labeled map

**Country Shape**:
The real geographic outline used to represent a country on the map and in shape-based hints or challenges.
_Avoid_: Adjacency node, abstract graph node

**Starter Globe Map**:
The initial interactive 2.5D globe surface for route puzzles, showing an ocean sphere with only the start country, destination country, guesses, and hinted countries visible. It supports automatic endpoint centering, country focus, rotation, zoom, reset, and route feedback while keeping full atlas exploration out of early scope.
_Avoid_: Flat map foundation, cinematic 3D globe, full world explorer

**Horizon-Clipped Country Rendering**:
The rule that a country should render whenever any portion of its projected shape is on the visible side of the globe. The renderer clips hidden geometry at the globe horizon instead of hiding the entire country based on a centroid, label point, or route status.
_Avoid_: Centroid visibility, all-or-nothing country drawing, hidden partial country

**Focused Map Legend**:
A map-adjacent label or tooltip that identifies the currently focused country and its route status without painting permanent names onto country shapes.
_Avoid_: Country label, map annotation, tooltip-only rule

**Endpoint Fit**:
The Starter Globe Map's initial camera framing that rotates and zooms the globe so the start and destination countries are both comfortably visible with padding.
_Avoid_: Midpoint centering, single-country focus, random globe pose

**Visible Route Fit**:
The Starter Globe Map's camera framing after a route guess that attempts to keep the start country, destination country, and camera-eligible visible route countries comfortably in view. If that set spans too much of the globe to remain readable, such as crossing opposite sides of the sphere or requiring excessive zoom-out, the camera returns to Endpoint Fit.
_Avoid_: Latest-guess centering, camera jump, unbounded zoom-out

**Camera-Eligible Route Country**:
A visible route country that appears in at least one route completion reachable within the guess limit. Countries that cannot appear in any reachable route are still drawn after being guessed, but they do not influence Visible Route Fit.
_Avoid_: Active-only camera country, all-guesses camera fit, hidden invalid guess

**Tiny Country Affordance**:
An interaction aid such as an enlarged hit target, halo, or callout dot used when a country's real geographic outline is too small to tap reliably. It should support selection without replacing the real country shape with misleading geography.
_Avoid_: Enlarged country, omitted country, fake country shape

**Checkpoint Challenge**:
A supplemental, non-blocking prompt that the player can open for an active route guess, such as identifying that country's flag or capital. It has one scored attempt, reveals the answer after the attempt, does not determine whether the route guess is valid, and should appear as a contextual panel or bottom sheet rather than an interrupting full-screen modal.
_Avoid_: Mini-game, side quest, pop-up quiz

**Checkpoint Drill**:
A standalone, non-official practice activity focused on flags, capitals, country shapes, or weak-country knowledge outside the Daily Puzzle. Targeted Checkpoint Drills are Premium Access features.
_Avoid_: Daily checkpoint, official attempt checkpoint, paid checkpoint advantage

**Guess List**:
A submission-ordered list of route guesses that acts as the primary control surface for checkpoint challenges and route guess ratings. It includes inactive guesses, marking them as inactive until retroactive activation; active rows show compact star and checkpoint action controls, and selecting a guess list item can focus the corresponding country on the map.
_Avoid_: Answer log, route sidebar

**Review Checkpoint**:
A checkpoint challenge opened after a route puzzle is completed or failed, including unattempted checkpoints on active route guesses. It supports practice and review but does not change the puzzle score.
_Avoid_: Late bonus, post-game scoring

**Flag Checkpoint**:
A checkpoint challenge that shows four flag options and asks the player to pick the flag for a route guess.
_Avoid_: Flag mini-game, flag round, flag-to-country prompt

**Capital Checkpoint**:
A checkpoint challenge that asks the player to choose the capital of a route guess using a text input that filters the list of possible world capitals.
_Avoid_: Capital mini-game, capital round, free-text capital prompt

**Canonical Capital**:
The single capital accepted for a country in scored capital checkpoints.
_Avoid_: Administrative capital, alternate capital, de facto capital
