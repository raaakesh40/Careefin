#!/bin/bash
set -e
# Install dependencies for both workspaces
pnpm install --frozen-lockfile
cd .migration-backup && pnpm install --frozen-lockfile && cd ..
# Push DB schemas
pnpm --filter @workspace/db run push
cd .migration-backup && pnpm --filter @workspace/career-platform run db:push && cd ..
# Rebuild API server
pnpm --filter @workspace/api-server run build
