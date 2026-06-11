import path from "path";
import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { createProxyMiddleware } from "http-proxy-middleware";
import healthRouter from "./routes/health";
import adminRouter from "./routes/admin";
import { logger } from "./lib/logger";

const app: Express = express();

app.use(helmet({ contentSecurityPolicy: false }));

const allowedOrigins = (process.env.CORS_ORIGIN ?? "*").split(",").map((s) => s.trim());
app.use(
  cors({
    origin: allowedOrigins.includes("*") ? "*" : (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      cb(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

// Body parsers applied ONLY to Express-owned routes, NOT globally.
// Global body parsing would consume the request stream before the proxy
// can forward it to Next.js, causing POSTs to Next.js routes to hang.
// Health routes are GET-only so they don't need body parsing.
// Only /api/admin/* needs body parsing (POST/PATCH).
const jsonParser = express.json({ limit: "50kb" });
const urlencodedParser = express.urlencoded({ extended: true, limit: "50kb" });

// Express-owned routes — mounted at specific paths only
// /api/healthz is handled here (GET only, no body parser needed)
// /api/admin/* handled here with body parsers
// All other /api/* go through to the Next.js proxy below (NO body parsing)
app.use("/api", healthRouter);
app.use("/api/admin", jsonParser, urlencodedParser, adminRouter);

const adminPortalDist = process.env.ADMIN_PORTAL_DIST ?? path.resolve(process.cwd(), "../admin-portal/dist/public");
app.use("/admin-portal", express.static(adminPortalDist));
app.get("/admin-portal/*splat", (_req, res) => {
  res.sendFile(path.join(adminPortalDist, "index.html"));
});

// Proxy everything else (including /api/onboarding/*, /api/interview/*, /auth/*, etc.)
// to the Next.js career platform
const careerPlatformUrl = process.env.CAREER_PLATFORM_URL ?? "http://localhost:3000";
app.use(
  createProxyMiddleware({
    target: careerPlatformUrl,
    changeOrigin: true,
    pathFilter: (path) => !path.startsWith("/admin-portal"),
  }),
);

export default app;
