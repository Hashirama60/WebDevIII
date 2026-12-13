/**
 * Custom request logger middleware.
 * Logs timestamp, HTTP method, request URL, response status code, and duration.
 */
const logger = (req, res, next) => {
  const startTime = Date.now();
  const timestamp = new Date().toISOString();

  res.on("finish", () => {
    const durationMs = Date.now() - startTime;
    console.log(
      `[${timestamp}] ${req.method} ${req.originalUrl} - ${res.statusCode} (${durationMs}ms)`
    );
  });

  next();
};

module.exports = logger;
