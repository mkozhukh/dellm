#!/usr/bin/env bun
import { parseArgs } from "util";
import { clean } from "./transform";
import { Glob } from "bun";
import pkg from "../package.json";

const { values, positionals } = parseArgs({
  args: Bun.argv.slice(2),
  options: {
    help: { type: "boolean", short: "h" },
    verbose: { type: "boolean", short: "v" },
    "dry-run": { type: "boolean", short: "n" },
    "no-whitespace-normalization": { type: "boolean" },
    version: { type: "boolean" },
  },
  allowPositionals: true,
});

function printHelp() {
  console.log(`dellm v${pkg.version}

Process text files to remove LLM artifacts and normalize formatting.

Usage:
  dellm [flags] <file|directory>...

Flags:
  -h, --help                        Show help message
  -v, --verbose                     Enable verbose output
  -n, --dry-run                     Preview changes without modifying files
      --no-whitespace-normalization Disable whitespace normalization
      --version                     Show version information

Examples:
  dellm ./docs/README.md
  dellm ./docs/
  dellm --dry-run ./content/
  dellm --verbose ./docs/`);
}

async function discoverFiles(path: string): Promise<string[]> {
  const file = Bun.file(path);
  const stat = await file.exists() ? await Bun.file(path).stat() : null;

  if (!stat) {
    // Try as directory
    const glob = new Glob("**/*.md");
    const files: string[] = [];
    for await (const entry of glob.scan({ cwd: path, absolute: true })) {
      files.push(entry);
    }
    return files;
  }

  if (stat.isDirectory()) {
    const glob = new Glob("**/*.md");
    const files: string[] = [];
    for await (const entry of glob.scan({ cwd: path, absolute: true })) {
      files.push(entry);
    }
    return files;
  }

  // It's a file
  return [path];
}

type FileResult = "modified" | "skipped" | "failed";

interface ProcessResult {
  total: number;
  modified: number;
  failed: number;
}

async function processFile(
  filePath: string,
  options: { dryRun: boolean; verbose: boolean; noWhitespaceNormalization: boolean }
): Promise<FileResult> {
  try {
    const file = Bun.file(filePath);
    const content = await file.text();
    const cleaned = clean(content, {
      noWhitespaceNormalization: options.noWhitespaceNormalization,
    });

    if (content === cleaned) {
      if (options.verbose) {
        console.log(`[skip] ${filePath} (no changes)`);
      }
      return "skipped";
    }

    if (options.dryRun) {
      console.log(`[dry-run] ${filePath} would be modified`);
      return "modified";
    }

    await Bun.write(filePath, cleaned);
    if (options.verbose) {
      console.log(`[clean] ${filePath}`);
    }
    return "modified";
  } catch (error) {
    console.error(`[error] ${filePath}: ${error}`);
    return "failed";
  }
}

async function main() {
  if (values.help) {
    printHelp();
    process.exit(0);
  }

  if (values.version) {
    console.log(`dellm v${pkg.version}`);
    process.exit(0);
  }

  if (positionals.length === 0) {
    console.error("Error: No files or directories specified");
    printHelp();
    process.exit(3);
  }

  const allFiles: string[] = [];
  for (const arg of positionals) {
    try {
      const files = await discoverFiles(arg);
      allFiles.push(...files);
    } catch (error) {
      console.error(`Failed to discover files in ${arg}: ${error}`);
    }
  }

  if (allFiles.length === 0) {
    console.error("No files found to process");
    process.exit(2);
  }

  const results: ProcessResult = { total: allFiles.length, modified: 0, failed: 0 };

  for (const file of allFiles) {
    const result = await processFile(file, {
      dryRun: values["dry-run"] ?? false,
      verbose: values.verbose ?? false,
      noWhitespaceNormalization: values["no-whitespace-normalization"] ?? false,
    });

    if (result === "modified") {
      results.modified++;
    } else if (result === "failed") {
      results.failed++;
    }
  }

  let summary = `${results.total} files found, ${results.modified} modified`;
  if (results.failed > 0) {
    summary += `, ${results.failed} failed`;
  }
  console.log(summary);

  if (results.failed === results.total) {
    process.exit(2);
  } else if (results.failed > 0) {
    process.exit(1);
  }
}

main();
