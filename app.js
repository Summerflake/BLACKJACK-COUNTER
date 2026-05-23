/* Edge 21
   Static MIT exhibit: finite-shoe probability, Hi-Lo counting, EV estimates and back-testing.
   Rules model: no insurance, 5 decks, blackjack pays 3:2, dealer hits soft 17.
*/

const NUM_DECKS = 5;
const BASE_BET = 5;
const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const DISPLAY_ORDER = ["10", "A", "9", "8", "7", "6", "5", "4", "3", "2"];
const MONTE_CARLO_TRIALS = 360;
const PLAY_TRUE_COUNT_THRESHOLD = 4;
const BACKTEST_SEED = 20;

const els = {};
let shoe = [];
let discard = [];
let runningCount = 0;
let presetHistory = [];
let currentLog = [];
let dismissedMobile = false;
let game = freshGameState();

function freshGameState() {
  return {
    phase: "ready",
    round: 20,
    playerHands: [],
    activeHand: 0,
    dealerHand: [],
    net: 0,
    message: "Press Deal to start."
  };
}

function cacheElements() {
  [
    "dealerCards", "dealerTotal", "playerHands", "playerTotal", "activeHandBadge", "message",
    "dealBtn", "hitBtn", "standBtn", "doubleBtn", "splitBtn", "resetShoeBtn", "runStrategyBtn",
    "recommendation", "decisionNote", "confidencePill", "bustProb", "improveProb",
    "runningCount", "trueCount", "evScores", "cardsLeft", "topCards", "decksLeft",
    "presetRounds", "netResult", "historyList", "backtestResult", "mathBtn", "mathModal",
    "closeMathBtn", "backtestModal", "closeBacktestBtn", "backtestDetails", "backtestSummaryTitle", "phoneWarning", "continueMobile"
  ].forEach((id) => (els[id] = document.getElementById(id)));
}

function generateShoe() {
  const cards = [];
  let id = 0;
  for (let deck = 0; deck < NUM_DECKS; deck += 1) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        cards.push({ id: `${deck}-${suit}-${rank}-${id++}`, rank, suit });
      }
    }
  }
  return cards;
}

