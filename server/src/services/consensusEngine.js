const round2 = (num) => Math.round(num * 100) / 100;

function computeStdDev(values, mean) {
  if (values.length === 0) return 0;
  const variance =
    values.reduce((sum, val) => sum + (val - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

/**
 * Pure consensus computation engine.
 * Formula: FairScore = Avg + 0.5 * Min - 0.25 * StdDev
 */
export function computeConsensus(options, ballots) {
  if (!Array.isArray(options) || options.length < 2) {
    throw new Error("At least 2 options are required to compute consensus.");
  }
  if (!Array.isArray(ballots) || ballots.length === 0) {
    throw new Error("At least 1 ballot is required to compute consensus.");
  }

  const n = ballots.length;
  const topChoiceCounts = new Map(options.map((o) => [o.optionId, 0]));

  // Count naive majority "top choice" votes for side-by-side comparison
  for (const ballot of ballots) {
    const scoreMap = new Map(
      ballot.allocations.map((a) => [a.optionId, a.points])
    );
    let maxPts = 0;
    for (const opt of options) {
      const pts = scoreMap.get(opt.optionId) ?? 0;
      if (pts > maxPts) maxPts = pts;
    }
    if (maxPts > 0) {
      for (const opt of options) {
        if ((scoreMap.get(opt.optionId) ?? 0) === maxPts) {
          topChoiceCounts.set(
            opt.optionId,
            (topChoiceCounts.get(opt.optionId) ?? 0) + 1
          );
        }
      }
    }
  }

  // Compute full statistical profile per option
  const stats = options.map((opt) => {
    const scores = [];
    let vetoCount = 0;

    for (const ballot of ballots) {
      const found = ballot.allocations.find((a) => a.optionId === opt.optionId);
      const pts = found ? found.points : 0;
      scores.push(pts);
      if (ballot.vetoedOptionId === opt.optionId) {
        vetoCount += 1;
      }
    }

    const totalPoints = scores.reduce((sum, s) => sum + s, 0);
    const avgPoints = totalPoints / n;
    const minPoints = Math.min(...scores);
    const maxPoints = Math.max(...scores);
    const zeroCount = scores.filter((s) => s === 0).length;
    const stdDev = computeStdDev(scores, avgPoints);
    const fairScore = avgPoints + 0.5 * minPoints - 0.25 * stdDev;

    return {
      optionId: opt.optionId,
      label: opt.label,
      totalPoints,
      avgPoints: round2(avgPoints),
      minPoints,
      maxPoints,
      stdDev: round2(stdDev),
      zeroCount,
      vetoCount,
      fairScore: round2(fairScore),
      topChoiceCount: topChoiceCounts.get(opt.optionId) ?? 0
    };
  });

  const sortByFairness = (a, b) =>
    b.fairScore - a.fairScore ||
    b.minPoints - a.minPoints ||
    a.zeroCount - b.zeroCount ||
    b.totalPoints - a.totalPoints;

  const survivors = stats.filter((s) => s.vetoCount === 0).sort(sortByFairness);
  const eliminated = stats.filter((s) => s.vetoCount > 0).sort(sortByFairness);

  // Determine naive majority winner (ignoring vetoes & intensity balance)
  const majoritySorted = [...stats].sort(
    (a, b) => b.topChoiceCount - a.topChoiceCount || b.totalPoints - a.totalPoints
  );
  const majorityWinner = majoritySorted[0];

  const isDeadlock = survivors.length === 0;
  let ranked = [];
  let winner = null;
  let summary = "";

  if (isDeadlock) {
    ranked = [...stats].sort(
      (a, b) => a.vetoCount - b.vetoCount || sortByFairness(a, b)
    );
    winner = ranked[0];
    summary = `Every option received at least one hard veto. "${winner.label}" is the least-resented fallback with ${winner.vetoCount} veto(es) and a FairScore of ${winner.fairScore}.`;
  } else {
    ranked = survivors;
    winner = ranked[0];
    summary = `"${winner.label}" won with a FairScore of ${winner.fairScore} (avg ${winner.avgPoints} pts, minimum floor ${winner.minPoints} pts, zero vetoes).`;
  }

  const differsFromFairPick = majorityWinner.optionId !== winner.optionId;
  let majorityReason = `A traditional majority vote also favored "${majorityWinner.label}".`;

  if (differsFromFairPick) {
    if (majorityWinner.vetoCount > 0 && !isDeadlock) {
      majorityReason = `A standard poll would have picked "${majorityWinner.label}" (${majorityWinner.topChoiceCount} top vote(s)), but it triggered ${majorityWinner.vetoCount} hard veto(es). FairPick protected the group from a dealbreaker.`;
    } else {
      majorityReason = `A standard poll would have picked "${majorityWinner.label}", which was more polarizing (min ${majorityWinner.minPoints} pts, spread ${majorityWinner.stdDev}). "${winner.label}" achieved stronger overall balance.`;
    }
  }

  return {
    totalBallots: n,
    isDeadlock,
    winner,
    ranked,
    eliminated: isDeadlock ? [] : eliminated,
    majorityComparison: {
      majorityWinnerId: majorityWinner.optionId,
      majorityWinnerLabel: majorityWinner.label,
      majorityVotes: majorityWinner.topChoiceCount,
      differsFromFairPick,
      reason: majorityReason
    },
    summary
  };
}
