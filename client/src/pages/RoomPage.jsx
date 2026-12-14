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
    const options = room.options;
    const vetoedId = vetoedOptionId;
    const nonVetoed = options.filter(o => o.optionId !== vetoedId);
    if (nonVetoed.length === 0) return;
    const count = nonVetoed.length;
    const base = Math.floor(budget / count);
    const remainder = budget % count;
    const distributes = {};
    for (let i = 0; i < count; i++) {
      distributes[nonVetoed[i].optionId] = base + (i < remainder ? 1 : 0);
    }
    setPointsMap({ ...pointsMap, ...distributes });
  }

  function handleResetPoints() {
    setPointsMap(Object.fromEntries(room.options.map(o => [o.optionId, 0])));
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
          <div>
            <span className="code-pill">{room.roomCode}</span>
            <span
              className={`badge ${
                room.status === "resolved" ? "badge-success" : ""
              }`}
              style={{ marginLeft: 10 }}
            >
              {room.status === "resolved" ? "Resolved" : "Open for Blind Voting"}
            </span>
          </div>
          <button className="btn btn-secondary" onClick={copyShareLink}>
            {copied ? "Link Copied" : "Copy Invite Link"}
          </button>
        </div>

        <h1 style={{ marginTop: 14, marginBottom: 6 }}>{room.title}</h1>
        <p className="muted" style={{ marginBottom: 0 }}>
          {room.ballotCount} ballot(s) submitted
          {room.participants?.length > 0
            ? ` · Voted: ${room.participants.join(", ")}`
            : ""}
        </p>

        {hostToken && room.status === "open" && (
          <div
            className="space-between"
            style={{
              marginTop: 16,
              paddingTop: 16,
              borderTop: "1px solid var(--border)"
            }}
          >
            <span className="muted" style={{ fontSize: "0.875rem" }}>
              Host Controls: lock when everyone has voted.
            </span>
            <button
              className="btn btn-primary"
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
          <h2>Ballot Locked In</h2>
          <p className="muted">
            Your passion points and veto are recorded privately. Results stay
            hidden until the host locks the room.
          </p>
          <button
            className="btn btn-secondary"
            onClick={handleSwitchVoterForDemo}
          >
            Simulate Another Participant (Demo Mode)
          </button>
        </div>
      ) : (
        <form className="card" onSubmit={handleSubmitBallot}>
          <h2>Cast Your Blind Ballot</h2>

          <div className="field">
            <label htmlFor="voterName">Your Display Name</label>
            <input
              id="voterName"
              type="text"
              placeholder="e.g., Suhail"
              value={participantName}
              onChange={(e) => setParticipantName(e.target.value)}
              required
            />
          </div>

          <div className="space-between">
            <strong>Passion Points Remaining: {remaining} / {budget}</strong>
            <span className="muted" style={{ fontSize: "0.85rem" }}>
              Hard Veto Used: {vetoedOptionId ? "1 / 1" : "0 / 1"}
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleDistributeEvenly}
              style={{ marginLeft: 8 }}
            >
              Distribute Evenly
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleResetPoints}
              style={{ marginLeft: 8 }}
            >
              Reset Points
            </button>
          </div>
          <div className="budget-meter">
            <div
              className="budget-fill"
              style={{ width: `${(allocatedTotal / budget) * 100}%` }}
            />
          </div>

          {room.options.map((opt) => {
            const pts = pointsMap[opt.optionId] || 0;
            const isVetoed = vetoedOptionId === opt.optionId;

            return (
              <div
                key={opt.optionId}
                className={`option-row ${isVetoed ? "vetoed" : ""}`}
              >
                <div className="space-between">
                  <strong>{opt.label}</strong>
                  <div className="row">
                    <span className="badge">{pts} pts</span>
                    <button
                      type="button"
                      className={`btn btn-danger ${isVetoed ? "active" : ""}`}
                      style={{ padding: "5px 10px", fontSize: "0.8rem" }}
                      onClick={() => handleToggleVeto(opt.optionId)}
                    >
                      {isVetoed ? "Vetoed" : "Hard Veto"}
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
                  onChange={(e) =>
                    handlePointChange(opt.optionId, e.target.value)
                  }
                />
              </div>
            );
          })}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting || allocatedTotal === 0}
            style={{ marginTop: 8 }}
          >
            {submitting ? "Submitting..." : "Submit Private Ballot"}
          </button>
        </form>
      )}
    </div>
  );
}
