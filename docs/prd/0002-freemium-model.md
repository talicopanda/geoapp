# Freemium Model PRD

## Problem Statement

Geoapp needs a business model that can support ongoing daily puzzle curation, mobile infrastructure, and future learning features without weakening the fairness, trust, or shareability of the official Daily Puzzle. Players should be able to build the daily geography habit for free, while paying users receive meaningful depth around replay, learning, personalization, history, and convenience.

## Solution

Build a freemium model where the complete official Daily Puzzle remains free for every player. Premium Access is available through monthly subscription, yearly subscription, or lifetime purchase, with symbolic pricing around $1/month, $10/year, or $20 lifetime using the nearest available platform price points at launch.

Premium should expand the product around the Free Daily Puzzle rather than providing paid official-attempt advantages. The first premium value should be Full Archive Access beyond the three-puzzle Recent Archive Window, followed by Advanced Stats, unlimited Practice Puzzles, Targeted Practice, Checkpoint Drills, Premium Themes, and Premium Reminder Customization.

Paid purchase implementation is not required before the core daily, archive, and stats experience is credible. The app should still become freemium-aware early through provider-neutral Premium Access boundaries, typed Feature Gates, Premium Previews, and a reusable Soft Paywall pattern.

## User Stories

1. As a free player, I want the complete Daily Puzzle to stay free, so that the official daily habit feels fair and approachable.
2. As a free player, I want route guesses, route feedback, completion, failure, streak eligibility, and share results to work without payment, so that I can participate in the shared daily ritual.
3. As a player, I want premium features not to change official-attempt scoring or solving power, so that free and premium Daily Puzzle results remain comparable.
4. As a player, I want hints to be limited by game rules rather than purchases, so that the official Daily Puzzle does not feel pay-to-solve.
5. As a free player, I want no generic ads in v1, so that the daily puzzle remains focused and calm.
6. As a paying player, I want monthly Premium Access, so that I can support the app at a low recurring price.
7. As a paying player, I want yearly Premium Access, so that I can support the app at a discounted annual price.
8. As an early supporter, I want a lifetime purchase option, so that I can pay once and keep Premium Access.
9. As a player, I want purchases to be restorable through the platform purchase system, so that I can recover access without a Geoapp account.
10. As a future cross-platform player, I want premium logic to be provider-neutral, so that the app can later support different purchase providers or account-backed entitlement.
11. As a free player, I want access to the three most recent archived Daily Puzzles, so that I can catch up a little after missing recent days.
12. As a premium player, I want Full Archive Access, so that I can replay older Daily Puzzles.
13. As a free player, I want Basic Stats, so that I can track my current streak, best streak, total solves, today's result, and simple solve rate.
14. As a premium player, I want Advanced Stats, so that I can understand long-term learning patterns and difficult countries.
15. As a free player, I want a limited Free Practice Allowance, so that I can try Practice Puzzles without subscribing.
16. As a premium player, I want unlimited generic Practice Puzzles, so that I can play beyond the Daily Puzzle whenever I want.
17. As a premium player, I want Targeted Practice, so that I can practice regions, countries, capitals, flags, or route patterns where I am weaker.
18. As a free player, I want Daily Puzzle Checkpoint Challenges to stay free when unlocked by active route guesses, so that country knowledge inside the official daily remains fair.
19. As a premium player, I want Checkpoint Drills, so that I can practice flags, capitals, country shapes, and weak-country knowledge outside the Daily Puzzle.
20. As a free player, I want locked premium features to show a respectful preview, so that I understand what Premium Access unlocks.
21. As a free player, I want Soft Paywalls to offer free alternatives, so that premium prompts do not interrupt the Free Daily Puzzle.
22. As a player, I want official Daily Share Results to be entitlement-neutral, so that shared results never reveal whether I am free or premium.
23. As a free player, I want a Basic Daily Reminder, so that I can remember the Daily Puzzle without paying.
24. As a premium player, I want Premium Reminder Customization, so that reminders can fit my habits and learning goals.
25. As a premium player, I want Premium Themes, so that I can personalize the app without affecting gameplay.
26. As a family member, I want platform-supported family sharing where available, so that purchases can follow normal platform behavior.

## Implementation Decisions

- The Free Daily Puzzle includes the complete official daily route puzzle experience and must not become a teaser or limited puzzle.
- Premium Access can come from monthly subscription, yearly subscription, or lifetime purchase.
- Symbolic Premium Pricing targets approximately $1/month, $10/year, or $20 lifetime in the base storefront, using nearest available platform price points at launch.
- Supporter Lifetime Purchase should be available initially but does not need to remain on sale permanently.
- Official Attempt Fairness forbids paid extra guesses, paid hints, score protection, streak protection, or other paid official-attempt advantages.
- V1 uses No-Ads Monetization.
- Initial premium should not require Geoapp accounts.
- Purchase Entitlement should be restored or refreshed through the platform purchase system when paid purchases are implemented.
- Product logic should depend on a provider-neutral Premium Access Service rather than StoreKit, RevenueCat, receipts, or UI-specific purchase checks.
- Freemium Foundation should come before real purchases and include Premium Access concepts, Feature Gates, Premium Previews, and Soft Paywall structure.
- Feature Gates should be client-bundled first with room for later server override or remote configuration.
- Full Archive Access is the first premium feature, with a free Recent Archive Window of the three most recent archived Daily Puzzles.
- Basic Stats are free; Advanced Stats are Premium Access features.
- Free Practice Allowance is three generic Practice Puzzles per week; premium unlocks unlimited generic practice and Targeted Practice.
- Daily Puzzle Checkpoint Challenges stay free; targeted standalone Checkpoint Drills are Premium Access features.
- Basic Daily Reminder is free; Premium Reminder Customization is premium.
- Premium Themes are premium but must not affect gameplay or feedback semantics.
- Official Daily Share Results are entitlement-neutral.
- Platform Family Sharing can be enabled where easy, but custom family accounts and Education Plans are out of early scope.

## Testing Decisions

- Freemium tests should focus on external behavior: given an entitlement state and a feature, the app should return the correct free, premium, preview, or paywall state.
- The primary test seam for Freemium Foundation is a pure entitlement/feature-gate module that can be tested without StoreKit, RevenueCat, React Native, or network calls.
- UI tests should focus on high-value behavior for Soft Paywalls and Premium Previews once gated features exist.
- Purchase-provider integration tests should be deferred until real purchase implementation starts.
- Existing Daily Puzzle engine tests should not depend on premium status because Premium Access does not change official attempt rules.

## Out of Scope

- Real StoreKit, RevenueCat, receipt validation, or checkout implementation in the Freemium Foundation slice.
- Geoapp accounts, cloud entitlement sync, custom family accounts, Education Plans, or classroom monetization.
- Ads, rewarded ads, interstitial ads, or ad-supported free tier.
- Paid hints, paid guesses, paid score protection, paid streak protection, or paid official-attempt advantages.
- Premium gating for features that do not exist yet.
- Exact final launch prices in every storefront.

## Further Notes

- Freemium implementation should be staged around existing product issues. Build Freemium Foundation early, then add gates alongside archive, stats, practice, reminder, and theme features as those features become real.
- The freemium model is documented in ADR-0006.
