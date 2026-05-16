#!/usr/bin/env node
// ============================================================
// CLI ENTRY POINT
// Commander-based CLI for running analysis phases individually.
// ============================================================

import { Command } from "commander";
import chalk from "chalk";
import ora from "ora";
import * as path from "path";
import * as fs from "fs";

import { ingestBusinessDocs } from "./tools/ingest-business-docs";
import { ingestApiContracts } from "./tools/ingest-api-contracts";
import { scanCodebase } from "./tools/scan-codebase";
import { detectGaps } from "./tools/detect-gaps";
import { suggestRefactors } from "./tools/suggest-refactors";
import { generateReports } from "./tools/generate-reports";
import { simulateFeature } from "./tools/simulate-feature";

const program = new Command();

program
  .name("fe-intel")
  .description(
    chalk.cyan("Frontend Intelligence MCP — Engineering Governance System"),
  )
  .version("1.0.0");

// ── ingest-business ───────────────────────────────────────────
program
  .command("ingest-business <paths...>")
  .description("Ingest business markdown documents")
  .option("-o, --output <dir>", "Output/cache directory", "./.mcp/cache")
  .action(async (paths: string[], opts) => {
    const spinner = ora("Analyzing business documents...").start();
    try {
      const result = await ingestBusinessDocs({
        paths,
        outputDir: opts.output,
      });
      spinner.succeed(chalk.green("Business analysis complete"));
      console.log(chalk.white("\n📊 Stats:"));
      Object.entries(result.stats).forEach(([k, v]) =>
        console.log(`  ${k}: ${chalk.bold(v)}`),
      );
      if (result.errors.length > 0) {
        result.errors.forEach((e) => console.log(chalk.red(`  ⚠ ${e}`)));
      }
    } catch (e) {
      spinner.fail(chalk.red(`Failed: ${(e as Error).message}`));
      process.exit(1);
    }
  });

// ── ingest-api ────────────────────────────────────────────────
program
  .command("ingest-api <paths...>")
  .description("Ingest OpenAPI / JSON contract files")
  .option("-o, --output <dir>", "Output/cache directory", "./.mcp/cache")
  .action(async (paths: string[], opts) => {
    const spinner = ora("Parsing API contracts...").start();
    try {
      const result = await ingestApiContracts({
        paths,
        outputDir: opts.output,
      });
      spinner.succeed(chalk.green("API contract analysis complete"));
      console.log(`\n  Endpoints: ${chalk.bold(result.stats.totalEndpoints)}`);
      console.log(`  Violations: ${chalk.bold(result.violations.length)}`);
      result.violations.slice(0, 5).forEach((v) => {
        const color =
          v.severity === "critical"
            ? chalk.red
            : v.severity === "high"
              ? chalk.yellow
              : chalk.white;
        console.log(color(`  [${v.severity.toUpperCase()}] ${v.message}`));
      });
    } catch (e) {
      spinner.fail(chalk.red(`Failed: ${(e as Error).message}`));
      process.exit(1);
    }
  });

// ── scan ─────────────────────────────────────────────────────
program
  .command("scan <rootPath>")
  .description("Scan a Next.js/React codebase using AST analysis")
  .option("-t, --tsconfig <path>", "Path to tsconfig.json")
  .option("-o, --output <dir>", "Output/cache directory", "./.mcp/cache")
  .action(async (rootPath: string, opts) => {
    const spinner = ora(`Scanning codebase at ${rootPath}...`).start();
    try {
      const result = await scanCodebase({
        rootPath,
        tsConfigPath: opts.tsconfig,
        outputDir: opts.output,
      });
      spinner.succeed(chalk.green("Codebase scan complete"));
      const s = result.model.stats;
      console.log(`\n  Components: ${chalk.bold(s.totalComponents)}`);
      console.log(`  Hooks: ${chalk.bold(s.totalHooks)}`);
      console.log(`  API Calls: ${chalk.bold(s.totalApiCalls)}`);
      console.log(`  Violations: ${chalk.bold(result.violations.length)}`);
      result.insights.forEach((i) => console.log(chalk.cyan(`  ℹ ${i}`)));
    } catch (e) {
      spinner.fail(chalk.red(`Failed: ${(e as Error).message}`));
      process.exit(1);
    }
  });

// ── detect-gaps ───────────────────────────────────────────────
program
  .command("detect-gaps")
  .description(
    "Detect alignment gaps between business, API, and codebase models",
  )
  .option("--business <path>", "Path to business-model.json")
  .option("--api <path>", "Path to api-model.json")
  .option("--codebase <path>", "Path to codebase-model.json")
  .option("-o, --output <dir>", "Output/cache directory", "./.mcp/cache")
  .action(async (opts) => {
    const cacheDir = opts.output;
    const spinner = ora("Analyzing alignment gaps...").start();
    try {
      const result = await detectGaps({
        businessModelPath:
          opts.business || path.join(cacheDir, "business-model.json"),
        apiModelPath: opts.api || path.join(cacheDir, "api-model.json"),
        codebaseModelPath:
          opts.codebase || path.join(cacheDir, "codebase-model.json"),
        outputDir: opts.output,
      });
      spinner.succeed(chalk.green("Gap analysis complete"));
      if ("gaps" in result) {
        console.log(`\n  Alignment Score: ${chalk.bold(result.score)}/100`);
        console.log(`  Total Gaps: ${chalk.bold(result.gaps.length)}`);
        const critical = result.gaps.filter(
          (g: { severity: string }) => g.severity === "critical",
        ).length;
        if (critical > 0) console.log(chalk.red(`  🔴 Critical: ${critical}`));
      }
    } catch (e) {
      spinner.fail(chalk.red(`Failed: ${(e as Error).message}`));
      process.exit(1);
    }
  });

