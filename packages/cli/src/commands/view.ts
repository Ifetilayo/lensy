import path from "node:path";
import { Command } from "commander";
import chalk from "chalk";
import open from "open";
import { getDbPath } from "@terrain/store";
import { startServer } from "@terrain/server";
import { createRequire } from "node:module";

const DEFAULT_PORT = 3847;

export const viewCommand = new Command("view")
  .description("Open the interactive graph explorer in the browser")
  .option("-p, --port <number>", "Port to serve on", String(DEFAULT_PORT))
  .option("--no-open", "Don't open the browser automatically")
  .action(async (options) => {
    const projectRoot = process.cwd();
    const dbPath = getDbPath(projectRoot);

    // Verify scan has been run
    const fs = await import("node:fs");
    if (!fs.existsSync(dbPath)) {
      console.log(
        chalk.red(
          `\n  No scan data found. Run ${chalk.cyan("terrain scan")} first.\n`
        )
      );
      process.exit(1);
    }

    // Resolve the UI dist directory from @terrain/ui package
    const require = createRequire(import.meta.url);
    let uiDistPath: string;
    try {
      const uiPkgPath = require.resolve("@terrain/ui/package.json");
      uiDistPath = path.join(path.dirname(uiPkgPath), "dist");
    } catch {
      console.log(
        chalk.red(
          "\n  Could not find @terrain/ui package. Run `pnpm -r build` first.\n"
        )
      );
      process.exit(1);
    }

    if (!fs.existsSync(uiDistPath)) {
      console.log(
        chalk.red(
          "\n  UI not built. Run `pnpm --filter @terrain/ui build` first.\n"
        )
      );
      process.exit(1);
    }

    const port = parseInt(options.port, 10);

    const { address } = await startServer({
      port,
      dbPath,
      uiDistPath,
      projectRoot,
    });

    console.log(
      chalk.bold(`\n  Terrain is running at ${chalk.cyan(address)}\n`)
    );

    if (options.open !== false) {
      await open(address);
    }

    console.log(chalk.dim("  Press Ctrl+C to stop.\n"));
  });
