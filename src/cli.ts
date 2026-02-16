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

interface ProcessResult {
  total: number;
  processed: number;
  failed: number;
}

async function processFile(
  filePath: string,
  options: { dryRun: boolean; verbose: boolean; noWhitespaceNormalization: boolean }
): Promise<boolean> {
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
      return true;
    }

    if (options.dryRun) {
      console.log(`[dry-run] ${filePath} would be modified`);
      return true;
    }

    await Bun.write(filePath, cleaned);
    if (options.verbose) {
      console.log(`[clean] ${filePath}`);
    }
    return true;
  } catch (error) {
    console.error(`[error] ${filePath}: ${error}`);
    return false;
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

  const results: ProcessResult = { total: allFiles.length, processed: 0, failed: 0 };

  for (const file of allFiles) {
    const success = await processFile(file, {
      dryRun: values["dry-run"] ?? false,
      verbose: values.verbose ?? false,
      noWhitespaceNormalization: values["no-whitespace-normalization"] ?? false,
    });

    if (success) {
      results.processed++;
    } else {
      results.failed++;
    }
  }

  console.log(`Processing complete: ${results.processed}/${results.total} files processed, ${results.failed} failed`);

  if (results.failed === results.total) {
    process.exit(2);
  } else if (results.failed > 0) {
    process.exit(1);
  }
}

main();
