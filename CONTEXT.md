# Travle

Travle is a daily geography game about crossing land borders. These are the terms used in the code, the interface and the docs.

## Language

**Route**:
A start country and a destination, as scheduled for a day. It doesn't include the countries in between, which are up to the player.
_Avoid_: Puzzle pair, level

**Trip**:
One playthrough of a route. Called a `Journey` in code.
_Avoid_: Attempt, game, run

**Daily trip**:
The trip for the player's local calendar day. Everyone gets the same route on the same date. It counts towards the streak.
_Avoid_: Daily challenge, UTC puzzle

**Past trip**:
The daily trip for an earlier date, played later. It earns stamps and keeps its best score, but doesn't change the streak or average.
_Avoid_: Archive puzzle, replay

**Practice trip**:
An extra trip on a route picked at random from the schedule, sometimes reversed. It earns stamps but doesn't count towards the streak or average.
_Avoid_: Free play, bonus trip

**Crossing**:
One move over a land border, including going back. The last one, into the destination, happens automatically.
_Avoid_: Move, guess, step

**Best**:
The fewest crossings a route can be done in. Called `par` in code.
_Avoid_: Optimal, target

**Neighbour**:
A country that shares a land border that counts. Sea links, bridges and the borders of overseas territories don't.
_Avoid_: Nearby country, adjacent territory

**Ticket**:
One of five wrong borders a player can name before being stranded.
_Avoid_: Life, heart, guess

**Hint**:
Help with the next country on a best route. The first shows where it is and its first letter, and the second names it.
_Avoid_: Clue, reveal

**Arrived** and **Stranded**:
The two ways a trip ends. Running out of tickets and giving up both leave the player stranded.
_Avoid_: Won, lost, failed

**Visit**:
Entering a country for the first time in a trip, which asks for its flag and then its capital.
_Avoid_: Checkpoint, quiz round

**Stamp**:
Earned by getting a country's flag and capital right. The two can come from different visits.
_Avoid_: Badge, star

**Passport**:
The collection of stamps, along with the player's streak, trip count and average score.
_Avoid_: Profile, stats page

**Streak**:
Days in a row on which the daily trip was finished, whether or not the player arrived.
_Avoid_: Win streak

**Game**:
One of the practice quizzes beside the daily trip: Flags, Capitals and Countries. Each has its own page and saves its own progress. Games don't earn stamps or change the streak.
_Avoid_: Minigame, drill

**Round**:
One playthrough of a game. A quiz is ten questions in both directions, and a rush is as many as the player can answer in 60 seconds.
_Avoid_: Level, session

**Learned**:
A country answered correctly twice in a row in a game. A miss undoes it, and brings the country back more often.
_Avoid_: Mastered, completed

**Schedule**:
The ordered list of routes that decides each day's trip. It repeats when it runs out.
_Avoid_: Calendar, puzzle bank
