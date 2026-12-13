import mongoose from "mongoose";

const allocationSchema = new mongoose.Schema(
  {
    optionId: { type: String, required: true },
    points: { type: Number, required: true, min: 0 }
  },
  { _id: false }
);

const ballotSchema = new mongoose.Schema(
  {
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      required: true,
      index: true
    },
    participantName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 40
    },
    voterTokenHash: {
      type: String,
      required: true
    },
    allocations: {
      type: [allocationSchema],
      required: true
    },
    vetoedOptionId: {
      type: String,
      default: null
    }
  },
  { timestamps: true }
);

// Compound unique index: blocks duplicate votes from the same voter token in a room
ballotSchema.index({ roomId: 1, voterTokenHash: 1 }, { unique: true });

export const Ballot = mongoose.model("Ballot", ballotSchema);
