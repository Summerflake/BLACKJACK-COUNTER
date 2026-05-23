# Mathematical Report: Edge 21

## 1. Investigation question

This project investigates how mathematics can improve decision-making in Blackjack. The guiding question is:

**How can conditional probability, expected value and simulation help a player choose between Hit, Stand, Double and Split when cards are removed from a finite 5-deck shoe?**

The product is an interactive web simulation. It turns each Blackjack decision into a mathematical comparison of possible outcomes. The player can see how the remaining card composition changes the risk of busting, the chance of improving the hand, and the expected value of each legal action. The current version uses a best-case entry preset, where the first 20 observed rounds remove 80 low cards before the player enters the shoe.

## 2. Finite-shoe probability

The simulation uses a 5-deck shoe. Since one deck has 52 cards, the initial shoe contains:

`5 × 52 = 260 cards`

After cards have been dealt, the probability of drawing a card value `v` is conditional on the current shoe composition:

`P(next value = v | current shoe) = n_v / N`

where `n_v` is the number of remaining cards with value `v`, and `N` is the total number of remaining cards. The value 10 groups 10, J, Q and K because they all have Blackjack value 10.

This makes the model different from a simple fixed-probability problem. Every revealed card changes the sample space.

## 3. Hi-Lo count

The Hi-Lo running count is updated whenever a visible card is dealt:

- 2, 3, 4, 5, 6: `+1`
- 7, 8, 9: `0`
- 10, J, Q, K, A: `-1`

The true count adjusts the running count for the number of decks remaining:

`true count = running count / decks remaining`

A positive true count suggests that more low cards have already left the shoe, so the remaining shoe is relatively richer in 10-value cards and aces. This does not guarantee a win, but it changes the expected value of certain decisions.

## 4. Expected value comparison

For each available action, the app estimates expected value:

`EV(action) = Σ P(outcome after action) × payoff(outcome)`

The payoff is measured relative to the base bet. A normal win returns `+1` unit, a normal loss returns `-1` unit, a push returns `0`, and Blackjack pays `+1.5` units. Double and split decisions can change the effective stake.

A positive expected value means the action gains money on average under the model. A negative expected value can still be the best available action if all options are unfavourable.

## 5. Monte Carlo simulation

The app estimates EV through Monte Carlo simulation from the exact remaining shoe. For example:

- Stand: complete the dealer hand many times and average the payoff.
- Hit: sample one extra card, continue with an automatic strategy, then resolve the dealer outcome.
- Double: sample one card only, double the stake, then resolve.
- Split: create two hands, simulate both, then combine the payoffs.

The estimate is:

`estimated EV = total simulated payoff / number of trials`

More trials usually give a more stable estimate, but also require more computing time.

## 6. Back-testing

The `Run math strategy` button simulates repeated play after the best-case observation period. It follows a more realistic Hi-Lo entry idea: the player only places bets when the true count is at least +4. If the true count falls below that threshold, the model observes cards without betting until the count becomes favourable again or the shoe is nearly exhausted. The strategy uses basic Blackjack logic with selected count-adjusted decisions, such as standing on hard 16 against dealer 10 when the true count is favourable. The simulation reports:

- number of rounds played and observed
- win rate, loss rate and push rate for played rounds
- net monetary gain or loss using `$5` betting units
- average gain or loss per played round
- starting and ending running count
- starting and ending true count

This is a deliberately favourable demonstration rather than a guarantee of profit. The purpose is to show how mathematical reasoning can identify when the conditional probability structure is unusually favourable.

## 7. Link to H2 Mathematics

The project connects to H2 Mathematics through probability distributions, conditional probability, expectation and statistical simulation. It also involves mathematical modelling because the app needs assumptions about rules, player actions, dealer behaviour and payoff values.

## 8. Limitations

The app is an educational model and not a casino-grade Blackjack solver. It excludes insurance and side bets, limits splitting to one split for simplicity, and estimates expected values through simulation rather than exact dynamic programming. The 20-round entry setup is intentionally favourable to make the mathematical effect visible. Results should therefore be interpreted as a mathematical investigation of decision-making, not as gambling advice.
