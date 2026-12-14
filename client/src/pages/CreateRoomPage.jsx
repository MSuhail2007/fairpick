import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";

const BUDGET_PRESETS = [50, 100, 200];

export default function CreateRoomPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [pointBudget, setPointBudget] = useState(100);
  const [options, setOptions] = useState(["", "", ""]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function updateOption(index, value) {
    setOptions((prev) => prev.map((item, i) => (i === index ? value : item)));
  }

  function addOption() {
    if (options.length < 10) setOptions((prev) => [...prev, ""]);
  }

  function removeOption(index) {
    if (options.length > 2) {
      setOptions((prev) => prev.filter((_, i) => i !== index));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const cleanedOptions = options.map((o) => o.trim()).filter(Boolean);
    if (cleanedOptions.length < 2) {
      setError("Add at least 2 non-empty options.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await api.createRoom({
        title: title.trim(),
        pointBudget: Number(pointBudget),
        maxVetoes: 1,
        options: cleanedOptions
      });

      const code = data.room.roomCode;
      localStorage.setItem(`fairpick_host_${code}`, data.hostToken);
      navigate(`/room/${code}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card">
      <span className="eyebrow">Step 1 · Room Setup</span>
      <h1>Create a Decision Room</h1>
      <p className="muted">
        Define the decision prompt and 2 to 10 options. Each participant gets{" "}
        <strong className="tabular">{pointBudget}</strong> passion points and{" "}
        <strong>1 hard veto</strong>.
      </p>

      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="title">What are you deciding?</label>
          <input
            id="title"
            type="text"
            placeholder="e.g., Friday Team Dinner Spot"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            minLength={3}
          />
        </div>

        <div className="field">
          <div className="space-between" style={{ marginBottom: 7 }}>
            <label htmlFor="budget" style={{ marginBottom: 0 }}>
              Passion Point Budget per Person
            </label>
            <div className="row" style={{ gap: 6 }}>
              {BUDGET_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`btn btn-chip tabular ${
                    Number(pointBudget) === preset ? "active" : ""
                  }`}
                  onClick={() => setPointBudget(preset)}
                >
                  {preset} pts
                </button>
              ))}
            </div>
          </div>
          <input
            id="budget"
            type="number"
            className="tabular"
            min={10}
            max={1000}
            value={pointBudget}
            onChange={(e) => setPointBudget(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label>Options ({options.length}/10)</label>
          {options.map((opt, idx) => (
            <div key={idx} className="row" style={{ marginBottom: 10 }}>
              <span className="option-index">
                {String(idx + 1).padStart(2, "0")}
              </span>
              <input
                type="text"
                placeholder={`Option ${idx + 1}`}
                value={opt}
                onChange={(e) => updateOption(idx, e.target.value)}
              />
              {options.length > 2 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => removeOption(idx)}
                >
                  Remove
                </button>
              )}
            </div>
          ))}
          {options.length < 10 && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={addOption}
              style={{ marginTop: 4 }}
            >
              + Add Option
            </button>
          )}
        </div>

        <div className="row" style={{ marginTop: 24 }}>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
          >
            {submitting ? "Creating Room..." : "Launch Decision Room"}
          </button>
        </div>
      </form>
    </div>
  );
}
