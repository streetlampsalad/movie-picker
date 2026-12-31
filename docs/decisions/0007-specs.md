# 0007: Specs written with OpenSpec

Status: Accepted by Jack on 31 December 2026 (UTC).

## Context

The project uses spec driven design, and agents need specs they can check.

## Decision

- [OpenSpec](https://github.com/Fission-AI/OpenSpec), with everything under `openspec/`. `specs/` describes what is built; each change in progress has its own folder under `changes/`.
- A requirement is a `SHALL` sentence with at least one scenario.
- `openspec validate --all --strict --no-interactive` must pass.
- Jack approves any change to how the app behaves.
- Every scenario in `openspec/specs/` has a test with the same name. Scenarios only a person can check go on a short exceptions list.
- The pull request that finishes a change also archives it.

## Not chosen

| Option | Why not |
| --- | --- |
| Spec Kit | More phases, more Markdown and a Python toolchain |
| Kiro | Tied to its own tooling |
| Plain Markdown | Nothing checks it |

## What follows

The plan document stays the task list, and no separate issue tracker is used.

Source: [agentic workflow report](../research/agentic-workflow.md#how-specs-are-written-and-tracked).
