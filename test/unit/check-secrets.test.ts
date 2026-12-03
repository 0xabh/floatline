import { describe, expect, it } from "vitest";
import {
  findSecretsInText,
  formatFinding,
  isBinary,
} from "../../scripts/check-secrets.ts";

// Fakes are assembled at runtime so no secret-shaped literal exists in the repo.
const hex64 = "ab".repeat(32);
const fakes = {
  anthropic: ["sk", "ant", "x".repeat(30)].join("-"),
  alchemy: `https://eth-mainnet.g.alchemy.com/v2/${"k".repeat(32)}`,
  infura: `https://mainnet.infura.io/v3/${"c".repeat(32)}`,
};
const keyVar = ["PRIVATE", "KEY"].join("_");
const assignKey = (value: string): string => `${keyVar}=${value}`;

const rulesFor = (text: string): string[] =>
  findSecretsInText(text, "f.ts").map((finding) => finding.rule);

describe("findSecretsInText", () => {
  it.each([
    ["anthropic-api-key", `ANTHROPIC_API_KEY=${fakes.anthropic}`],
    ["alchemy-url-key", `const url = "${fakes.alchemy}";`],
    ["infura-url-key", `rpc: ${fakes.infura}`],
    ["private-key-assignment", `PROPOSER_${assignKey("abc123")}`],
    ["hex-private-key", `const signerKey = "0x${hex64}";`],
  ])("flags %s", (rule, line) => {
    expect(rulesFor(line)).toContain(rule);
  });

  it.each([
    ["an empty env template entry", "PROPOSER_PRIVATE_KEY="],
    ["a doc mention of the variable", "`PROPOSER_PRIVATE_KEY=`, `RPC_URL=`"],
    [
      "a reference to the env var",
      "const key = process.env.PROPOSER_PRIVATE_KEY;",
    ],
    ["a tx hash", `const txHash = "0x${hex64}";`],
    ["an Alchemy URL without a key", "https://eth-mainnet.g.alchemy.com/v2/"],
    ["the bare Anthropic prefix", "patterns: `sk-ant-`"],
  ])("ignores %s", (_label, line) => {
    expect(rulesFor(line)).toEqual([]);
  });

  it("reports 1-based line numbers", () => {
    const text = `ok\nok\n${assignKey("deadbeef")}`;
    expect(findSecretsInText(text, "a.env")).toEqual([
      { file: "a.env", line: 3, rule: "private-key-assignment" },
    ]);
  });
});

describe("formatFinding", () => {
  it("names the location and rule but never the secret", () => {
    const [finding] = findSecretsInText(assignKey("supersecretvalue"), "x.env");
    expect(finding).toBeDefined();
    if (finding === undefined) return;
    const message = formatFinding(finding);
    expect(message).toBe("x.env:1 matches private-key-assignment");
    expect(message).not.toContain("supersecretvalue");
  });
});

describe("isBinary", () => {
  it("detects NUL bytes", () => {
    expect(isBinary(Uint8Array.of(1, 0, 2))).toBe(true);
    expect(isBinary(new TextEncoder().encode("text"))).toBe(false);
  });
});
