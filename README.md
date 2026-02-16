# dellm

[![npm version](https://img.shields.io/npm/v/dellm.svg)](https://npmjs.com/package/dellm)

Strip LLM artifacts and normalize formatting in markdown files.

## Install

```bash
bun install
```

## Quick Start

```bash
dellm ./README.md
dellm ./docs/
dellm --dry-run ./content/
```

Directories are scanned recursively for `.md` files.

## Flags

| Flag | Short | Description |
|------|-------|-------------|
| `--help` | `-h` | Print help |
| `--verbose` | `-v` | Verbose output |
| `--dry-run` | `-n` | Preview changes, don't write |
| `--no-whitespace-normalization` | | Skip whitespace normalization |
| `--version` | | Print version |

## Exit Codes

- `0` — Success
- `1` — Partial failure (some files failed)
- `2` — Complete failure (no files processed)
- `3` — Invalid arguments

## API

```typescript
import { clean } from "dellm";

const cleaned = clean(markdownContent, {
  noWhitespaceNormalization: false,
});
```

## Testing

```bash
bun test
```

## Spec

See [spec.md](./spec.md) for the full processing rules.
