---
name: Express proxy body parser gotcha
description: Applying express.json() globally breaks http-proxy-middleware — POST bodies are consumed before the proxy can forward them, causing Next.js route handlers to hang indefinitely.
---

## Rule
Never apply `express.json()` or `express.urlencoded()` globally when `http-proxy-middleware` is also present. Apply body parsers only to Express-owned route prefixes.

## Why
When `express.json()` runs globally, it consumes the request body stream for ALL POST requests — including those that should be proxied. The proxy then forwards an empty body. The target server (Next.js) calls `request.json()` and hangs waiting for body data that never arrives. On mobile, this causes timeouts (8–28 seconds) and the browser aborts the connection.

## How to apply
```js
// WRONG — body parser runs for proxied routes too:
app.use(express.json());
app.use("/api", router);
app.use(createProxyMiddleware({ target: "http://localhost:3000" }));

// CORRECT — body parsers only on Express-owned routes:
app.use("/api/admin", express.json(), express.urlencoded({ extended: true }));
app.use("/api", healthRouter);          // GET only, no body needed
app.use("/api/admin", adminRouter);     // body already parsed above
app.use(createProxyMiddleware({ target: "http://localhost:3000" })); // raw body forwarded
```

## Context
This project has two Express servers (port 5000 and port 8080) both proxying to Next.js at port 3000. Both need this fix applied. The symptom is: POST works fine via curl to localhost:3000 (direct Next.js) but times out or returns HTML 404 when going through the Express proxy.
