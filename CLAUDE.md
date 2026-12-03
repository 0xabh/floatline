# CLAUDE.md: Floatline

Read `PROJECT.md` fully before any change. It is the source of truth for the product, the decisions, the architecture, the fund registry, the milestones and the open verification items.

Start here: PROJECT.md §0, then milestone M0 (§14), then the verification items in §15.

Non-negotiables (details in PROJECT.md §10–§13):
1. Never commit secrets. Env vars only; `.env` is gitignored; `.env.example` has empty values. Never log keys. Tools never accept caller-supplied RPC URLs or contract addresses.
2. Never push unless `npm run check` passes (typecheck, lint, unit + e2e, fork tests when `FORK_RPC_URL` is set, build, secret scan). Never use `--no-verify`.
3. Small functions: ≤ 20 lines (30 max), one responsibility, pure by default, strict TS, no `any`, named exports, no classes unless an SDK needs one. Money math in `bigint` only.
4. Runtime deps are limited to `@modelcontextprotocol/sdk`, `viem` and `zod`. Adding one needs written justification.
5. Floatline never signs transactions or holds funds. The only key is the Safe proposer key, a delegate with no funds and no owner rights.
6. Addresses, ABIs and behaviour come only from official issuer docs or verified source, cited in PROJECT.md §8.1/§16. Never guess.
7. Any tool change updates `docs/tools/<tool>.md` and `docs/llms.txt` in the same PR.
8. Free tiers only. Ask the owner before anything that could cost money or publish (npm publish, paid plans).
9. Work milestone by milestone and stop for owner review at the end of each one. Log changed decisions in PROJECT.md §2.
