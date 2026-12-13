import mongoose from "mongoose";

const optionSchema = new mongoose.Schema(
  {
    optionId: { type: String, required: true },
    label: { type: String, required: true, trim: true, maxlength: 80 }
  },
  { _id: false }
);

const roomSchema = new mongoose.Schema(
  {
    roomCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      index: true
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 100
    },
    hostTokenHash: {
      type: String,
      required: true,
      select: false
    },
    config: {
      pointBudget: { type: Number, default: 100, min: 10, max: 1000 },
      maxVetoes: { type: Number, default: 1, min: 0, max: 1 }
    },
    options: {
      type: [optionSchema],
      validate: {
        validator: (arr) => arr.length >= 2 && arr.length <= 10,
        message: "A room must have between 2 and 10 options."
      }
    },
    status: {
      type: String,
      enum: ["open", "resolved"],
      default: "open"
    },
    resultSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    }
  },
  { timestamps: true }
);

export const Room = mongoose.model("Room", roomSchema);
