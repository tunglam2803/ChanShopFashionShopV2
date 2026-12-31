export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

export const notFound = (req, res) => {
  res.status(404).json({ message: "Không tìm thấy API endpoint." });
};

export const errorHandler = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  const status =
    error.code === "LIMIT_FILE_SIZE"
      ? 413
      : error.name === "MulterError"
        ? 400
        : error.status >= 400 && error.status <= 599
          ? error.status
          : 500;
  const correlationId = res.get("X-Correlation-Id");
  if (status >= 500) console.error("request_failed", correlationId);
  res
    .status(status)
    .json({
      correlationId,
      message:
        error instanceof HttpError && status < 500
          ? error.message
          : status === 413
            ? "Dữ liệu quá lớn."
            : status >= 500
              ? "Không thể xử lý yêu cầu."
              : "Yêu cầu không hợp lệ.",
    });
};
