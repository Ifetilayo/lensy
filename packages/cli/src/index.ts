import { Command } from "commander";
import { scanCommand } from "./commands/scan.js";
import { viewCommand } from "./commands/view.js";
import { configCommand } from "./commands/config.js";

const program = new Command();

program
  .name("terrain")
  .description("Local-first codebase comprehension platform")
  .version("0.1.0");

program.addCommand(scanCommand);
program.addCommand(viewCommand);
program.addCommand(configCommand);

program.parse();
