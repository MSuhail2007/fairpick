export class AppError extends Error {
  constructor(message, statusCode = 400, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`
  });
}

export function errorHandler(err, req, res, next) {
  // Malformed JSON body (body-parser throws with type === "entity.parse.failed")
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({
      error: "Invalid JSON in request body"
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {})
    });
  }

  // MongoDB duplicate key error (e.g., duplicate ballot submission)
  if (err?.code === 11000) {
    return res.status(409).json({
      error: "Duplicate record detected. You have already submitted a ballot in this room."
    });
  }

  // Mongoose schema validation error
  if (err?.name === "ValidationError") {
    return res.status(400).json({
      error: "Database validation failed",
      details: Object.values(err.errors).map((e) => e.message)
    });
  }

  console.error("Unhandled server error:", err);
  return res.status(500).json({
    error: "Internal server error"
  });
}