// ── suggest-refactors ─────────────────────────────────────────
program
  .command("suggest-refactors")
  .description("Generate refactoring plans from cached analysis results")
  .option("-o, --output <dir>", "Cache directory", "./.mcp/cache")
  .action(async (opts) => {
    const cacheDir = opts.output;
    const spinner = ora("Generating refactoring plans...").start();
    try {
      const result = await suggestRefactors({
        codebaseModelPath: path.join(cacheDir, "codebase-model.json"),
        alignmentResultPath: path.join(cacheDir, "alignment-result.json"),
        outputDir: cacheDir,
      });
      spinner.succeed(chalk.green("Refactor plans generated"));
      if ("plans" in result) {
        console.log(`\n  Plans: ${chalk.bold(result.plans.length)}`);
        console.log(`  Total Steps: ${chalk.bold(result.totalSteps)}`);
        result.plans.forEach(
          (p: { priority: string; title: string; steps: unknown[] }) => {
            const color =
              p.priority === "critical"
                ? chalk.red
                : p.priority === "high"
                  ? chalk.yellow
                  : chalk.white;
            console.log(
              color(
                `  [${p.priority.toUpperCase()}] ${p.title} (${p.steps.length} steps)`,
              ),
            );
          },
        );
      }
    } catch (e) {
      spinner.fail(chalk.red(`Failed: ${(e as Error).message}`));
      process.exit(1);
    }
  });

// ── reports ───────────────────────────────────────────────────
program
  .command("reports")
  .description("Generate all markdown reports from cached analysis data")
  .option("--cache <dir>", "Cache directory", "./.mcp/cache")
  .option("-o, --output <dir>", "Report output directory", "./reports")
  .action(async (opts) => {
    const spinner = ora("Generating reports...").start();
    try {
      await generateReports({ cacheDir: opts.cache, outputDir: opts.output });
      spinner.succeed(chalk.green(`Reports written to ${opts.output}`));
      const files = fs
        .readdirSync(opts.output)
        .filter((f) => f.endsWith(".md"));
      files.forEach((f) => console.log(`  📄 ${path.join(opts.output, f)}`));
    } catch (e) {
      spinner.fail(chalk.red(`Failed: ${(e as Error).message}`));
      process.exit(1);
    }
  });

// ── simulate ─────────────────────────────────────────────────
program
  .command("simulate <featureName>")
  .description("Simulate adding a new feature and estimate what is needed")
  .option("-d, --description <text>", "Feature description", "")
  .action(async (featureName: string, opts) => {
    const spinner = ora(`Simulating feature: ${featureName}...`).start();
    try {
      const result = await simulateFeature({
        featureName,
        featureDescription: opts.description,
      });
      spinner.succeed(chalk.green("Simulation complete"));
      console.log(
        `\n  ${chalk.bold("Components:")} ${result.estimatedComponents.map((c) => c.name).join(", ")}`,
      );
      console.log(
        `  ${chalk.bold("Hooks:")} ${result.estimatedHooks.map((h) => h.name).join(", ")}`,
      );
      console.log(
        `  ${chalk.bold("API Endpoints:")} ${result.requiredApiEndpoints.length}`,
      );
      console.log(`  ${chalk.bold("Effort:")} ${result.estimatedEffort}`);
    } catch (e) {
      spinner.fail(chalk.red(`Failed: ${(e as Error).message}`));
      process.exit(1);
    }
  });

// ── run-all ───────────────────────────────────────────────────
program
  .command("run-all")
  .description("Run the full analysis pipeline end-to-end")
  .option("--business <paths...>", "Business document paths")
  .option("--api <paths...>", "API contract paths")
  .option("--codebase <path>", "Codebase root path")
  .option("-o, --output <dir>", "Output directory", "./")
  .action(async (opts) => {
    const cacheDir = path.join(opts.output, ".mcp", "cache");
    const reportsDir = path.join(opts.output, "reports");

    console.log(chalk.cyan("\n🚀 Frontend Intelligence — Full Pipeline\n"));

    if (opts.business) {
      const s = ora("Phase 1: Business Analysis").start();
      await ingestBusinessDocs({
        paths: opts.business,
        outputDir: opts.output,
      });
      s.succeed("Phase 1: Business Analysis ✅");
    }
    if (opts.api) {
      const s = ora("Phase 2: API Analysis").start();
      await ingestApiContracts({ paths: opts.api, outputDir: opts.output });
      s.succeed("Phase 2: API Analysis ✅");
    }
    if (opts.codebase) {
      const s = ora("Phase 3: Codebase Scan").start();
      await scanCodebase({ rootPath: opts.codebase, outputDir: opts.output });
      s.succeed("Phase 3: Codebase Scan ✅");
    }

    const s4 = ora("Phase 4: Gap Detection").start();
    await detectGaps({
      businessModelPath: path.join(cacheDir, "business-model.json"),
      apiModelPath: path.join(cacheDir, "api-model.json"),
      codebaseModelPath: path.join(cacheDir, "codebase-model.json"),
      outputDir: opts.output,
    });
    s4.succeed("Phase 4: Gap Detection ✅");

    const s5 = ora("Phase 5: Refactor Planning").start();
    await suggestRefactors({
      codebaseModelPath: path.join(cacheDir, "codebase-model.json"),
      alignmentResultPath: path.join(cacheDir, "alignment-result.json"),
      outputDir: opts.output,
    });
    s5.succeed("Phase 5: Refactor Planning ✅");

    const s6 = ora("Generating Reports").start();
    await generateReports({ cacheDir, outputDir: reportsDir });
    s6.succeed(`Reports generated at ${reportsDir} ✅`);

    console.log(chalk.green("\n✅ Full pipeline complete!\n"));
  });

program.parse(process.argv);
