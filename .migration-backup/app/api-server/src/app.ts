import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { createProxyMiddleware } from "http-proxy-middleware";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

app.use(helmet());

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

// Body parsers run ONLY for /api/admin/* routes — never globally.
// If they ran globally, the proxy would receive requests with an
// already-consumed body stream and the target (Next.js) would hang.
const jsonParser = express.json({ limit: "50kb" });
const urlencodedParser = express.urlencoded({ extended: true, limit: "50kb" });
app.use("/api/admin", jsonParser, urlencodedParser);

// Express-owned routes (health + admin). The router internally mounts
// paths like /healthz and /admin/codes so the /api prefix is stripped here.
app.use("/api", router);

// Proxy ALL other requests to the Next.js career platform.
// This makes the server fully transparent for career platform routes
// regardless of which port the user's browser is hitting.
const careerPlatformUrl = process.env.CAREER_PLATFORM_URL ?? "http://localhost:3000";
app.use(
  createProxyMiddleware({
    target: careerPlatformUrl,
    changeOrigin: true,
  }),
);

export default app;
