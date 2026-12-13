export default function ResultsView({ results, budget }) {
  const {
    winner,
    ranked,
    eliminated,
    isDeadlock,
    majorityComparison,
    totalBallots,
    summary
  } = results;

  const maxFairScore = Math.max(...ranked.map((o) => o.fairScore), budget, 1);

  return (
    <div>
      {isDeadlock && (
        <div className="alert alert-warning">
          <strong>Total Deadlock Detected:</strong> Every option received at
          least one hard veto. FairPick ranked options by fewest vetoes first to
          surface the least-resented fallback.
        </div>
      )}

      <div className="card winner-card">
        <div className="space-between">
          <span className="badge badge-success">
            {isDeadlock ? "Least-Resented Fallback" : "Zero-Resentment Winner"}
          </span>
          <span className="muted">{totalBallots} ballot(s) counted</span>
        </div>
        <h1 style={{ marginTop: 12, marginBottom: 6 }}>{winner.label}</h1>
        <p className="muted" style={{ marginBottom: 0 }}>
          {summary}
        </p>
      </div>

      <div className="card">
        <h3>FairPick vs. Standard Majority Poll</h3>
        <div
          className={
            majorityComparison.differsFromFairPick
              ? "alert alert-info"
              : "muted"
          }
          style={{ marginBottom: 0 }}
        >
          {majorityComparison.reason}
        </div>
      </div>

      <div className="card">
        <h3>{isDeadlock ? "Fallback Rankings" : "Surviving Options"}</h3>
        {ranked.map((opt, idx) => {
          const widthPct = Math.max(
            4,
            Math.min(100, (opt.fairScore / maxFairScore) * 100)
          );
          return (
            <div key={opt.optionId} className="option-row">
              <div className="space-between">
                <strong>
                  #{idx + 1} {opt.label}
                </strong>
                <span className="badge">FairScore: {opt.fairScore}</span>
              </div>
              <div
                className="muted"
                style={{ fontSize: "0.85rem", marginTop: 4 }}
              >
                Avg: {opt.avgPoints} pts · Min Floor: {opt.minPoints} pts ·
                Spread (StdDev): {opt.stdDev}
                {opt.vetoCount > 0 ? ` · Vetoes: ${opt.vetoCount}` : ""}
              </div>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${widthPct}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      {eliminated.length > 0 && (
        <div className="card">
          <h3>Eliminated by Hard Veto</h3>
          {eliminated.map((opt) => (
            <div key={opt.optionId} className="option-row vetoed">
              <div className="space-between">
                <strong>{opt.label}</strong>
                <span className="badge badge-danger">
                  {opt.vetoCount} Veto{opt.vetoCount > 1 ? "es" : ""}
                </span>
              </div>
              <div
                className="muted"
                style={{ fontSize: "0.85rem", marginTop: 4 }}
              >
                Avg before veto: {opt.avgPoints} pts · Top-choice votes:{" "}
                {opt.topChoiceCount}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
