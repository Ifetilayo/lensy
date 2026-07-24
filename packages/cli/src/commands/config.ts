import { Command } from "commander";
import chalk from "chalk";
import {
  loadConfig,
  formatConfig,
  setConfigValue,
  getUserConfigPath,
  readUserConfig,
  detectProvider,
  getDefaultModel,
  OllamaProvider,
} from "@terrain/ai";

export const configCommand = new Command("config")
  .description("Manage LLM configuration for AI explanations");

configCommand
  .command("show")
  .description("Display current merged configuration")
  .action(async () => {
    const projectRoot = process.cwd();
    const config = loadConfig(projectRoot);

    console.log(chalk.bold("\n  Terrain LLM Configuration\n"));
    console.log(chalk.dim(`  Config file: ${getUserConfigPath()}`));
    console.log(chalk.dim("  ─────────────────────────────────"));
    console.log(formatConfig(config));
    console.log();

    // Show detected provider
    const detected = await detectProvider(config);
    if (detected) {
      console.log(`  ${chalk.green("●")} Detected provider: ${chalk.bold(detected)}`);
    } else {
      console.log(`  ${chalk.yellow("○")} No provider detected`);
      console.log(
        chalk.dim(
          "  Set OPENAI_API_KEY, ANTHROPIC_API_KEY, GOOGLE_API_KEY, or run Ollama"
        )
      );
    }
    console.log();
  });

configCommand
  .command("set <key> <value>")
  .description("Set a config value in ~/.terrain/config.json (e.g. llm.provider openai)")
  .action((key: string, value: string) => {
    setConfigValue(key, value);
    console.log(chalk.green(`\n  Set ${chalk.bold(key)} = ${chalk.bold(value)}`));
    console.log(chalk.dim(`  Written to ${getUserConfigPath()}\n`));
  });

configCommand
  .command("providers")
  .description("List available LLM providers and their status")
  .action(async () => {
    const projectRoot = process.cwd();
    const config = loadConfig(projectRoot);

    console.log(chalk.bold("\n  Available Providers\n"));

    // Ollama
    const ollamaUrl = config.llm?.ollamaUrl ?? "http://localhost:11434";
    const ollamaModels = await OllamaProvider.listModels(ollamaUrl);
    if (ollamaModels.length > 0) {
      console.log(`  ${chalk.green("●")} ${chalk.bold("ollama")} — ${ollamaModels.length} models available (free, local)`);
      for (const model of ollamaModels.slice(0, 5)) {
        console.log(chalk.dim(`      ${model}`));
      }
      if (ollamaModels.length > 5) {
        console.log(chalk.dim(`      ... and ${ollamaModels.length - 5} more`));
      }
    } else {
      console.log(`  ${chalk.dim("○")} ${chalk.bold("ollama")} — not running (start with: ollama serve)`);
    }

    // OpenAI
    const hasOpenAI = !!(
      process.env.OPENAI_API_KEY ||
      process.env.TERRAIN_OPENAI_API_KEY ||
      process.env.TERRAIN_API_KEY ||
      config.llm?.apiKey
    );
    console.log(
      `  ${hasOpenAI ? chalk.green("●") : chalk.dim("○")} ${chalk.bold("openai")} — ${
        hasOpenAI ? "API key found" : "set OPENAI_API_KEY"
      } (suggested: ${getDefaultModel("openai")})`
    );

    // Anthropic
    const hasAnthropic = !!(
      process.env.ANTHROPIC_API_KEY ||
      process.env.TERRAIN_ANTHROPIC_API_KEY
    );
    console.log(
      `  ${hasAnthropic ? chalk.green("●") : chalk.dim("○")} ${chalk.bold("anthropic")} — ${
        hasAnthropic ? "API key found" : "set ANTHROPIC_API_KEY"
      } (suggested: ${getDefaultModel("anthropic")})`
    );

    // Google
    const hasGoogle = !!(
      process.env.GOOGLE_API_KEY ||
      process.env.TERRAIN_GOOGLE_API_KEY
    );
    console.log(
      `  ${hasGoogle ? chalk.green("●") : chalk.dim("○")} ${chalk.bold("google")} — ${
        hasGoogle ? "API key found" : "set GOOGLE_API_KEY"
      } (suggested: ${getDefaultModel("google")})`
    );

    console.log();
  });
