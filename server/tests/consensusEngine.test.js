import { describe, it, expect } from "vitest";
import { computeConsensus } from "../src/services/consensusEngine.js";

const options = [
  { optionId: "opt_1", label: "Biryani" },
  { optionId: "opt_2", label: "Dosa" },
  { optionId: "opt_3", label: "Pizza" }
];

describe("computeConsensus", () => {
  it("eliminates vetoed options even if they lead a naive majority vote", () => {
    const ballots = [
      {
        allocations: [
          { optionId: "opt_1", points: 70 },
          { optionId: "opt_2", points: 30 },
          { optionId: "opt_3", points: 0 }
        ],
        vetoedOptionId: null
      },
      {
        allocations: [
          { optionId: "opt_1", points: 60 },
          { optionId: "opt_2", points: 40 },
          { optionId: "opt_3", points: 0 }
        ],
        vetoedOptionId: null
      },
      {
        allocations: [
          { optionId: "opt_1", points: 0 },
          { optionId: "opt_2", points: 50 },
          { optionId: "opt_3", points: 50 }
        ],
        vetoedOptionId: "opt_1"
      }
    ];

    const result = computeConsensus(options, ballots);

    expect(result.isDeadlock).toBe(false);
    expect(result.winner.optionId).toBe("opt_2");
    expect(result.eliminated.map((o) => o.optionId)).toContain("opt_1");
    expect(result.majorityComparison.majorityWinnerId).toBe("opt_1");
    expect(result.majorityComparison.differsFromFairPick).toBe(true);
  });

  it("prefers balanced consensus over a polarizing option with equal average", () => {
    const ballots = [
      {
        allocations: [
          { optionId: "opt_1", points: 50 },
          { optionId: "opt_2", points: 50 },
          { optionId: "opt_3", points: 0 }
        ],
        vetoedOptionId: null
      },
      {
        allocations: [
          { optionId: "opt_1", points: 0 },
          { optionId: "opt_2", points: 50 },
          { optionId: "opt_3", points: 50 }
        ],
        vetoedOptionId: null
      }
    ];

    const result = computeConsensus(options, ballots);
    expect(result.winner.optionId).toBe("opt_2");
    expect(result.winner.fairScore).toBe(75);
  });

  it("recovers gracefully during a total deadlock when every option is vetoed", () => {
    const ballots = [
      {
        allocations: [
          { optionId: "opt_1", points: 0 },
          { optionId: "opt_2", points: 60 },
          { optionId: "opt_3", points: 40 }
        ],
        vetoedOptionId: "opt_1"
      },
      {
        allocations: [
          { optionId: "opt_1", points: 70 },
          { optionId: "opt_2", points: 0 },
          { optionId: "opt_3", points: 30 }
        ],
        vetoedOptionId: "opt_2"
      },
      {
        allocations: [
          { optionId: "opt_1", points: 0 },
          { optionId: "opt_2", points: 80 },
          { optionId: "opt_3", points: 0 }
        ],
        vetoedOptionId: "opt_3"
      }
    ];

    const result = computeConsensus(options, ballots);

    expect(result.isDeadlock).toBe(true);
    expect(result.ranked).toHaveLength(3);
    expect(result.winner.optionId).toBe("opt_2");
  });
});
