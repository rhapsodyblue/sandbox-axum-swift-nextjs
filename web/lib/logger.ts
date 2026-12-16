import pino from "pino";

/** JSON lines to stdout, like the API. Never log tokens, cookies, passwords, or request bodies. */
export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  base: { service: "sandbox-axum-swift-nextjs-web" },
});
