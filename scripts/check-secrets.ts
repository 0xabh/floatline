import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

export type SecretRule = Readonly<{ id: string; pattern: RegExp }>;
export type Finding = Readonly<{ file: string; line: number; rule: string }>;

// Patterns from PROJECT.md §12. Bare 64-hex strings are only flagged near a
// key-like word, because tx hashes, safeTxHashes and storage slots share that shape.
export const SECRET_RULES: readonly SecretRule[] = [
  { id: "anthropic-api-key", pattern: /sk-ant-[A-Za-z0-9_-]{20,}/ },
  { id: "alchemy-url-key", pattern: /alchemy\.com\/v2\/[A-Za-z0-9_-]{16,}/i },
  { id: "infura-url-key", pattern: /infura\.io\/v3\/[0-9a-f]{32}/i },
  {
    id: "private-key-assignment",
    pattern: /PRIVATE_KEY[ \t]*=[ \t]*["']?[A-Za-z0-9]/,
  },
  {
    id: "hex-private-key",
    pattern:
      /(?:private|priv|secret|signer|mnemonic|key|pk)[\w .'"`:=-]{0,30}\b(?:0x)?[0-9a-f]{64}\b/i,
  },
];

export const findSecretsInText = (text: string, file: string): Finding[] =>
  text.split("\n").flatMap((content, index) =>
    SECRET_RULES.filter((rule) => rule.pattern.test(content)).map((rule) => ({
      file,
      line: index + 1,
      rule: rule.id,
    })),
  );

export const isBinary = (bytes: Uint8Array): boolean => bytes.includes(0);

// Tracked plus untracked-but-not-ignored, so a new file is caught before it is committed.
const listCandidateFiles = (): string[] =>
  execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    {
      encoding: "utf8",
    },
  )
    .split("\0")
    .filter((file) => file.length > 0);

const scanFile = (file: string): Finding[] => {
  const bytes = readFileSync(file);
  return isBinary(bytes) ? [] : findSecretsInText(bytes.toString("utf8"), file);
};

// Never print the matched text: reporting a secret would leak it into logs.
export const formatFinding = (finding: Finding): string =>
  `${finding.file}:${String(finding.line)} matches ${finding.rule}`;

const main = (): void => {
  const findings = listCandidateFiles().flatMap(scanFile);
  for (const finding of findings)
    console.error(`check-secrets: ${formatFinding(finding)}`);
  if (findings.length > 0) process.exit(1);
  console.log("check-secrets: no secrets found");
};

if (import.meta.main) main();
