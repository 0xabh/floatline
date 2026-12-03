# Floatline: project handoff

> A non-custodial operations layer that lets AI agents manage a treasury's tokenised T-bill positions: check, quote, prepare, propose, verify and report. Floatline never signs and never holds funds.

| | |
|---|---|
| Owner | Abhishek Yadav (GitHub `0xabh`) |
| Repo | `github.com/0xabh/floatline` (public, MIT). Created 2026-12-04 (M0). |
| Package | `@0xabh/floatline` (scoped under the owner's npm account; the unscoped name `floatline` was also unclaimed on 2026-12-04) |
| Status | Design approved 2026-12-04. M0 (repository skeleton) done 2026-12-04, awaiting owner review. |
| This file | The single source of truth. `CLAUDE.md` holds only the rules and a pointer here. |

---

## 0. Read this first (Claude Code)

1. Read this whole file before acting. Then read `CLAUDE.md`.
2. The owner works in **checkpoints**: finish one milestone (§14), show the result, and stop for review.
3. Start with **M0**, then **M1**. M1 opens with the verification items in §15. Several contract interfaces aren't confirmed yet. Don't guess any ABI, address or function name: confirm it from the issuer's official docs or verified onchain source, and record the source in §8.1 and §16.
4. Never push unless the gate in §11 passes. Never commit secrets (§12).
5. When you change a decision, append it to the decisions log (§2) with the date.

---

## 1. One-paragraph summary

Treasuries (DAOs, foundations, protocols, crypto-native companies) increasingly park idle USDC in tokenised T-bill funds such as USDY, OUSG, USTB and USYC. Each fund has its own compliance model, NAV interface, subscribe/redeem contract, rate limits and liquidity. AI agents are starting to run treasury operations, but they can't safely operate these funds today. They don't know the issuer-specific encoding and hidden constraints, and nobody will give an agent unbounded signing authority. Floatline gives any agent one interface (MCP server, TypeScript library and CLI) to **observe** positions and fund state, **check** eligibility and instant liquidity, **quote** and **plan** within a written treasury policy, **prepare and simulate** unsigned transactions, **propose** them to the treasury's Safe for owners to sign, then **verify** the result and **report**. Authority stays with the treasury's signers (v1) or with onchain-enforced permissions (v2, Zodiac Roles).

---

## 2. Decisions log

| Date | Decision |
|---|---|
| 2026-12-03 | Language TypeScript (Node 22, ESM, strict). Ethereum mainnet first. |
| 2026-12-03 | Owner rules adopted: public repo on `0xabh`; no secrets anywhere; test before every push; small concise functions; near-zero cost; a handoff doc for Claude Code. |
| 2026-12-04 | Earlier concept (NAVkit, a read-only NAV/supply MCP plus a benchmark) dropped. Read-only RWA data for agents already exists (RWA.xyz, Securitize, DefiLlama MCPs; Chainstack rwa-sdk; §4). |
| 2026-12-04 | Build as a genuine product for real treasuries and agent builders, not as a portfolio or interview piece. |
| 2026-12-04 | **Direction A approved:** a non-custodial agent operations layer for tokenised T-bill funds. |
| 2026-12-04 | **Authority mode for v1: Safe proposer.** The agent proposes and Safe owners sign. Zodiac Roles policy compilation is v2. |
| 2026-12-04 | **v1 ships locally:** TS library, stdio MCP server and CLI. The hosted remote endpoint is v1.1. |
| 2026-12-04 | Working name "Purser" chosen, then dropped the same day: an obscure nautical word that tells treasury leads and developers nothing about the job. |
| 2026-12-04 | "Mandate" rejected: at least two crypto agent-treasury projects already use it. |
| 2026-12-04 | **Name: Floatline.** "Float" is treasury language for operating cash; the policy's operating floor is the "line". Idle cash above the line goes into T-bill funds and comes back when the float drops below it. Package `@0xabh/floatline`; repo `0xabh/floatline`; CLI command `floatline`; MCP resources `floatline://…`. No clashing crypto, fintech or treasury project found on 2026-12-04. |
| 2026-12-04 | **Runtime: Node 24** (owner choice; replaces Node 22 from 2026-12-03). `.nvmrc` = 24, `engines` `>=24`, `engine-strict`. `scripts/*.ts` run with Node's built-in type stripping (no tsx); the build is plain `tsc -p tsconfig.build.json` to `dist/` (no bundler). |
| 2026-12-04 | **TypeScript pinned to 6.0.3**, not 7.x: typescript-eslint 8.74 (latest) supports TypeScript `<6.1`, and the type-aware lint rules enforce the no-`any` rule. Move to 7.x when typescript-eslint supports it. Dev dependencies are pinned to exact versions. |
| 2026-12-04 | Repo bootstrap: a seed commit on `main` (handoff docs, LICENSE, README, `.gitignore`), then the M0 skeleton via PR so CI gates it. |
| 2026-12-04 | `main` protection: PR required with 0 approvals (solo maintainer); required checks `check` and `gitleaks`, branch up to date; enforced for admins; linear history; no force-push or deletion. Squash-merge is the only merge method. |
| 2026-12-04 | Commits use the GitHub noreply email (repo-local git config). |
| 2026-12-04 | Pre-push hook is committed at `.githooks/pre-push` and enabled by the `prepare` script (`core.hooksPath`); no husky. It runs `npm run check`, then `gitleaks git` if installed. gitleaks is installed locally via Homebrew. |
| 2026-12-04 | Hardening: GitHub Actions pinned to commit SHAs; `package.json` `"private": true` until M7; Dependabot weekly for npm and GitHub Actions. Workflow token permissions stay at GitHub's default (owner choice). |
| 2026-12-04 | `scripts/check-secrets.ts` flags a bare 64-hex string only near a key-like word (`key`, `private`, `secret`, `signer`, `mnemonic`, `pk`), because tx hashes, safeTxHashes and storage slots share that shape. gitleaks (default rules) runs alongside it. |
| 2026-12-04 | Runtime dependencies (`@modelcontextprotocol/sdk`, `viem`, `zod`) are added in the milestone that first uses them, not in M0. Prettier doesn't format `PROJECT.md` or `CLAUDE.md`. |

---

## 3. The problem from first principles

### 3.1 Primitives
- A tokenised T-bill fund is an ERC-20. Its **NAV per token** is the USD value of one share; **supply** is the number of shares outstanding. Treasury value in a fund = balance × NAV.
- Moving cash in or out means **subscribe** (stablecoin → fund token) or **redeem** (fund token → stablecoin). Both run through issuer contracts with **eligibility** rules (allowlist, blocklist, KYC registry, entitlements) and **constraints** (minimums, per-user and global rate limits, available liquidity).
- An **AI agent** is an LLM in a loop of tool calls. It's good at judgement and explanation, bad at exact encoding and hidden constraints, and has no memory between runs.
- Any treasury action is a loop: **observe → decide → prepare → authorise → execute → verify → report.**

### 3.2 Three roles in every action

| Role | Who | Holds |
|---|---|---|
| Principal | The treasury, a Safe | The money, and its eligibility with each issuer |
| Authority | Safe owners (v1), or a DAO-voted onchain permission policy (v2) | The right to move money |
| Operator | An AI agent | Judgement and time; never unbounded authority |

Floatline serves the operator on behalf of the principal and never takes the authority.

### 3.3 Five whys: why agents can't do this today
1. **Why can't an agent park idle treasury USDC in T-bill funds?** It doesn't reliably know which contract to call, with what arguments, or whether the call will succeed.
2. **Why not?** Every issuer differs. Five NAV interfaces, five compliance models (normalised by Chainstack's rwa-sdk), different subscribe/redeem contracts, decimals of 6 or 18, and rate limits that revert "very small or unusually large" transactions (Ondo).
3. **Why can't it just try and see?** Subscribe and redeem move real money. Some failures don't revert; for example, a redemption sized wrong for today's liquidity leaves the treasury short.
4. **Why not give the agent a key with limits in its own code?** Limits in the agent's code are only as trustworthy as the agent. Treasuries don't give an agent unbounded authority over large positions.
5. **Why does that block adoption entirely?** Without deterministic preparation and **authority enforced outside the agent**, no responsible treasury lets an agent near the money. So today the operation is manual.

**Root cause:** issuer heterogeneity plus no safe authority model for agents. **Floatline's answer:** deterministic observe/prepare/verify per issuer, policy-checked planning, and authority left to Safe signers (v1) or onchain roles (v2).

### 3.4 Five whys: why each core design choice

| Choice | Why chain |
|---|---|
| Never sign or custody | Custody brings legal, security and trust burdens → treasuries already trust Safe and their signers → reuse that → Floatline stays a tool, not a counterparty. |
| Safe proposer for v1 | The agent needs a way to put a transaction in front of signers → Safe proposers can propose but not sign → it needs zero onchain setup from the treasury → fastest path to real use. |
| Zodiac Roles for v2 | Routine actions shouldn't need humans every time → limits must be enforced by contracts, not the agent → Roles scopes functions and parameters per address → already used by karpatkey for the ENS Endowment. |
| Pure `plan` against a written policy | Agents decide inconsistently → a written policy makes decisions reviewable → a pure function makes them reproducible and testable. |
| Simulate everything before proposing | Signers need confidence → simulation shows exact balance changes or the exact revert reason → signers approve facts, not prose. |
| Pin every read to a block | Answers must be auditable → auditable means reproducible → reproducible means fixed state. |
| Structured errors with a `hint` | Error text is a prompt to the agent → a vague prompt causes a wrong branch → the hint names the next valid action. |

---

## 4. Research: market, competitors, gap (verified 2026-12-03/04)

### 4.1 Market
- **Size:** Chainalysis puts tokenised US Treasuries at $15.42B, up from $6.86B a year earlier (+125%). In May 2026 there were 62,948 holders across about $16.16B, an average position above $250K. This is a market of a few high-value, institutional users.
- **DAO treasuries:**
  - Arbitrum DAO's STEP programme totals 85M ARB in RWAs. Steakhouse Financial was selected by vote as programme manager.
  - Delegates asked for a performance report on each provider before the next allocation.
- **Lending against RWAs:**
  - Aave Horizon accepts USTB, USCC, USYC, JTRSY, JAAA and VBILL as collateral, valued with Chainlink NAVLink.
  - LlamaRisk built its RWA risk framework with bounded NAV feeds.
- **Agent treasury is an emerging pattern:**
  - Eco describes agents sweeping idle funds to yield venues.
  - Polygon's agent yield-sweep guide uses only Aave and Morpho, and doesn't cover KYC, allowlists, NAV or redemption limits.
  - GBLIN parks agent USDC in a cbBTC/WETH index.
  - Stripe ships "Treasury for agents" MCP tools (fiat and USDC within Stripe).

### 4.2 What already exists (and so Floatline does not rebuild)

| Tool | What it does | Why it isn't Floatline |
|---|---|---|
| RWA.xyz API + MCP (`mcp.rwa.xyz`, OAuth, paid tiers) | Issuer-contributed market data for 400+ assets | Read-only, indexed (lags chain state), no eligibility, no actions |
| Securitize MCP | Lists and searches Securitize assets (e.g. BUIDL, ACRED) | One platform, read-only |
| DefiLlama MCP (official) | TVL, yields, stablecoins, flows | Coarse TVL-level data; no fund operations |
| Chainstack `rwa-sdk` (Python, MIT) | Onchain NAV + `can_transfer()` across 5 compliance models | Read-only; Python library, not an agent interface; no rails, limits or liquidity |
| Chainlink SmartData / NAVLink, RedStone | NAV delivered onchain to contracts | For contracts, not agents; no operations |
| Ondo API (GM) | Mint/redeem attestations for Ondo Global Markets | One issuer; tokenised equities API |
| Agent-treasury MCPs (HiveBank, GBLIN, FortFi), Polygon Agent CLI | Agent wallets that sweep to DeFi | No tokenised T-bills, no issuer compliance, no policy-bounded authority |

### 4.3 The gap Floatline fills
No tool lets an agent **operate** tokenised T-bill positions across issuers with:
1. an eligibility check,
2. live instant-redemption capacity and limits,
3. policy-checked plans,
4. simulated, unsigned transactions handed to existing treasury authority (Safe), and
5. verification and reporting.

The v2 differentiator is compiling a treasury's written policy into a Zodiac Roles permission set, so the agent's authority is enforced onchain. That wasn't found in any existing tool.

### 4.4 Honest constraints
- The treasury must already be onboarded (KYC, investment agreement) with each issuer. Floatline cannot onboard anyone.
- The user base is small but high-value, B2B and institutional.
- Testing real flows needs allowlisted addresses. Use a mainnet fork and impersonate existing allowlisted holders (§11).
- Not investment advice. `plan` only applies the treasury's own written policy.

---

## 5. Who uses it

| User | Job to be done | Surfaces | v1 authority mode |
|---|---|---|---|
| DAO / foundation ops agent (or its human ops lead) | Weekly sweep of idle USDC within policy; cover upcoming payments; publish treasury reports | MCP (Claude/ChatGPT), CLI on cron | Safe proposer |
| Professional treasury managers (Steakhouse- or karpatkey-style) | Run the same operations across many client Safes; reporting for delegates | Library, CLI | Safe proposer; v2 Roles |
| Crypto-native companies and protocols with onboarded entities | Keep an operating float, park the rest in T-bill tokens, redeem on demand | MCP, library | Safe proposer |
| Agent builders | Make tokenised T-bills a sweep venue for agent treasuries owned by eligible entities | Library, MCP | Safe proposer / v2 Roles |
| Risk teams, curators, auditors | Monitor NAV freshness, redemption capacity and flows; verify reports | Read-only tools | None needed |

**Non-goals:** custody, signing, KYC/onboarding, investment advice, non-EVM chains in v1, retail UX.

---

## 6. How agents use Floatline

### 6.1 Integration surfaces (one core, four doors)

| Surface | For | Shape |
|---|---|---|
| MCP server, stdio (v1) / Streamable HTTP (v1.1) | Any MCP host: Claude Desktop/Code, ChatGPT, Cursor, custom agents | Tools, resources (`floatline://funds`, `floatline://policy`), prompts (`weekly_sweep`, `cover_payment`, `treasury_report`) |
| TypeScript library | Agents and backends in code (Vercel AI SDK, LangGraph, custom) | `import { getPositions, plan, prepare, propose } from "@0xabh/floatline"` |
| CLI with `--json` | Cron, scripts, CI | `floatline plan --policy policy.json --json` |
| `llms.txt` + markdown docs | Coding agents integrating Floatline | One page per tool, fund, concept and error |

### 6.2 Tool surface (grouped by the loop)

Every response uses the envelope `{ block_number, block_timestamp, data, sources[], warnings[] }`. `sources` lists each contract and method read.

| Stage | Tool | Input | Output (`data`) |
|---|---|---|---|
| Observe | `list_funds` | `{}` | Supported funds: rails, compliance model, NAV method, constraints, doc link |
| Observe | `get_positions` | `{ safe }` | Per fund: balance, NAV, USD value; USDC balance; total |
| Observe | `get_fund_state` | `{ fund }` | NAV, NAV timestamp, `nav_age_s`, `nav_is_stale` (policy threshold), supply |
| Observe | `get_liquidity` | `{ fund, address? }` | Instant-redemption capacity now; per-user and global limits; minimums |
| Observe | `check_eligibility` | `{ fund, address }` | `{ eligible, model, reason }` |
| Decide | `quote` | `{ action: subscribe or redeem, fund, amount, from }` | Expected out, NAV used, fees, and each check (eligibility, limits, liquidity, policy) with pass/fail |
| Decide | `plan` | `{ policy }` | Ordered `actions[]` with a reason for each, or `noop` with an explanation. Pure. |
| Prepare | `prepare` | `{ actions, policy }` | Unsigned `calls[]` (approve + subscribe/redeem), a MultiSend-encoded batch, the simulation result (balance deltas or revert reason), and `quote_id` |
| Hand-off | `propose_to_safe` | `{ prepared_id }` | `safe_tx_hash` and the Safe UI link. Proposer key from env (§9.6). |
| Verify | `verify_execution` | `{ tx_hash, quote_id }` | Actual vs quoted deltas, deviations flagged |
| Report | `get_report` | `{ safe, from, to }` | Flows, yield accrued per fund, NAV history, policy breaches |

**Invariants**, enforced in code with tests for each:
- Recipients of subscribe and redeem must equal `policy.safe`.
- `prepare` re-validates the policy, so an agent can't skip `plan`.
- `prepare` refuses to output a batch whose simulation reverts or whose deltas deviate from the quote beyond `policy.slippageBps`.
- No tool accepts an RPC URL or a contract address from the caller. Addresses come only from the fund registry.

### 6.3 Example: weekly sweep by a DAO ops agent

```mermaid
sequenceDiagram
  participant A as Agent
  participant P as Floatline
  participant C as Ethereum (RPC)
  participant S as Safe Tx Service
  participant O as Safe owners
  A->>P: get_positions(safe)
  P->>C: multicall reads @ block N
  P-->>A: USDC 5.1M idle, USTB 3.0M
  A->>P: plan(policy)
  P-->>A: subscribe USDY 1.6M, subscribe USTB 1.5M (reasons)
  A->>P: quote x2, check_eligibility x2
  P-->>A: all checks pass
  A->>P: prepare(actions, policy)
  P->>C: eth_simulateV1 (from = Safe)
  P-->>A: batch + simulation: success, deltas
  A->>P: propose_to_safe(prepared_id)
  P->>S: POST proposal signed by delegate key
  S-->>O: pending tx with summary
  O->>C: sign + execute
  A->>P: verify_execution(tx, quote_id)
  P-->>A: within 0.01% of quote
  A->>P: get_report(safe, week)
```

Covering a payment is the same loop in reverse; `get_liquidity` decides whether the instant rail can cover it today. Read-only risk agents use only Observe and Report.

### 6.4 Authority modes

| Mode | Version | How |
|---|---|---|
| Human in the loop | v1 | `prepare` output is signed by a person in their wallet |
| **Safe proposer** | **v1 (default)** | The agent's key is a Safe delegate/proposer. Proposers can propose but not sign; owners sign and execute. |
| Bounded autonomy | v2 | Floatline compiles `policy.json` into a Zodiac Roles v2 permission set (targets, selectors, parameter conditions such as recipient = Safe, amount caps). The DAO reviews and votes on it once; the agent then executes only within onchain-enforced limits. |

---

## 7. Architecture

### 7.1 Components

```mermaid
flowchart LR
  subgraph Doors
    MCP[mcp/server.ts stdio]
    CLI[cli/main.ts]
    LIB[index.ts library API]
  end
  MCP --> APP
  CLI --> APP
  LIB --> APP
  subgraph APP[application layer: one function per tool]
    OBS[observe] --> CORE
    QUO[quote] --> CORE
    PLN[plan - pure] --> POL
    PRE[prepare] --> SIM
    PRO[propose] --> SAFE
    VER[verify / report] --> CORE
  end
  CORE[chain reader: viem, multicall, pinned block] --> RPC[(RPC)]
  QUO --> FUNDS
  OBS --> FUNDS
  PRE --> FUNDS
  FUNDS[funds registry: Record FundKey to FundAdapter]
  POL[policy: zod schema + validators]
  SIM[simulator: eth_simulateV1 or anvil fork]
  SAFE[safe: EIP-712 safeTxHash, MultiSend, tx-service client]
  SIM --> RPC
  SAFE --> TXS[(Safe Transaction Service)]
```

Layering rule: doors → application → domain (funds, policy, plan) → infrastructure (chain, simulator, safe). Dependencies point inward only. Domain code is pure, with no I/O.

### 7.2 Request lifecycle (any door)
1. Parse input with zod. On failure, return `INVALID_INPUT` with a hint.
2. Resolve the fund adapter(s) from the registry.
3. Read state at a pinned block (multicall).
4. Run pure domain logic: normalise, check, quote, plan.
5. For prepare: encode calls → simulate → compare to the quote.
6. Return the envelope. Errors are `{ code, message, hint, retryable }`.

### 7.3 `plan` algorithm (pure, deterministic)

Inputs: positions, fund states, liquidity, policy. Output: actions with reasons.
1. `excess = usdc - policy.operatingFloorUsd`.
2. If `excess > 0`: iterate `policy.allowedFunds` in listed order. For each fund that is eligible, has fresh NAV and has a subscribe rail:
   - `cap = maxAllocationPct[fund] × totalTreasuryUsd - currentFundUsd`
   - `amt = min(excess, cap, policy.maxTxUsd)`
   - skip if below the issuer minimum
   - append a subscribe and reduce `excess`
3. If `excess < 0` (shortfall): iterate allowed funds in reverse order. For each fund with instant liquidity:
   - `amt = min(-excess, position, liquidity, limits, maxTxUsd)`
   - append a redeem
   - if the shortfall can't be covered, return the actions plus a `SHORTFALL_UNCOVERED` warning
4. Never produce an action that violates the policy. Every action carries a `reason` string.

---

## 8. Specification

### 8.1 Fund registry (Ethereum mainnet, chain id 1)

Settlement asset for all v1 rails: USDC.

| Fund | Token | NAV source | Compliance | Subscribe rail | Redeem rail | v1 status |
|---|---|---|---|---|---|---|
| USDY (Ondo) | `0x96F6eF951840721AdBF46Ac996b59E0235CB985C` | USDYOracleWrapper `0x87b126e5518b6a1Bb8465779b4607C45C643DF90` (official price entry point) | Blocklist `0xd8c8174691d936E2C80114EC449037b13421B0a8` | USDY_InstantManager `0xa42613C243b67BF6194Ac327795b926B4b491f15` `subscribe` (selector `0x22d4a175`) | same manager, `redeem` (selector `0xd8780161`) | Full; verify ABIs (§15) |
| OUSG (Ondo) | `0x1B19C19393e2d034D8Ff31ff34c81252FcBbee92` | OndoOracle `0x9Cad45a8BF0Ed41Ff33074449B357C7a1fAb4094` `getAssetPrice(address)`, 18 dp | OndoIDRegistry `0xcf6958D69d535FD03BD6Df3F4fe6CDcd127D97df` | OUSG_InstantManager `0x93358db73B6cd4b98D89c8F5f230E81a95c2643a` | same manager | Full; verify ABIs (§15) |
| USTB (Superstate) | `0x43415eB6ff9DB7E26A15b704e7A3eDCe97d31C4e` | Superstate USTB Continuous Price Oracle `0xe4fa682f94610ccd170680cc3b045d77d9e528a8`. Chainlink USTB oracle `0x289B5036cd942e619E1Ee48670F98d214E745AAC` for cross-check. | AllowlistV3 `0x02f1fa8b196d21c7b733eb2700b825611d8a38e5`, AllowlistV4 `0xBcBC2b4FB2AbE1C598C9ea91E0b03338e4728D1f` (which one is active: §15) | `subscribe` on the token (approve USDC first); preview `calculateSuperstateTokenOut`; official docs state no subscription limits; fees 0 | RedemptionIdle `0x4c21b7577c8fe8b0b0669165ee7c8f67fa1454cf` `redeem` (approve USTB first); reverts if USDC liquidity is short; preview `calculateUstbIn` | Full; verify ABIs |
| USYC (Circle) | `0x136471a34f6ef19fE571EFFC1CA711fdb8E49f2b` | Oracle `0x74f2199AEb743f68f05943e5715A33EaF2b61f53` (Chainlink `latestRoundData` + `decimals`) | Entitlements `0x902D906b8d988092213bE799B18Bd2cbd64F808C` | Teller (USDC) `0xeE35F963BFC71b51eC95147f26c030D674ea30e6`. Mechanics are **not documented** on Circle's contracts page. | Teller | Read-only until Teller ABI and entitlement rules are verified |
| BUIDL (BlackRock / Securitize) | `0x7712c34205737192402172409a8F7ccef8aA2AEc` | Fixed $1.00 by fund design (no onchain NAV feed read) | DS Protocol pre-transfer check | n/a | Redemption path not verified | Read-only |

Notes:
- Token decimals are always read onchain. The registry stores expected values only so `verify` can detect drift.
- USDY price-source conflict: Ondo's addresses page names USDYOracleWrapper as the price entry point, while the InstantManager guide says the USDY price is published by `RWADynamicOracle`. Resolve in M1 (§15 item 1).
- USYC oracle: an older cached Circle page listed `0x4c48bcb2…`. The live page lists `0x74f2199A…`, matching the reviewed constants in `tradingstrategy-ai/web3-ethereum-defi`. Use the live value.
- Legacy USDY oracle `RWADynamicOracle 0xa0219aa5…` was used by older integrations. Keep it as a documented reference only.

### 8.2 Fund adapter contract (data + small functions; no classes)

```ts
export type FundKey = "USDY" | "OUSG" | "USTB" | "USYC" | "BUIDL";

export type FundAdapter = Readonly<{
  key: FundKey;
  token: Address;
  settlement: Address;                 // USDC
  expectedDecimals: number;
  compliance: ComplianceModel;         // "blocklist" | "id_registry" | "allowlist" | "entitlements" | "ds_protocol"
  readNav: (r: Reader, block: bigint) => Promise<Nav>;
  checkEligibility: (r: Reader, who: Address, block: bigint) => Promise<Eligibility>;
  readLimits?: (r: Reader, who: Address, block: bigint) => Promise<Limits>;
  readLiquidity?: (r: Reader, block: bigint) => Promise<Amount>;
  buildSubscribe?: (p: RailParams) => readonly Call[];   // includes approve
  buildRedeem?: (p: RailParams) => readonly Call[];      // includes approve
  previewSubscribe?: (r: Reader, p: RailParams, block: bigint) => Promise<Amount>;
  previewRedeem?: (r: Reader, p: RailParams, block: bigint) => Promise<Amount>;
}>;

export const FUNDS: Readonly<Record<FundKey, FundAdapter>> = { /* one file per fund in src/funds/ */ };
```

A fund with no `buildSubscribe` or `buildRedeem` is read-only. Tools must say so in the error hint, not fail generically.

### 8.3 Policy schema (`policy.json`, validated with zod)

```json
{
  "version": 1,
  "chainId": 1,
  "safe": "0xYourSafe",
  "operatingFloorUsd": "2000000",
  "allowedFunds": ["USDY", "USTB"],
  "maxAllocationPct": { "USDY": 40, "USTB": 40 },
  "maxTxUsd": "2000000",
  "navMaxAgeHours": 36,
  "slippageBps": 5,
  "recipients": "safe_only"
}
```

Rules:
- `recipients` is fixed to `safe_only` in v1.
- Unknown keys are rejected.
- Amounts are decimal strings, never floats. Internally all math is `bigint` in token base units.

### 8.4 Error codes
- `INVALID_INPUT`
- `FUND_UNSUPPORTED`
- `FUND_READ_ONLY`
- `NOT_ELIGIBLE`
- `NAV_STALE`
- `NAV_UNAVAILABLE`
- `LIMIT_EXCEEDED`
- `BELOW_MINIMUM`
- `INSUFFICIENT_LIQUIDITY`
- `POLICY_VIOLATION`
- `SIMULATION_REVERTED`
- `QUOTE_DEVIATION`
- `SHORTFALL_UNCOVERED` (warning)
- `RPC_ERROR`
- `SAFE_SERVICE_ERROR`
- `PROPOSER_NOT_DELEGATE`

Each code has a page in `docs/errors.md` explaining its cause and the next valid action.

### 8.5 Simulation
- Primary backend: `eth_simulateV1` with `from = policy.safe`, sequential calls (approve → subscribe/redeem) and transfer tracing, which yields ERC-20 deltas. Availability on the chosen RPC must be confirmed in M3 (§15).
- Fallback and test backend: an anvil fork (Foundry) at the pinned block, impersonating the Safe.
- Pass criteria: no revert, and the measured deltas are within `slippageBps` of the quote.

### 8.6 Safe proposal (v1 authority)
1. Batch calls via MultiSendCallOnly (`operation = DELEGATECALL`). Read the address for the Safe's version from `safe-deployments`; don't hardcode it from memory (§15).
2. Read the Safe nonce, preferring the Transaction Service's next nonce so we don't collide with queued transactions.
3. Compute `safeTxHash` with EIP-712 using viem.
4. Sign the hash with the **proposer key** (env `PROPOSER_PRIVATE_KEY`). It must be a registered delegate/proposer of the Safe and hold no funds and no owner rights.
5. POST to the Safe Transaction Service. Base URL, API-key requirement and endpoint shape are verified in M4 (§15).
6. Return `safe_tx_hash` and the Safe UI link.
7. If the key isn't a delegate, return `PROPOSER_NOT_DELEGATE` with a hint on how owners add one.

---

## 9. Repository layout and stack

### 9.1 Layout (single package)

```
floatline/
  src/
    index.ts                 # public library API (named exports only)
    funds/{usdy,ousg,ustb,usyc,buidl}.ts, funds/index.ts
    domain/{positions,quote,plan,checks,report,units}.ts   # pure
    policy/{schema,validate}.ts
    chain/{reader,multicall,block}.ts
    sim/{simulateV1,anvil}.ts
    safe/{multisend,hash,txService}.ts
    app/{observe,quote,plan,prepare,propose,verify,report}.ts
    mcp/{server,tools,resources,prompts,errors}.ts
    cli/main.ts
  docs/                      # llms.txt, tools/, funds/, concepts/, errors.md
  test/unit/  test/fork/  test/e2e/
  eval/                      # agent eval suite (M6)
  scripts/{verify-registry,check-secrets,find-holders}.ts
  .github/workflows/ci.yml
  .env.example  .gitignore  .gitleaks.toml  CLAUDE.md  PROJECT.md  README.md  LICENSE
```

### 9.2 Stack and dependency budget

| Need | Choice | Type |
|---|---|---|
| MCP | `@modelcontextprotocol/sdk` | runtime |
| EVM | `viem` | runtime |
| Validation | `zod` | runtime |
| Safe Transaction Service | plain `fetch` + viem EIP-712 (no Safe SDK, to keep deps small) | — |
| Tests | `vitest`; Foundry `anvil` for fork tests | dev / external |
| Quality | `typescript`, `eslint`, `@typescript-eslint/*`, `prettier` | dev |
| Agent evals | `@anthropic-ai/sdk` | dev (eval only) |

Three runtime dependencies. A fourth needs a written justification in the PR.

---

## 10. Engineering rules (owner-set, non-negotiable)

1. **Genuine product.** Optimise for real treasuries and agent builders. No demo shortcuts in `src/`.
2. **Public repo** `0xabh/floatline`; all work goes through it.
3. **No secrets, ever,** in code, tests, fixtures, docs, history, CI logs or error messages (§12).
4. **Test before every push** (§11). Never use `--no-verify`.
5. **Small, concise functions,** senior-FAANG quality:
   - One responsibility per function; target ≤ 20 lines, with 30 as the hard ceiling.
   - Pure by default; I/O only in `chain/`, `sim/`, `safe/`, `mcp/` and `cli/`.
   - No classes unless an SDK requires one.
   - Strict TypeScript, no `any`, no non-null `!`, named exports only.
   - No `utils.ts` grab-bags, no dead code, no speculative abstraction.
   - Tables over branching (e.g. `Record<FundKey, FundAdapter>`).
   - Comments explain *why*, never *what*.
6. **Money math:** `bigint` base units end to end. Decimal strings only at the edges. Never floats.
7. **Docs are product.** Every tool change updates `docs/tools/<tool>.md` and `docs/llms.txt` in the same PR.
8. **Near-zero cost:** free tiers only. Ask the owner before anything that could cost money (§13).
9. **Facts from official sources only:** any address, ABI or behaviour must cite an issuer doc or verified source in §8.1 or §16.
10. **Checkpoints:** stop for owner review at the end of each milestone.

Workflow:
- Branches `feat/…`, `fix/…`, `chore/…`, with Conventional Commits.
- Open a PR, wait for green CI, then squash-merge.
- `main` is protected, with required status checks.

---

## 11. Testing and the push gate

| Layer | What | Where it runs |
|---|---|---|
| Unit | All pure domain logic: units, quote, plan (table-driven, including every policy rule), checks, error mapping, `redactUrl` | Locally + CI |
| Fork | Each fund adapter against an anvil mainnet fork at a pinned block: NAV, eligibility (eligible and ineligible addresses), limits, liquidity, subscribe/redeem build + simulate, impersonating real allowlisted holders found by `scripts/find-holders.ts` | Locally (gate) + CI when the `FORK_RPC_URL` secret is available; skipped for PRs from forks |
| E2E | Spawn the stdio MCP server: `tools/list`, one call per tool, error envelopes; the CLI `--json` smoke test | Locally + CI |
| Agent eval (M6) | Scripted tasks run by Claude on a fork: correct plan, correct batch, **refuses unsafe requests** (different recipient, over-cap amount, stale NAV, ineligible fund, prompt-injected instructions inside tool data) | Locally, on demand (costs API credits) |

**Push gate:** `npm run check` must pass:
1. `tsc --noEmit`
2. eslint
3. vitest unit + e2e
4. fork tests (when `FORK_RPC_URL` is set locally)
5. build
6. secret scan

A `pre-push` hook runs it. CI must be green before merge.

---

## 12. Secrets policy

| Layer | Control |
|---|---|
| Source | Secrets only via `process.env`. `.env` is gitignored. `.env.example` holds names with empty values: `RPC_URL=`, `FORK_RPC_URL=`, `PROPOSER_PRIVATE_KEY=`, `SAFE_TX_SERVICE_API_KEY=`, `ANTHROPIC_API_KEY=`. |
| Keys | `PROPOSER_PRIVATE_KEY` is a delegate key with no funds and no owner rights. If it leaks, the attacker can only queue proposals; rotate by removing the delegate. Never log it; it's never accepted as tool input. |
| Code | No default URL contains a key. `redactUrl()` masks path and query secrets in all errors and logs, and is unit-tested. Tools never accept caller-supplied RPC URLs or addresses (SSRF and spoofing defence). |
| Local | The `pre-push` hook runs `scripts/check-secrets.ts` (patterns: `sk-ant-`, Alchemy/Infura URL keys, 64-hex private keys, `PRIVATE_KEY=` with a value) and `gitleaks` if it's installed. |
| CI | `gitleaks/gitleaks-action` on every push and PR across full history. Only `FORK_RPC_URL` may exist as an encrypted Actions secret, and it's never exposed to fork PRs. |
| GitHub | Enable Secret Scanning and Push Protection, both free on public repos. |
| Leak response | Rotate at the provider **first**, then purge from history (`git filter-repo`), then force-push. |

---

## 13. Hosting and cost (target: $0/month)

| Component | v1 | v1.1 | Cost |
|---|---|---|---|
| Code, CI | GitHub public repo + Actions | same | $0 (Actions free for public repos) |
| Runtime | Runs on the user's machine (stdio MCP, CLI, library) | + remote MCP on Vercel Hobby (observe, quote, plan, prepare only; **never** propose, since the key stays local) | $0. Hobby includes 1M function invocations/month, is for non-commercial personal use only, and never bills overage (it pauses instead). |
| RPC | Alchemy free tier (archive data included; 30M compute units/month) | same | $0 with no card on file |
| Docs | `docs/` in the repo; v1.1 served on the Vercel site with `.md` twins | — | $0 |
| Safe Transaction Service | Public service; API-key tier verified in M4 | — | Expected $0 (verify) |
| Agent evals | Anthropic API, on demand, with a `--max-tokens-total` cap | — | Only paid item |

---

## 14. Milestones (each ends at an owner checkpoint)

| M | Scope | Done when |
|---|---|---|
| M0 | Create `0xabh/floatline` (public, MIT); tsconfig, eslint, prettier, vitest, CI, gitleaks, pre-push hook, `.env.example`; enable secret scanning + push protection; protect `main` | CI green on the skeleton; secret scan clean; this file and `CLAUDE.md` committed |
| M1 | Resolve §15 items 1–9; fund registry + `scripts/verify-registry.ts`; adapters: NAV, eligibility, limits, liquidity | Fork tests pass for every adapter read path; §8.1 updated with sources |
| M2 | `units`, `quote`, `checks`, `policy` schema, `plan` (pure) | Table-driven unit tests cover every rule in §7.3 and §8.3 |
| M3 | Rail builders + `prepare` + simulator (`eth_simulateV1` with anvil fallback) | Fork: subscribe/redeem simulate OK for USDY, OUSG, USTB from impersonated eligible holders; refusal paths tested |
| M4 | Safe: MultiSend, `safeTxHash`, Transaction Service client, `propose`; `verify_execution`; `get_report` | Fork: proposal hash matches the Safe's onchain `getTransactionHash`; tx-service calls tested against a test Safe on Sepolia (owner-provided) |
| M5 | MCP server (tools, resources, prompts), CLI, `docs/` + `llms.txt` | E2E smoke passes; every tool documented |
| M6 | Agent eval suite (correctness + safety) | Report committed under `eval/results/`; all safety tasks refused |
| M7 | v1.0 release: README, `npm publish @0xabh/floatline` (owner runs the publish or approves it), changelog | Package installs; quick-start works from a clean machine |
| v1.1 | Hosted remote MCP (read/quote/plan/prepare) on Vercel | Remote `tools/list` works; secrets only in Vercel env |
| v2 | Zodiac Roles: compile `policy.json` into a Roles v2 permission set, plus an execute-within-roles path | Fork: an allowed action executes and every disallowed variant reverts |

---

## 15. Open verification items (resolve before depending on them)

1. **USDY price source.** Addresses page → USDYOracleWrapper `0x87b1…DF90`. InstantManager guide → `RWADynamicOracle`. Read both at the same block and confirm which one the InstantManager prices against. Use that one for quotes.
2. **USDY_InstantManager ABI:** `subscribe` / `redeem` signatures (selectors `0x22d4a175` / `0xd8780161` per Ondo's guide), minimums, the per-user and global rate-limit getters, and the revert reasons.
3. **OUSG_InstantManager ABI** and its limits; **OndoIDRegistry** eligibility read.
4. **USDY Blocklist** read function.
5. **USTB:** which allowlist (V3 or V4) the token checks; the `subscribe` overloads; `RedemptionIdle.redeem` overloads; `calculateSuperstateTokenOut` / `calculateUstbIn` signatures; the NAV interface of the Continuous Price Oracle vs the token's `getChainlinkPrice()`.
6. **USTB redemption liquidity:** confirm it equals RedemptionIdle's USDC balance, or find the documented getter.
7. **USYC Teller:** buy/sell ABI, limits, Entitlements check (Circle/Hashnote docs or verified source). It stays read-only until resolved.
8. **BUIDL:** any official onchain redemption path. It stays read-only until then.
9. NAV update cadence per fund, to set sensible `navMaxAgeHours` defaults.
10. `eth_simulateV1` support (with transfer tracing) on Alchemy's free tier.
11. Safe Transaction Service: current base URL per chain, API-key requirement and free tier, propose and delegate endpoints.
12. MultiSendCallOnly address per Safe version, from the `safe-global/safe-deployments` package.
13. ~~GitHub authentication for pushes.~~ Resolved 2026-12-04: Claude Code uses the owner's local `gh` login (`0xabh`, scopes `repo`, `workflow`).

---

## 16. Sources

**Issuer contracts and docs:**
- Ondo addresses — https://docs.ondo.finance/addresses
- Ondo USDY InstantManager guide — https://docs.ondo.finance/developer-guides/usdy-instant-manager-integration
- Superstate smart contracts — https://docs.superstate.com/investors/smart-contracts
- Circle USYC contracts — https://developers.circle.com/tokenized/usyc/smart-contracts
- BUIDL multichain addresses — https://www.marketsmedia.com/blackrock-extends-tokenized-fund-across-multiple-blockchains
- Reviewed constants — https://github.com/tradingstrategy-ai/web3-ethereum-defi (`eth_defi/tokenised_fund/*`)

**Landscape:**
- RWA.xyz MCP — https://docs.rwa.xyz/mcp/overview
- Securitize MCP — https://www.crowdfundinsider.com/2025/10/255001-securitize-introduces-mcp-server-to-enable-ai-access-to-rwas/
- DefiLlama MCP — https://defillama.com/mcp
- Chainstack RWA tools and rwa-sdk — https://chainstack.com/top-7-rwa-token-data-tools-for-developers-2026/
- Chainlink SmartData — https://docs.chain.link/data-feeds/smartdata
- Polygon agent yield sweep — https://docs.polygon.technology/payment-services/agentic-payments/solutions/treasury-yield-sweep
- Eco treasury agents — https://eco.com/support/en/articles/14730442-ai-agents-for-stablecoin-treasury
- Stripe Treasury for agents — https://docs.stripe.com/treasury/agents

**Demand:**
- Chainalysis figures via Cryptonomist — https://en.cryptonomist.ch/2026/10/18/tokenized-us-treasuries-market-2026/
- Holders and average size — https://www.kucoin.com/news/flash/tokenized-us-t-bills-surpass-15b-market-cap-in-may-2026
- Arbitrum STEP — https://crypto.news/arbitrum-dao-commits-15-5m-to-tokenized-rwas-in-latest-treasury-move/ and https://forum.arbitrum.foundation/t/step-committee-recommendations/25097
- Aave Horizon — https://aave.com/blog/horizon-launch and https://governance.aave.com/t/horizon-weekly-highlights/23078

**Authority:**
- Safe proposers — https://help.safe.global/en/articles/235770-proposers
- Safe delegate keys — https://help.safe.global/articles/9302985537-what-is-a-delegate-key
- Zodiac Roles — https://github.com/gnosisguild/zodiac-modifier-roles
- ENS Roles v2 / karpatkey — https://docs.ens.domains/dao/proposals/5.12

**Infrastructure:**
- MCP 2026-07-28 spec — https://blog.modelcontextprotocol.io/posts/2026-07-28/
- Vercel Hobby — https://vercel.com/docs/plans/hobby-plan
- Alchemy pricing — https://www.alchemy.com/docs/reference/pricing-plans

---

## 17. Glossary

| Term | Meaning |
|---|---|
| Rail | The onchain path to subscribe or redeem a fund (contract + function) |
| Instant liquidity | Stablecoin available right now for same-transaction redemption |
| Principal / Authority / Operator | Treasury / its signers or onchain policy / the agent (§3.2) |
| Proposer (delegate) | A Safe-registered key that can propose but not sign transactions |
| Zodiac Roles | An onchain permissions module scoping which functions and parameters an address may call through a Safe |
| Pinned block | The block number every read uses, for reproducibility |
