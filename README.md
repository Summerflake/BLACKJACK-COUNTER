# Edge 21

A static web exhibit for an H2 Mathematics Mathematical Investigative Task. It shows why mathematics matters through a Blackjack simulator using finite-shoe probability, Hi-Lo counting, expected value and back-testing.

## What the exhibit shows

- A playable Blackjack table with Deal, Hit, Stand, Double and Split.
- No insurance rule.
- A 5-deck shoe with 260 cards.
- A 20-round best-case observation history that removes mostly low cards before entry.
- A decision panel estimating expected value for legal actions.
- A top-card dashboard showing the six most likely next card values.
- A `Run math strategy` back-test that enters only at strong true counts and opens a detailed results pop-up.

## How to run locally

Open `index.html` directly in a browser, or run:

```bash
python3 -m http.server 3000
```

Then visit `http://localhost:3000`.

## How to deploy on Vercel

1. Upload this folder to a GitHub repository.
2. Import the repository into Vercel.
3. Use the default static deployment settings.
4. No build command is required.

## Main mathematical concepts

1. Conditional probability

   `P(next value = v | current shoe) = cards of value v remaining / total cards remaining`

2. Expected value

   `EV(action) = Σ P(outcome after action) × payoff(outcome)`

3. Hi-Lo estimator

   - 2 to 6: +1
   - 7 to 9: 0
   - 10, J, Q, K, A: -1
   - true count = running count / decks remaining

4. Simulation and statistics

   The back-test observes or skips weak-count rounds, plays only when the true count is favourable, then reports win rate, losses, pushes, net gain or loss, and mean gain or loss per played round.

## Rule assumptions used

- Blackjack pays 3:2.
- Dealer receives one visible card first, then receives the second card after player decisions.
- Dealer hits soft 17.
- Player may hit, stand, double on the first two cards, or split once when the first two cards have the same value.
- Split aces receive one extra card each and then stand.
- Insurance, side bets and streak bets are excluded.

## Files

- `index.html` - page structure and Tailwind setup.
- `styles.css` - custom responsive casino-style styling.
- `app.js` - Blackjack rules, probability model, Hi-Lo tracker, EV estimates and back-test logic.
- `MATH_REPORT.md` - mathematical explanation for MIT submission.
- `ANNEX_AI_DECLARATION.md` - editable annex, resources and AI-use declaration template.
- `vercel.json` - Vercel static deployment configuration.
