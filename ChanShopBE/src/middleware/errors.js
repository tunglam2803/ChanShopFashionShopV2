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

  if (!error.status || error.status>=500) console.error(error);
  const status = error.status ?? 500;
  res.status(status).json({
    message: status === 500 ? "Lỗi máy chủ nội bộ." : error.message,
  });
};
