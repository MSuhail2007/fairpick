import { useEffect, useState, useCallback } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api/client";
import ResultsView from "../components/ResultsView";

function getOrCreateVoterToken(code) {
  const key = `fairpick_voter_${code}`;
  let token = localStorage.getItem(key);
  if (!token) {
    token = crypto.randomUUID();
    localStorage.setItem(key, token);
  }
  return token;
}

export default function RoomPage() {
  const { code } = useParams();
  const roomCode = code.toUpperCase();

  const [room, setRoom] = useState(null);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const [participantName, setParticipantName] = useState("");
  const [pointsMap, setPointsMap] = useState({});
  const [vetoedOptionId, setVetoedOptionId] = useState(null);
  const [hasVoted, setHasVoted] = useState(
    () => localStorage.getItem(`fairpick_voted_${roomCode}`) === "true"
  );
  const [submitting, setSubmitting] = useState(false);
  const [locking, setLocking] = useState(false);

  const hostToken = localStorage.getItem(`fairpick_host_${roomCode}`);

  const fetchRoomState = useCallback(async () => {
    try {
      const { room: fetchedRoom } = await api.getRoom(roomCode);
      setRoom(fetchedRoom);

      setPointsMap((prev) => {
        if (Object.keys(prev).length > 0) return prev;
        const init = {};
        for (const opt of fetchedRoom.options) {
          init[opt.optionId] = 0;
        }
        return init;
      });

      if (fetchedRoom.status === "resolved") {
        const resData = await api.getResults(roomCode);
        setResults(resData.results);
      }
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [roomCode]);

  useEffect(() => {
    fetchRoomState();
  }, [fetchRoomState]);

  useEffect(() => {
    if (!room || room.status === "resolved") return;
    const timer = setInterval(fetchRoomState, 5000);
    return () => clearInterval(timer);
  }, [room, fetchRoomState]);

  if (loading) return <div className="card">Loading decision room...</div>;
  if (!room) {
    return (
      <div className="card">
        <div className="alert alert-error">{error || "Room not found."}</div>
      </div>
    );
  }

  const budget = room.config.pointBudget;
  const allocatedTotal = Object.values(pointsMap).reduce((a, b) => a + b, 0);
  const remaining = budget - allocatedTotal;

  function handleDistributeEvenly() {
    const nonVetoed = room.options.filter((o) => o.optionId !== vetoedOptionId);
    if (nonVetoed.length === 0) return;
    const count = nonVetoed.length;
    const base = Math.floor(budget / count);
    const remainder = budget % count;
    const next = Object.fromEntries(room.options.map((o) => [o.optionId, 0]));
    for (let i = 0; i < count; i++) {
      next[nonVetoed[i].optionId] = base + (i < remainder ? 1 : 0);
    }
    setPointsMap(next);
  }

  function handleResetPoints() {
    setPointsMap(Object.fromEntries(room.options.map((o) => [o.optionId, 0])));
  }

  function handlePointChange(optionId, rawValue) {
    if (vetoedOptionId === optionId) return;
    const nextVal = Math.max(0, Math.min(budget, Number(rawValue) || 0));
    const otherTotal = allocatedTotal - (pointsMap[optionId] || 0);
    const clamped = Math.min(nextVal, budget - otherTotal);
    setPointsMap((prev) => ({ ...prev, [optionId]: clamped }));
  }

  function handleToggleVeto(optionId) {
    if (vetoedOptionId === optionId) {
      setVetoedOptionId(null);
    } else {
      setVetoedOptionId(optionId);
      setPointsMap((prev) => ({ ...prev, [optionId]: 0 }));
    }
  }

  async function handleSubmitBallot(e) {
    e.preventDefault();
    setError("");
    if (!participantName.trim()) {
      setError("Enter your name before submitting.");
      return;
    }
    if (allocatedTotal === 0) {
      setError("Allocate at least 1 passion point before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      const voterToken = getOrCreateVoterToken(roomCode);
      const allocations = room.options.map((o) => ({
        optionId: o.optionId,
        points: pointsMap[o.optionId] || 0
      }));

      await api.submitBallot(roomCode, {
        participantName: participantName.trim(),
        voterToken,
        allocations,
        vetoedOptionId
      });

      localStorage.setItem(`fairpick_voted_${roomCode}`, "true");
      setHasVoted(true);
      await fetchRoomState();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSwitchVoterForDemo() {
    localStorage.setItem(`fairpick_voter_${roomCode}`, crypto.randomUUID());
    localStorage.removeItem(`fairpick_voted_${roomCode}`);
    setParticipantName("");
    setVetoedOptionId(null);
    const reset = {};
    for (const opt of room.options) reset[opt.optionId] = 0;
    setPointsMap(reset);
    setHasVoted(false);
    setError("");
  }

  async function handleLockRoom() {
    setError("");
    setLocking(true);
    try {
      const data = await api.lockRoom(roomCode, hostToken);
      setResults(data.results);
      setRoom((prev) => ({ ...prev, status: "resolved" }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLocking(false);
    }
  }

  function copyShareLink() {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div>
      <div className="card">
        <div className="space-between">
          <div className="row">
            <span className="code-pill">{room.roomCode}</span>
            <span
              className={`badge ${
                room.status === "resolved" ? "badge-success" : "badge-open"
              }`}
            >
              <span className="status-dot" />
              {room.status === "resolved" ? "Resolved" : "Open for Blind Voting"}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={copyShareLink}
          >
            {copied ? "Link Copied" : "Copy Invite Link"}
          </button>
        </div>

        <h1 style={{ marginTop: 16, marginBottom: 6 }}>{room.title}</h1>
        <p className="muted tabular" style={{ marginBottom: 0, fontSize: "0.9rem" }}>
          {room.ballotCount} ballot{room.ballotCount === 1 ? "" : "s"} recorded
        </p>

        {room.participants?.length > 0 && (
          <div className="participant-list">
            {room.participants.map((name, idx) => (
              <span key={`${name}-${idx}`} className="participant-chip">
                <span className="participant-avatar">
                  {name.trim().charAt(0) || "?"}
                </span>
                {name}
              </span>
            ))}
          </div>
        )}

        {hostToken && room.status === "open" && (
          <div className="host-bar space-between">
            <div>
              <strong style={{ fontSize: "0.88rem", display: "block" }}>
                Host Controls
              </strong>
              <span className="muted" style={{ fontSize: "0.8rem" }}>
                Lock the room once everyone has submitted their blind ballot.
              </span>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleLockRoom}
              disabled={locking || room.ballotCount === 0}
            >
              {locking ? "Computing..." : "Lock & Reveal Results"}
            </button>
          </div>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {room.status === "resolved" && results ? (
        <ResultsView results={results} budget={budget} />
      ) : hasVoted ? (
        <div className="card">
          <span className="badge badge-success" style={{ marginBottom: 12 }}>
            Ballot Sealed
          </span>
          <h2>Your preferences are locked in</h2>
          <p className="muted">
            Individual point allocations and vetoes stay hidden until the host
            locks this room so nobody can game the consensus.
          </p>
          <div style={{ marginTop: 18 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleSwitchVoterForDemo}
            >
              Simulate Another Participant (Demo Mode)
            </button>
          </div>
        </div>
      ) : (
        <div className="card">
          <h2>Cast Your Blind Ballot</h2>
          <form onSubmit={handleSubmitBallot}>
            <div className="field">
              <label htmlFor="participantName">Your Name</label>
              <input
                id="participantName"
                type="text"
                placeholder="e.g., Suhail"
                value={participantName}
                onChange={(e) => setParticipantName(e.target.value)}
                required
              />
            </div>

            <div className="budget-box">
              <div className="space-between">
                <div>
                  <strong className="tabular" style={{ fontSize: "0.95rem" }}>
                    Passion Points Remaining: {remaining} / {budget}
                  </strong>
                  <div className="muted" style={{ fontSize: "0.8rem" }}>
                    Hard Veto Used: {vetoedOptionId ? "1 / 1" : "0 / 1"}
                  </div>
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleDistributeEvenly}
                  >
                    Distribute Evenly
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleResetPoints}
                  >
                    Reset Points
                  </button>
                </div>
              </div>
              <div className="budget-meter">
                <div
                  className={`budget-fill ${remaining === 0 ? "complete" : ""}`}
                  style={{ width: `${(allocatedTotal / budget) * 100}%` }}
                />
              </div>
            </div>

            {room.options.map((opt) => {
              const pts = pointsMap[opt.optionId] || 0;
              const isVetoed = vetoedOptionId === opt.optionId;
              const pct = budget > 0 ? Math.min(100, (pts / budget) * 100) : 0;

              return (
                <div
                  key={opt.optionId}
                  className={`option-row ${
                    isVetoed ? "vetoed" : pts > 0 ? "has-points" : ""
                  }`}
                >
                  <div className="space-between">
                    <strong style={{ fontSize: "1rem" }}>{opt.label}</strong>
                    <div className="row">
                      <span
                        className={`points-pill ${
                          isVetoed ? "vetoed" : pts > 0 ? "active" : ""
                        }`}
                      >
                        {isVetoed ? "VETOED" : `${pts} pts`}
                      </span>
                      <button
                        type="button"
                        className={`btn btn-danger btn-sm ${
                          isVetoed ? "active" : ""
                        }`}
                        onClick={() => handleToggleVeto(opt.optionId)}
                      >
                        {isVetoed ? "Vetoed (Undo)" : "Hard Veto"}
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    className="slider"
                    min={0}
                    max={budget}
                    value={pts}
                    disabled={isVetoed}
                    style={{ "--pct": `${pct}%` }}
                    onChange={(e) =>
                      handlePointChange(opt.optionId, e.target.value)
                    }
                  />
                </div>
              );
            })}

            <div className="row" style={{ marginTop: 22 }}>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || allocatedTotal === 0}
              >
                {submitting ? "Submitting Ballot..." : "Submit Blind Ballot"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
