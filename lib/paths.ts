import { homedir } from "node:os";
import path from "node:path";

// All persistent state (config.json, scdl.db) lives here.
// Override with SCDL_DATA_DIR (the Docker image sets it to /data).
export function dataDir(): string {
  return process.env.SCDL_DATA_DIR || path.join(homedir(), ".scdl");
}
