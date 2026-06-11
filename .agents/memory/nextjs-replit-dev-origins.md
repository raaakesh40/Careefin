---
name: Next.js on Replit allowedDevOrigins
description: Next.js 15 warns about cross-origin requests from Replit's proxied preview domain
---

Next.js 15 detects cross-origin requests from the Replit preview proxy (*.pike.replit.dev)
and logs a warning about /_next/* resources.

**Why:** Replit serves the preview through a proxied iframe at a different origin than localhost.

**How to apply:** Add to next.config.ts:
  allowedDevOrigins: ["*.pike.replit.dev", "*.replit.dev"]