function shuffle(cards) {
  const arr = [...cards];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function seededShuffle(cards, seed) {
  const rng = mulberry32(seed);
  const arr = [...cards];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function resetShoe() {
  shoe = generateShoe();
  discard = [];
  presetHistory = [];
  currentLog = [];
  runningCount = 0;
  game = freshGameState();
  applyAdvantagedPreset();
  game.message = "Press Deal to start.";
  render();
}

function rankValue(rank) {
  if (rank === "A") return 11;
  if (["J", "Q", "K"].includes(rank)) return 10;
  return Number(rank);
}

function countValue(cardOrRank) {
  const rank = typeof cardOrRank === "string" ? cardOrRank : cardOrRank.rank;
  if (["2", "3", "4", "5", "6"].includes(rank)) return 1;
  if (["10", "J", "Q", "K", "A"].includes(rank)) return -1;
  return 0;
}

function valueGroup(rank) {
  if (["10", "J", "Q", "K"].includes(rank)) return "10";
  return rank;
}

function cardLabel(card) {
  return `${card.rank}${card.suit}`;
}

function drawCard() {
  if (shoe.length === 0) return null;
  const card = shoe.shift();
  revealCard(card);
  return card;
}

function revealCard(card) {
  discard.push(card);
  runningCount += countValue(card);
}

function removeSpecificRank(rank) {
  const possibleGroups = rank === "10" ? ["10", "J", "Q", "K"] : [rank];
  let idx = shoe.findIndex((card) => possibleGroups.includes(card.rank));
  if (idx === -1) idx = Math.floor(Math.random() * shoe.length);
  const [card] = shoe.splice(idx, 1);
  revealCard(card);
  return card;
}

function applyAdvantagedPreset() {
  // Best-case entry preset: the first 20 observed rounds remove mostly low cards.
  // This creates an unusually high true count, which is when a Hi-Lo player would choose to enter.
  const low = ["2", "3", "4", "5", "6"];
  for (let round = 1; round <= 20; round += 1) {
    const pattern = [
      low[(round - 1) % low.length],
      low[round % low.length],
      low[(round + 1) % low.length],
      low[(round + 2) % low.length]
    ];
    const cards = pattern.map(removeSpecificRank);
    const delta = cards.reduce((sum, card) => sum + countValue(card), 0);
    presetHistory.push({ round, cards, delta });
  }
  shoe = seededShuffle(shoe, 1);
}

function handInfo(hand) {
  let total = 0;
  let aces = 0;
  for (const card of hand) {
    if (card.rank === "A") aces += 1;
    total += rankValue(card.rank);
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  const soft = hand.some((card) => card.rank === "A") && total <= 21 && hand.reduce((s, c) => s + (c.rank === "A" ? 1 : rankValue(c.rank)), 0) !== total;
  return {
    total,
    soft,
    bust: total > 21,
    blackjack: hand.length === 2 && total === 21
  };
}

function dealerShouldHit(hand) {
  const info = handInfo(hand);
  return info.total < 17 || (info.total === 17 && info.soft);
}

function dealRound() {
  if (shoe.length < 18) {
    resetShoe();
  }
  currentLog = [];
  game.phase = "playing";
  game.round += 1;
  game.activeHand = 0;
  game.dealerHand = [drawCard()];
  game.playerHands = [{ cards: [drawCard(), drawCard()], bet: BASE_BET, status: "active", doubled: false, fromSplitAces: false }];
  currentLog.push({ label: `R${game.round}`, text: `Dealer ${cardLabel(game.dealerHand[0])}; Player ${game.playerHands[0].cards.map(cardLabel).join(" ")}` });

  const info = handInfo(game.playerHands[0].cards);
  if (info.blackjack) {
    finishDealerAndSettle();
  } else {
    game.message = "Choose Hit, Stand, Double or Split.";
  }
  render();
}

function activeHand() {
  return game.playerHands[game.activeHand];
}

function hit() {
  const hand = activeHand();
  if (!hand || game.phase !== "playing") return;
  const card = drawCard();
  hand.cards.push(card);
  currentLog.push({ label: `R${game.round}`, text: `Hit: ${cardLabel(card)}` });
  const info = handInfo(hand.cards);
  if (info.bust) {
    hand.status = "bust";
    game.message = `Hand ${game.activeHand + 1} busts at ${info.total}.`;
    moveToNextHandOrDealer();
  } else if (info.total === 21) {
    hand.status = "stood";
    game.message = `Hand ${game.activeHand + 1} reaches 21 and stands.`;
    moveToNextHandOrDealer();
  } else {
    game.message = `Drew ${cardLabel(card)}. Current total: ${info.total}.`;
  }
  render();
}

function stand() {
  const hand = activeHand();
  if (!hand || game.phase !== "playing") return;
  hand.status = "stood";
  currentLog.push({ label: `R${game.round}`, text: `Stand on ${handInfo(hand.cards).total}` });
  game.message = `Hand ${game.activeHand + 1} stands.`;
  moveToNextHandOrDealer();
  render();
}

function doubleDown() {
  const hand = activeHand();
  if (!canDouble(hand)) return;
  hand.bet *= 2;
  hand.doubled = true;
  const card = drawCard();
  hand.cards.push(card);
  const info = handInfo(hand.cards);
  hand.status = info.bust ? "bust" : "stood";
  currentLog.push({ label: `R${game.round}`, text: `Double: ${cardLabel(card)} -> ${info.total}` });
  game.message = info.bust ? `Double draw busts at ${info.total}.` : `Double draw: ${cardLabel(card)}. Hand stands at ${info.total}.`;
  moveToNextHandOrDealer();
  render();
}

function splitHand() {
  const hand = activeHand();
  if (!canSplit(hand)) return;
  const [first, second] = hand.cards;
  const handA = { cards: [first, drawCard()], bet: BASE_BET, status: "active", doubled: false, fromSplitAces: first.rank === "A" };
  const handB = { cards: [second, drawCard()], bet: BASE_BET, status: "active", doubled: false, fromSplitAces: second.rank === "A" };
  game.playerHands.splice(game.activeHand, 1, handA, handB);
  currentLog.push({ label: `R${game.round}`, text: `Split ${cardLabel(first)} and ${cardLabel(second)}` });
  if (handA.fromSplitAces) {
    handA.status = "stood";
    handB.status = "stood";
    game.message = "Split aces receive one card each and then stand in this simulation.";
    finishDealerAndSettle();
  } else {
    game.message = "Hand split into two active hands. Play Hand 1 first.";
  }
  render();
}

function canDouble(hand) {
  return game.phase === "playing" && hand && hand.status === "active" && hand.cards.length === 2 && !hand.fromSplitAces && handInfo(hand.cards).total < 21;
}

function canSplit(hand) {
  if (game.phase !== "playing" || !hand || hand.status !== "active" || hand.cards.length !== 2) return false;
  if (game.playerHands.length > 1) return false; // keep exhibit simple: one split only
  return valueGroup(hand.cards[0].rank) === valueGroup(hand.cards[1].rank);
}

function moveToNextHandOrDealer() {
  const next = game.playerHands.findIndex((h, idx) => idx > game.activeHand && h.status === "active");
  if (next !== -1) {
    game.activeHand = next;
    return;
  }
  finishDealerAndSettle();
}

function finishDealerAndSettle() {
  game.phase = "settling";
  const anyLive = game.playerHands.some((hand) => !handInfo(hand.cards).bust);
  if (anyLive) {
    while (game.dealerHand.length < 2) {
      const second = drawCard();
      game.dealerHand.push(second);
      currentLog.push({ label: `R${game.round}`, text: `Dealer second card: ${cardLabel(second)}` });
    }
    while (dealerShouldHit(game.dealerHand)) {
      const card = drawCard();
      game.dealerHand.push(card);
      currentLog.push({ label: `R${game.round}`, text: `Dealer hits: ${cardLabel(card)}` });
    }
  }

  const dealerInfo = handInfo(game.dealerHand);
  let net = 0;
  const summaries = [];
  game.playerHands.forEach((hand, idx) => {
    const payoff = settlePayoff(hand.cards, game.dealerHand, hand.bet);
    net += payoff;
    const total = handInfo(hand.cards).total;
    const result = payoff > 0 ? "win" : payoff < 0 ? "lose" : "push";
    summaries.push(`H${idx + 1} ${result} (${total} vs ${dealerInfo.bust ? "bust" : dealerInfo.total})`);
  });
  game.net += net;
  game.phase = "roundOver";
  game.message = `${summaries.join(" · ")} · Round net ${formatMoney(net)}.`;
  currentLog.push({ label: `R${game.round}`, text: `Result: ${summaries.join("; ")} | net ${formatMoney(net)}` });
}

function settlePayoff(playerCards, dealerCards, bet) {
  const p = handInfo(playerCards);
  const d = handInfo(dealerCards);
  if (p.bust) return -bet;
  if (p.blackjack && !d.blackjack) return bet * 1.5;
  if (d.blackjack && !p.blackjack) return -bet;
  if (d.bust) return bet;
  if (p.total > d.total) return bet;
  if (p.total < d.total) return -bet;
  return 0;
}

function computeDecision() {
  if (game.phase !== "playing" || !activeHand()) return null;
  const hand = activeHand();
  if (hand.status !== "active") return null;

  const actionScores = [];
  actionScores.push({ action: "Stand", ev: estimateActionEV("stand", hand) });
  if (handInfo(hand.cards).total < 21) actionScores.push({ action: "Hit", ev: estimateActionEV("hit", hand) });
  if (canDouble(hand)) actionScores.push({ action: "Double", ev: estimateActionEV("double", hand) });
  if (canSplit(hand)) actionScores.push({ action: "Split", ev: estimateActionEV("split", hand) });
  actionScores.sort((a, b) => b.ev - a.ev);
  const confidence = softmaxConfidence(actionScores);
  const next = nextCardStats(hand.cards);
  return { actionScores, best: actionScores[0], confidence, next };
}

function estimateActionEV(action, hand) {
  const dealerUp = game.dealerHand[0];
  let totalPayoff = 0;
  for (let t = 0; t < MONTE_CARLO_TRIALS; t += 1) {
    const clone = shoe.map((card) => ({ ...card }));
    const player = hand.cards.map((card) => ({ ...card }));
    const dealer = [{ ...dealerUp }];
    if (action === "stand") {
      const dealerFinal = simulateDealerFromUpCard(dealer, clone);
      totalPayoff += settlePayoff(player, dealerFinal, BASE_BET) / BASE_BET;
    }
    if (action === "hit") {
      player.push(randomDraw(clone));
      if (!handInfo(player).bust) playAutoPlayer(player, dealerUp, clone);
      const dealerFinal = simulateDealerFromUpCard(dealer, clone);
      totalPayoff += settlePayoff(player, dealerFinal, BASE_BET) / BASE_BET;
    }
    if (action === "double") {
      player.push(randomDraw(clone));
      const dealerFinal = simulateDealerFromUpCard(dealer, clone);
      totalPayoff += settlePayoff(player, dealerFinal, BASE_BET * 2) / BASE_BET;
    }
    if (action === "split") {
      const [a, b] = player;
      const h1 = [a, randomDraw(clone)];
      const h2 = [b, randomDraw(clone)];
      if (a.rank !== "A") playAutoPlayer(h1, dealerUp, clone);
      if (b.rank !== "A") playAutoPlayer(h2, dealerUp, clone);
      const dealerFinal = simulateDealerFromUpCard(dealer, clone);
      totalPayoff += (settlePayoff(h1, dealerFinal, BASE_BET) + settlePayoff(h2, dealerFinal, BASE_BET)) / BASE_BET;
    }
  }
  return totalPayoff / MONTE_CARLO_TRIALS;
}

function randomDraw(cards) {
  if (cards.length === 0) return { rank: "10", suit: "♠" };
  const idx = Math.floor(Math.random() * cards.length);
  const [card] = cards.splice(idx, 1);
  return card;
}

function simulateDealerFromUpCard(dealer, cards) {
  while (dealer.length < 2) dealer.push(randomDraw(cards));
  while (dealerShouldHit(dealer)) dealer.push(randomDraw(cards));
  return dealer;
}

function playAutoPlayer(hand, dealerUp, cards) {
  let safety = 0;
  while (!handInfo(hand).bust && handInfo(hand).total < 21 && safety < 8) {
    const action = basicHitStandDecision(hand, dealerUp);
    if (action === "stand") break;
    hand.push(randomDraw(cards));
    safety += 1;
  }
  return hand;
}

function basicHitStandDecision(hand, dealerUp) {
  const info = handInfo(hand);
  const dealer = dealerUp.rank === "A" ? 11 : Math.min(rankValue(dealerUp.rank), 10);
  if (info.soft) {
    if (info.total <= 17) return "hit";
    if (info.total === 18 && [9, 10, 11].includes(dealer)) return "hit";
    return "stand";
  }
  if (info.total <= 11) return "hit";
  if (info.total === 12) return [4, 5, 6].includes(dealer) ? "stand" : "hit";
  if (info.total >= 13 && info.total <= 16) return [2, 3, 4, 5, 6].includes(dealer) ? "stand" : "hit";
  return "stand";
}

function softmaxConfidence(scores) {
  if (!scores.length) return 0;
  const temperature = 0.52;
  const max = Math.max(...scores.map((s) => s.ev));
  const exps = scores.map((s) => Math.exp((s.ev - max) / temperature));
  const sum = exps.reduce((a, b) => a + b, 0);
  return (exps[0] / sum) * 100;
}

function nextCardStats(currentHand) {
  const counts = aggregateRemainingValues();
  const total = shoe.length || 1;
  const current = handInfo(currentHand).total;
  let bust = 0;
  let improve = 0;
  for (const [value, count] of Object.entries(counts)) {
    const sampleRank = value === "10" ? "10" : value;
    const info = handInfo([...currentHand, { rank: sampleRank, suit: "♠" }]);
    if (info.bust) bust += count;
    if (!info.bust && info.total > current) improve += count;
  }
  return {
    bust: bust / total,
    improve: improve / total
  };
}

function aggregateRemainingValues(customShoe = shoe) {
  const counts = { A: 0, "2": 0, "3": 0, "4": 0, "5": 0, "6": 0, "7": 0, "8": 0, "9": 0, "10": 0 };
  customShoe.forEach((card) => {
    counts[valueGroup(card.rank)] += 1;
  });
  return counts;
}

function trueCountValue(customRunning = runningCount, cardsLeft = shoe.length) {
  const decks = Math.max(cardsLeft / 52, 0.25);
  return customRunning / decks;
}

function topRemainingValues() {
  const counts = aggregateRemainingValues();
  const total = shoe.length || 1;
  return Object.entries(counts)
    .map(([value, count]) => ({ value, count, prob: count / total, hilo: countValue(value) }))
    .sort((a, b) => b.prob - a.prob)
    .slice(0, 6);
}

function runBacktest() {
  const startingCards = shoe.length;
  const startingCount = runningCount;
  const startingTrueCount = trueCountValue(startingCount, startingCards);
  const simShoe = shoe.map((card) => ({ ...card }));
  const rng = mulberry32(BACKTEST_SEED);
  let simCount = runningCount;
  let playedRounds = 0;
  let observedRounds = 0;
  let wins = 0;
  let losses = 0;
  let pushes = 0;
  let net = 0;
  let totalBet = 0;
  let highestTrueCount = startingTrueCount;
  let lowestPlayedTrueCount = Infinity;

  while (simShoe.length >= 16 && playedRounds + observedRounds < 999) {
    const entryTrueCount = trueCountValue(simCount, simShoe.length);
    highestTrueCount = Math.max(highestTrueCount, entryTrueCount);

    if (entryTrueCount < PLAY_TRUE_COUNT_THRESHOLD) {
      const observed = simulateObservedRound(simShoe, simCount, rng);
      simCount = observed.runningCount;
      observedRounds += 1;
      continue;
    }

    const outcome = simulateOneStrategyRound(simShoe, simCount, rng);
    simCount = outcome.runningCount;
    playedRounds += 1;
    net += outcome.net;
    totalBet += outcome.bet;
    lowestPlayedTrueCount = Math.min(lowestPlayedTrueCount, outcome.entryTrueCount);
    if (outcome.net > 0) wins += 1;
    else if (outcome.net < 0) losses += 1;
    else pushes += 1;
  }

  const winRate = playedRounds ? (wins / playedRounds) * 100 : 0;
  const lossRate = playedRounds ? (losses / playedRounds) * 100 : 0;
  const pushRate = playedRounds ? (pushes / playedRounds) * 100 : 0;
  const evPerPlayedRound = playedRounds ? net / playedRounds : 0;
  const averageBet = playedRounds ? totalBet / playedRounds : 0;
  const endingTrueCount = trueCountValue(simCount, simShoe.length || 1);
  const result = {
    startingCards,
    endingCards: simShoe.length,
    startingCount,
    endingCount: simCount,
    startingTrueCount,
    endingTrueCount,
    highestTrueCount,
    lowestPlayedTrueCount: Number.isFinite(lowestPlayedTrueCount) ? lowestPlayedTrueCount : 0,
    playedRounds,
    observedRounds,
    wins,
    losses,
    pushes,
    winRate,
    lossRate,
    pushRate,
    net,
    evPerPlayedRound,
    averageBet,
    totalBet
  };

  els.backtestResult.innerHTML = `
    <div class="flex items-center justify-between gap-3">
      <strong class="text-amber-100">Best-case run</strong>
      <span class="text-stone-400">${playedRounds} played</span>
    </div>
    <div class="mt-1.5 flex items-center justify-between gap-3">
      <span>Win rate: <strong class="text-emerald-200">${winRate.toFixed(1)}%</strong></span>
      <span>Net: <strong class="${net >= 0 ? "text-emerald-200" : "text-red-200"}">${formatMoney(net)}</strong></span>
    </div>
  `;
  showBacktestModal(result);
}

function mulberry32(seed) {
  let t = seed >>> 0;
  return function seededRandom() {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function randomDrawWithRng(cards, rng) {
  if (cards.length === 0) return { rank: "10", suit: "♠" };
  const idx = Math.floor(rng() * cards.length);
  const [card] = cards.splice(idx, 1);
  return card;
}

function simulateObservedRound(simShoe, initialRunningCount, rng) {
  let localCount = initialRunningCount;
  const cardsToObserve = Math.min(simShoe.length, 4 + Math.floor(rng() * 3));
  for (let i = 0; i < cardsToObserve; i += 1) {
    const card = randomDrawWithRng(simShoe, rng);
    localCount += countValue(card);
  }
  return { runningCount: localCount, cardsObserved: cardsToObserve };
}

function showBacktestModal(result) {
  if (!els.backtestModal) return;
  const netClass = result.net >= 0 ? "text-emerald-200" : "text-red-200";
  els.backtestSummaryTitle.textContent = `${result.playedRounds} played rounds, ${result.observedRounds} observed`;
  els.backtestDetails.innerHTML = `
    <div class="grid gap-3 sm:grid-cols-4">
      <div class="metric-tile"><span>Win rate</span><strong class="text-emerald-200">${result.winRate.toFixed(1)}%</strong></div>
      <div class="metric-tile"><span>Played</span><strong>${result.playedRounds}</strong></div>
      <div class="metric-tile"><span>Observed</span><strong>${result.observedRounds}</strong></div>
      <div class="metric-tile"><span>Net result</span><strong class="${netClass}">${formatMoney(result.net)}</strong></div>
    </div>

    <div class="mt-4 grid gap-3 sm:grid-cols-2">
      <section class="math-card">
        <h3>Best-case entry model</h3>
        <p>The preset removes 80 low cards in the first 20 observed rounds. The player enters only when the true count is at least +${PLAY_TRUE_COUNT_THRESHOLD}.</p>
        <p class="formula">Entry rule: play if true count >= +${PLAY_TRUE_COUNT_THRESHOLD}</p>
      </section>
      <section class="math-card">
        <h3>Money result</h3>
        <p>Base betting unit: <strong>$${BASE_BET}</strong>. Average bet during played rounds: <strong>${formatMoney(result.averageBet)}</strong>.</p>
        <p class="formula">Mean gain per played round = ${formatMoney(result.evPerPlayedRound)}</p>
      </section>
    </div>

    <div class="mt-3 grid gap-3 sm:grid-cols-2">
      <section class="math-card">
        <h3>Count movement</h3>
        <p>Starting cards: <strong>${result.startingCards}</strong>. Ending cards: <strong>${result.endingCards}</strong>.</p>
        <p>Running count: <strong>${signed(result.startingCount)}</strong> to <strong>${signed(result.endingCount)}</strong>.</p>
        <p>True count: <strong>${result.startingTrueCount.toFixed(2)}</strong> to <strong>${result.endingTrueCount.toFixed(2)}</strong>.</p>
      </section>
      <section class="math-card">
        <h3>Round distribution</h3>
        <p>Wins: <strong class="text-emerald-200">${result.wins}</strong>. Losses: <strong>${result.losses}</strong>. Pushes: <strong>${result.pushes}</strong>.</p>
        <p>Highest true count seen: <strong>${result.highestTrueCount.toFixed(2)}</strong>.</p>
        <p>Lowest true count entered: <strong>${result.lowestPlayedTrueCount.toFixed(2)}</strong>.</p>
      </section>
    </div>

    <section class="math-card mt-3">
      <h3>Strategy used</h3>
      <p>The automated player uses basic hit/stand logic plus selected Hi-Lo deviations. It also uses a simple bet spread, where each betting unit is $${BASE_BET} and the number of units increases when the true count is very high. Insurance remains excluded.</p>
      <p class="mt-2">This is a deliberately favourable demonstration scenario. It shows why card removal changes conditional probability, not a guarantee that every real shoe will be profitable.</p>
    </section>
  `;
  els.backtestModal.classList.remove("hidden");
  els.backtestModal.classList.add("flex");
}

function simulateOneStrategyRound(simShoe, initialRunningCount, rng = Math.random) {
  let localCount = initialRunningCount;
  const countedDraw = () => {
    const card = randomDrawWithRng(simShoe, rng);
    localCount += countValue(card);
    return card;
  };

  const dealer = [countedDraw()];
  const player = [countedDraw(), countedDraw()];
  const entryTrueCount = trueCountValue(localCount, simShoe.length);
  const betUnits = Math.max(1, Math.min(8, Math.floor(entryTrueCount - 1)));
  let bet = BASE_BET * betUnits;

  const choose = () => countAdjustedDecision(player, dealer[0], localCount, simShoe.length);
  if (!handInfo(player).blackjack) {
    let done = false;
    let safety = 0;
    while (!done && !handInfo(player).bust && handInfo(player).total < 21 && safety < 8) {
      const decision = choose();
      if (decision === "double" && player.length === 2) {
        bet *= 2;
        player.push(countedDraw());
        done = true;
      } else if (decision === "hit") {
        player.push(countedDraw());
      } else {
        done = true;
      }
      safety += 1;
    }
  }

  if (!handInfo(player).bust) {
    while (dealer.length < 2) dealer.push(countedDraw());
    while (dealerShouldHit(dealer)) dealer.push(countedDraw());
  }

  return { net: settlePayoff(player, dealer, bet), runningCount: localCount, bet, betUnits, entryTrueCount };
}

function countAdjustedDecision(player, dealerUp, localCount, cardsLeft) {
  const p = handInfo(player);
  const dealer = dealerUp.rank === "A" ? 11 : Math.min(rankValue(dealerUp.rank), 10);
  const tc = trueCountValue(localCount, cardsLeft);

  if (player.length === 2 && !p.soft) {
    if (p.total === 11 && dealer !== 11) return "double";
    if (p.total === 10 && dealer <= 9) return "double";
    if (p.total === 10 && dealer === 10 && tc >= 4) return "double";
    if (p.total === 9 && [3, 4, 5, 6].includes(dealer)) return "double";
  }
  if (!p.soft && p.total === 16 && dealer === 10 && tc >= 0) return "stand";
  if (!p.soft && p.total === 15 && dealer === 10 && tc >= 4) return "stand";
  if (!p.soft && p.total === 12 && dealer === 3 && tc >= 2) return "stand";
  if (!p.soft && p.total === 12 && dealer === 2 && tc >= 3) return "stand";
  return basicHitStandDecision(player, dealerUp);
}

function render() {
  renderCards();
  renderButtons();
  renderStats();
  renderDecision();
  renderTopCards();
  renderHistory();
  renderMobileWarning();
}

function renderCards() {
  els.dealerCards.innerHTML = game.dealerHand.length
    ? game.dealerHand.map((card) => cardHTML(card)).join("")
    : `<div class="play-card back"><div class="card-center">♠</div></div>`;
  const dealerInfo = handInfo(game.dealerHand);
  els.dealerTotal.textContent = game.dealerHand.length ? `Total: ${dealerInfo.bust ? "Bust " : ""}${dealerInfo.total}${dealerInfo.soft ? " soft" : ""}` : "Total: -";

  els.playerHands.innerHTML = game.playerHands.length
    ? game.playerHands
        .map((hand, idx) => {
          const info = handInfo(hand.cards);
          const active = idx === game.activeHand && game.phase === "playing" && hand.status === "active";
          return `<div class="hand-row ${active ? "active" : ""}">
            <div class="flex flex-1 items-center gap-2 overflow-hidden">${hand.cards.map((card) => cardHTML(card)).join("")}</div>
            <div class="w-24 shrink-0 text-right text-xs leading-5 text-stone-300">
              <div class="font-semibold text-stone-100">H${idx + 1}: ${info.bust ? "Bust" : info.total}${info.soft ? " soft" : ""}</div>
              <div>${hand.status}${hand.doubled ? " · double" : ""}</div>
              <div class="text-amber-200">Bet ${formatMoney(hand.bet)}</div>
            </div>
          </div>`;
        })
        .join("")
    : `<div class="hand-row"><div class="text-sm text-stone-400">No active hand. Press Deal.</div></div>`;

  const current = activeHand();
  els.playerTotal.textContent = current ? `Total: ${handInfo(current.cards).total}${handInfo(current.cards).soft ? " soft" : ""}` : "Total: -";
  els.activeHandBadge.textContent = current ? `Hand ${game.activeHand + 1}` : "Hand -";
  els.message.textContent = game.message;
}

function cardHTML(card) {
  const red = ["♥", "♦"].includes(card.suit) ? "red" : "";
  return `<div class="play-card ${red}" title="${cardLabel(card)}">
    <div class="card-rank">${card.rank}</div>
    <div class="card-center">${card.suit}</div>
    <div class="card-suit">${card.suit}</div>
  </div>`;
}

function renderButtons() {
  const inPlay = game.phase === "playing" && activeHand() && activeHand().status === "active";
  els.dealBtn.disabled = game.phase === "playing";
  els.hitBtn.disabled = !inPlay || handInfo(activeHand().cards).total >= 21;
  els.standBtn.disabled = !inPlay;
  els.doubleBtn.disabled = !canDouble(activeHand());
  els.splitBtn.disabled = !canSplit(activeHand());
}

function renderStats() {
  const decks = shoe.length / 52;
  els.runningCount.textContent = `${runningCount >= 0 ? "+" : ""}${runningCount}`;
  els.trueCount.textContent = `${trueCountValue().toFixed(2)}`;
  els.cardsLeft.textContent = `${shoe.length} left`;
  els.decksLeft.textContent = decks.toFixed(2);
  els.presetRounds.textContent = `${presetHistory.length}`;
  els.netResult.textContent = formatMoney(game.net);
}

function renderDecision() {
  const decision = computeDecision();
  if (!decision) {
    els.recommendation.textContent = "-";
    els.decisionNote.textContent = game.phase === "roundOver" ? "Round settled. Deal again." : "Deal cards to compute a score.";
    els.confidencePill.innerHTML = `<p class="text-[10px] uppercase tracking-[0.2em] text-stone-400">Confidence</p><p class="text-base font-semibold text-emerald-200">-</p>`;
    els.bustProb.textContent = "-";
    els.improveProb.textContent = "-";
    els.evScores.innerHTML = `<div class="rounded-2xl border border-white/10 bg-black/20 p-2 text-xs leading-5 text-stone-400">Scores appear during a hand.</div>`;
    return;
  }

  els.recommendation.textContent = decision.best.action;
  els.confidencePill.innerHTML = `<p class="text-[10px] uppercase tracking-[0.2em] text-stone-400">Confidence</p><p class="text-base font-semibold text-emerald-200">${decision.confidence.toFixed(0)}%</p>`;
  els.bustProb.textContent = pct(decision.next.bust);
  els.improveProb.textContent = pct(decision.next.improve);
  const tc = trueCountValue();
  els.decisionNote.textContent = tc >= 2
    ? `TC ${tc.toFixed(2)}: high-card rich shoe.`
    : `EV uses current shoe + dealer rule.`;

  const min = Math.min(...decision.actionScores.map((s) => s.ev), -1);
  const max = Math.max(...decision.actionScores.map((s) => s.ev), 1);
  els.evScores.innerHTML = decision.actionScores
    .map((score) => {
      const width = ((score.ev - min) / (max - min)) * 100;
      return `<div class="ev-row">
        <span class="font-semibold ${score.action === decision.best.action ? "text-amber-200" : ""}">${score.action}</span>
        <div class="ev-track"><div class="ev-fill" style="width:${Math.max(3, width).toFixed(1)}%"></div></div>
        <span class="text-right font-mono ${score.ev >= 0 ? "text-emerald-200" : "text-red-200"}">${score.ev.toFixed(2)}</span>
      </div>`;
    })
    .join("");
}

function renderTopCards() {
  const total = shoe.length || 1;
  els.topCards.innerHTML = topRemainingValues()
    .map((item) => {
      const impact = item.hilo > 0 ? "+RC" : item.hilo < 0 ? "-RC" : "0RC";
      return `<div class="top-card-row">
        <div class="top-card-badge">${item.value}</div>
        <div class="min-w-0">
          <div class="flex items-center justify-between gap-2 text-xs text-stone-300"><span>${item.count} cards left</span><span>${impact}</span></div>
          <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10"><div class="h-full rounded-full bg-amber-300" style="width:${((item.count / total) * 100).toFixed(1)}%"></div></div>
        </div>
        <div class="text-right text-sm font-semibold text-amber-100">${pct(item.prob)}</div>
      </div>`;
    })
    .join("");
}

function renderHistory() {
  const presetRows = presetHistory.map((row) => {
    const cards = row.cards.map(cardLabel).join(" ");
    return `<div class="history-row"><strong>Obs ${String(row.round).padStart(2, "0")}</strong><br><span class="text-stone-300">${cards}</span><br><span class="text-stone-500">Hi-Lo Δ ${row.delta >= 0 ? "+" : ""}${row.delta}</span></div>`;
  });
  const currentRows = currentLog.map((row) => `<div class="history-row border-amber-200/15"><strong>${row.label}</strong><br><span class="text-stone-300">${row.text}</span></div>`);
  els.historyList.innerHTML = [...currentRows.reverse(), ...presetRows.reverse()].join("");
}

function renderMobileWarning() {
  if (!els.phoneWarning || dismissedMobile) return;
  const isSmall = window.innerWidth < 900;
  els.phoneWarning.classList.toggle("hidden", !isSmall);
  els.phoneWarning.classList.toggle("flex", isSmall);
}

function formatMoney(value) {
  const sign = value < 0 ? "-" : "";
  return `${sign}$${Math.abs(value).toFixed(value % 1 === 0 ? 0 : 2)}`;
}

function pct(value) {
  return `${(value * 100).toFixed(1)}%`;
}

function signed(value) {
  return `${value >= 0 ? "+" : ""}${value}`;
}

function attachEvents() {
  els.dealBtn.addEventListener("click", dealRound);
  els.hitBtn.addEventListener("click", hit);
  els.standBtn.addEventListener("click", stand);
  els.doubleBtn.addEventListener("click", doubleDown);
  els.splitBtn.addEventListener("click", splitHand);
  els.resetShoeBtn.addEventListener("click", resetShoe);
  els.runStrategyBtn.addEventListener("click", runBacktest);
  els.mathBtn.addEventListener("click", () => {
    els.mathModal.classList.remove("hidden");
    els.mathModal.classList.add("flex");
  });
  els.closeMathBtn.addEventListener("click", () => {
    els.mathModal.classList.add("hidden");
    els.mathModal.classList.remove("flex");
  });
  els.mathModal.addEventListener("click", (event) => {
    if (event.target === els.mathModal) {
      els.mathModal.classList.add("hidden");
      els.mathModal.classList.remove("flex");
    }
  });
  els.closeBacktestBtn.addEventListener("click", () => {
    els.backtestModal.classList.add("hidden");
    els.backtestModal.classList.remove("flex");
  });
  els.backtestModal.addEventListener("click", (event) => {
    if (event.target === els.backtestModal) {
      els.backtestModal.classList.add("hidden");
      els.backtestModal.classList.remove("flex");
    }
  });
  els.continueMobile.addEventListener("click", () => {
    dismissedMobile = true;
    els.phoneWarning.classList.add("hidden");
    els.phoneWarning.classList.remove("flex");
  });
  window.addEventListener("resize", renderMobileWarning);
}

function init() {
  cacheElements();
  attachEvents();
  resetShoe();
}

init();
