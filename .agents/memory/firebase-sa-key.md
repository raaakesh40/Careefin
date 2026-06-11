---
name: Firebase service account key formatting
description: How to correctly store FIREBASE_SERVICE_ACCOUNT_KEY as a Replit secret
---

The Firebase service account JSON has a private key with literal newlines. When stored as a secret,
these must be escaped as `\n` (two chars) not actual newlines, or JSON.parse fails with:
"SyntaxError: Unterminated string in JSON at position N"

**Why:** The secret value is passed as a string; actual newlines break JSON.parse().

**How to apply:** Tell user to run:
  cat service-account.json | python3 -c "import json,sys; print(json.dumps(json.load(sys.stdin)))"
and paste the single-line output as the secret value.
