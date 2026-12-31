# 0002: A Node and Hono server in one Docker container

Status: Accepted by Jack on 31 December 2026 (UTC).

## Context

The app runs on a computer at home, probably Windows with Docker Desktop. Two users do not need more than one process.

## Decision

- Node 26 (the long-term support line) with Hono 5. The same server serves the built app and the API.
- One container from a multi-stage `Dockerfile` based on `node:26-slim`, running as a non-root user.
- `docker compose up -d` starts everything, on port 3000, with a health check, a data volume and `restart: unless-stopped`.
- Settings come from a git-ignored `.env` file at run time. The TMDB token never goes into the image, the repository or anything sent to a phone.
- The TMDB API and image addresses are settings, so tests can point them at saved responses.

## Not chosen

A second container for a database or a proxy, and hosted services such as Firebase or Supabase. The first adds nothing for two users, and the second breaks "runs locally".

## What follows

- Hono 5 came out in December 2026, so agents read its current documentation rather than rely on memory of version 4.
- Cloud threads need extra network settings to build the image ([agentic workflow report](../research/agentic-workflow.md#cloud-thread-notes-tested-today)). Jack's computer and GitHub Actions must not need them.

Source: [architecture report](../research/r3-architecture-and-performance.md).
