import path from "node:path";
import { createRequire } from "node:module";
import { Command } from "commander";
import chalk from "chalk";
import ora from "ora";
import open from "open";
import { scanProject } from "@terrain/scanner";
import { buildGraph } from "@terrain/graph";
import {
  createDatabase,
  getDbPath,
  NodeRepository,
  EdgeRepository,
  SnapshotRepository,
  DocumentRepository,
  LlmCacheRepository,
} from "@terrain/store";
import { startServer } from "@terrain/server";
import {
  loadConfig,
  resolveProvider,
  enrichDirectories,
  estimateDirectoryCost,
  formatCostSummary,
} from "@terrain/ai";
import type { ProviderName } from "@terrain/ai";

export const scanCommand = new Command("scan")
  .description("Scan a project directory and build the code graph")
  .argument("[path]", "Project directory to scan", ".")
  .option("-i, --include <patterns...>", "Glob patterns to include")
  .option("-e, --ignore <patterns...>", "Glob patterns to ignore")
  .option("--no-view", "Don't start the viewer after scanning")
  .option("--no-ai", "Skip AI enrichment step")
  .option("-y, --yes", "Skip confirmation prompts (for CI/scripting)")
  .option("-p, --port <number>", "Port for the viewer", "3847")
  .action(async (targetPath: string, options) => {
    const projectRoot = path.resolve(targetPath);
    const projectName = path.basename(projectRoot);

    console.log(
      chalk.bold(`\n  Terrain — scanning ${chalk.cyan(projectName)}\n`)
    );

    // 1. Scan files with tree-sitter
    const spinner = ora("Discovering files...").start();

    const scanResult = await scanProject(projectRoot, {
      include: options.include,
      ignore: options.ignore,
      onProgress: (current, total, filePath) => {
        spinner.text = `Parsing files... ${current}/${total} — ${path.basename(filePath)}`;
      },
    });

    spinner.succeed(
      `Parsed ${chalk.bold(scanResult.files.length)} files (${scanResult.errors.length} errors)`
    );

    if (scanResult.errors.length > 0) {
      for (const err of scanResult.errors.slice(0, 5)) {
        console.log(chalk.yellow(`    ⚠ ${err.filePath}: ${err.error}`));
      }
      if (scanResult.errors.length > 5) {
        console.log(
          chalk.yellow(
            `    ... and ${scanResult.errors.length - 5} more errors`
          )
        );
      }
    }

    // Report documentation discovery
    if (scanResult.documents.length > 0) {
      console.log(
        chalk.dim(`  Found ${scanResult.documents.length} documentation file(s)`)
      );
    }

    // 2. Build graph
    const graphSpinner = ora("Building code graph...").start();

    let totalLines = 0;
    for (const file of scanResult.files) {
      totalLines += file.lineCount;
    }

    const graph = buildGraph(scanResult.files, {
      projectRoot,
      projectName,
      scannedAt: new Date().toISOString(),
      fileCount: scanResult.files.length,
      totalLines,
    });

    // Count documented nodes
    const documentedCount = graph.nodes.filter((n) => n.documentation).length;

    graphSpinner.succeed(
      `Built graph: ${chalk.bold(graph.nodes.length)} nodes, ${chalk.bold(graph.edges.length)} edges` +
        (documentedCount > 0 ? `, ${chalk.bold(documentedCount)} documented` : "")
    );

    // 3. Store in SQLite
    const storeSpinner = ora("Saving to .terrain/store.db...").start();

    const db = createDatabase(projectRoot);
    const snapshotRepo = new SnapshotRepository(db);
    const nodeRepo = new NodeRepository(db);
    const edgeRepo = new EdgeRepository(db);
    const documentRepo = new DocumentRepository(db);

    const snapshot = snapshotRepo.create({
      projectRoot,
      projectName,
      fileCount: scanResult.files.length,
      nodeCount: graph.nodes.length,
      edgeCount: graph.edges.length,
    });

    nodeRepo.insertMany(graph.nodes, snapshot.id);
    edgeRepo.insertMany(graph.edges, snapshot.id);
    documentRepo.insertMany(scanResult.documents, snapshot.id);

    storeSpinner.succeed("Saved to .terrain/store.db");

    // 4. AI enrichment (directory-level, default behavior)
    if (options.ai !== false) {
      const config = loadConfig(projectRoot);
      const provider = await resolveProvider(config);

      if (!provider || !(await provider.isAvailable())) {
        console.log(
          chalk.dim(
            "\n  No LLM provider configured. Set OPENAI_API_KEY, ANTHROPIC_API_KEY, GOOGLE_API_KEY, or run Ollama."
          )
        );
        console.log(
          chalk.dim("  Continuing without AI... (use --no-ai to silence this)")
        );
      } else {
        const cacheRepo = new LlmCacheRepository(db);

        // Count directories for cost estimate
        const dirSet = new Set<string>();
        for (const node of graph.nodes) {
          if (node.type !== "file") {
            const relPath = path.relative(projectRoot, node.filePath);
            dirSet.add(path.dirname(relPath));
          }
        }

        const estimate = estimateDirectoryCost(
          dirSet.size,
          provider.name as ProviderName,
          config.llm
        );

        console.log(
          chalk.dim(`\n  AI enrichment: ${formatCostSummary(estimate)}`)
        );

        const aiSpinner = ora("Generating directory explanations...").start();

        const result = await enrichDirectories({
          nodes: graph.nodes,
          snapshotId: snapshot.id,
          projectRoot,
          provider,
          cacheRepo,
          nodeRepo,
          onProgress: (current, total, dirPath) => {
            aiSpinner.text = `Generating directory explanations... (${current}/${total}) ${dirPath}`;
          },
        });

        const parts = [`${result.processed} generated`];
        if (result.cached > 0) parts.push(`${result.cached} cached`);
        if (result.errors > 0) parts.push(`${result.errors} errors`);

        aiSpinner.succeed(
          `Directory explanations: ${parts.join(", ")} (${result.duration}ms)`
        );
      }
    }

    db.close();

    // Summary
    const nodeTypes: Record<string, number> = {};
    for (const node of graph.nodes) {
      nodeTypes[node.type] = (nodeTypes[node.type] ?? 0) + 1;
    }

    console.log(chalk.dim("\n  ─────────────────────────────────"));
    console.log(`  ${chalk.bold("Scan complete")} in ${scanResult.duration}ms\n`);
    console.log(`  ${chalk.dim("Files:")}       ${scanResult.files.length}`);
    console.log(`  ${chalk.dim("Lines:")}       ${totalLines.toLocaleString()}`);
    console.log(`  ${chalk.dim("Nodes:")}       ${graph.nodes.length}`);
    console.log(`  ${chalk.dim("Edges:")}       ${graph.edges.length}`);
    console.log(`  ${chalk.dim("Documented:")}  ${documentedCount}`);
    console.log(`  ${chalk.dim("Doc files:")}   ${scanResult.documents.length}`);

    if (Object.keys(nodeTypes).length > 0) {
      console.log(`  ${chalk.dim("Breakdown:")}`);
      for (const [type, count] of Object.entries(nodeTypes).sort(
        (a, b) => b[1] - a[1]
      )) {
        console.log(`    ${type}: ${count}`);
      }
    }

    // 5. Auto-start viewer
    if (options.view !== false) {
      const require = createRequire(import.meta.url);
      let uiDistPath: string;
      try {
        const uiPkgPath = require.resolve("@terrain/ui/package.json");
        uiDistPath = path.join(path.dirname(uiPkgPath), "dist");
      } catch {
        console.log(
          chalk.dim(
            `\n  Run ${chalk.cyan("terrain view")} to explore the graph in the browser.\n`
          )
        );
        return;
      }

      const port = parseInt(options.port, 10);
      const dbPath = getDbPath(projectRoot);

      const { address } = await startServer({
        port,
        dbPath,
        uiDistPath,
        projectRoot,
      });

      console.log(
        `\n  ${chalk.bold("Explorer running at")} ${chalk.cyan(address)}\n`
      );

      await open(address);
      console.log(chalk.dim("  Press Ctrl+C to stop.\n"));
    } else {
      console.log(
        chalk.dim(
          `\n  Run ${chalk.cyan("terrain view")} to explore the graph in the browser.\n`
        )
      );
    }
  });
