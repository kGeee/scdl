import { promises as fs } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const CONFIG_DIR = path.join(homedir(), ".scdl");
const CONFIG_PATH = path.join(CONFIG_DIR, "config.json");

export interface AppConfig {
  sldlPath: string;
  ytDlpPath: string;
  ffmpegPath: string;
  downloadDir: string;
  sldlConfig: string;
  soulseekUser: string;
  soulseekPass: string;
  spotifyId: string;
  spotifySecret: string;
  spotifyToken: string;
  youtubeKey: string;
  cookiesFromBrowser: string;
  cookiesFile: string;
  soundcloudOAuthToken: string;
}

const DEFAULTS: AppConfig = {
  sldlPath: "/Users/kevingeorge/Downloads/sldl_osx-arm64/sldl",
  ytDlpPath: "/Library/Frameworks/Python.framework/Versions/3.10/bin/yt-dlp",
  ffmpegPath: "/opt/homebrew/bin/ffmpeg",
  downloadDir: path.join(homedir(), "Music", "scdl-downloads"),
  sldlConfig: "/Users/kevingeorge/Downloads/sldl_osx-arm64/sldl.conf",
  soulseekUser: "",
  soulseekPass: "",
  spotifyId: "",
  spotifySecret: "",
  spotifyToken: "",
  youtubeKey: "",
  cookiesFromBrowser: "",
  cookiesFile: "",
  soundcloudOAuthToken: "",
};

let cache: AppConfig | null = null;

export async function getConfig(): Promise<AppConfig> {
  if (cache) return cache;
  try {
    const raw = await fs.readFile(CONFIG_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<AppConfig>;
    cache = { ...DEFAULTS, ...parsed };
  } catch {
    cache = { ...DEFAULTS };
  }
  await fs.mkdir(cache.downloadDir, { recursive: true }).catch(() => {});
  return cache;
}

export async function saveConfig(next: Partial<AppConfig>): Promise<AppConfig> {
  const current = await getConfig();
  const merged: AppConfig = { ...current, ...next };
  await fs.mkdir(CONFIG_DIR, { recursive: true });
  await fs.writeFile(CONFIG_PATH, JSON.stringify(merged, null, 2));
  cache = merged;
  await fs.mkdir(merged.downloadDir, { recursive: true }).catch(() => {});
  return merged;
}

export function configPath() {
  return CONFIG_PATH;
}
