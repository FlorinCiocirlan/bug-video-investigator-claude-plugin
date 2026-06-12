import { access, copyFile, mkdir, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { commandExists, runCommand } from "./command.js";
import {
  applyFramePolicy,
  computeDefaultMaxFrames,
  type ExtractionMode,
  type RawFrame,
  shouldUseFallbackSampling,
  validateExtractScenesInput,
  type ExtractScenesInput,
  type SelectedFrame
} from "./frame-policy.js";
import { getFfmpegInstallPlan, type FfmpegInstallPlan, type InstallProbe } from "./install.js";

export type ToolingStatus =
  | { ok: true }
  | { ok: false; installPlan: FfmpegInstallPlan; missing: string[] };

export type ExtractScenesResult = {
  duration: number;
  sourcePath: string;
  outputDir: string;
  extractionMode: ExtractionMode;
  maxFrames: number;
  performanceEstimate: {
    ffmpegExtractionSeconds: string;
    claudeVisionSeconds: string;
    targetEndToEndSeconds: string;
  };
  warnings: string[];
  frames: SelectedFrame[];
};

type CommandRunner = typeof runCommand;

export type InstallFfmpegOptions = {
  execute?: boolean;
  exists?: (command: string) => Promise<boolean>;
  runner?: CommandRunner;
  platform?: NodeJS.Platform;
};

export type InstallFfmpegResult = {
  executed: boolean;
  commands: string[];
  message: string;
};

export async function resolveToolingStatus(
  exists: (command: string) => Promise<boolean> = commandExists,
  probeOverrides: Partial<InstallProbe> = {}
): Promise<ToolingStatus> {
  const [hasFfmpeg, hasFfprobe, hasBrew, hasWinget, hasChoco, hasApt] = await Promise.all([
    exists("ffmpeg"),
    exists("ffprobe"),
    exists("brew"),
    exists("winget"),
    exists("choco"),
    exists("apt-get")
  ]);

  if (hasFfmpeg && hasFfprobe) {
    return { ok: true };
  }

  const installPlan = getFfmpegInstallPlan({
    platform: process.platform,
    hasBrew,
    hasWinget,
    hasChoco,
    hasApt,
    ...probeOverrides
  });

  return {
    ok: false,
    installPlan,
    missing: [hasFfmpeg ? undefined : "ffmpeg", hasFfprobe ? undefined : "ffprobe"].filter(
      Boolean
    ) as string[]
  };
}

export async function extractScenes(
  input: ExtractScenesInput,
  options: { runner?: CommandRunner } = {}
): Promise<ExtractScenesResult> {
  const request = validateExtractScenesInput(input);
  const runner = options.runner ?? runCommand;
  const sourcePath = resolve(request.path);

  await access(sourcePath);

  const tooling = await resolveToolingStatus();
  if (!tooling.ok) {
    throw new Error(`Missing ${tooling.missing.join(" and ")}. ${tooling.installPlan.message}`);
  }

  const duration = await probeDuration(sourcePath, runner);
  const maxFrames = request.maxFrames ?? computeDefaultMaxFrames(duration);
  const outputDir = resolve(
    request.outputDir ?? join(tmpdir(), "video-context", randomUUID().slice(0, 12))
  );
  await mkdir(outputDir, { recursive: true });

  const warnings: string[] = [];
  let extractionMode: ExtractionMode = "scene";
  let rawFrames: RawFrame[] = [];

  if (request.mode !== "sample") {
    try {
      rawFrames = await extractSceneFrames(sourcePath, outputDir, request.sensitivity, runner);
    } catch (error) {
      if (!isNoSceneFramesError(error) || request.mode === "scene") {
        throw error;
      }
      warnings.push("Scene detection produced no frames; used fallback sampling every 3 seconds.");
      rawFrames = [];
    }
  }

  if (request.mode === "sample" || (request.mode === "auto" && shouldUseFallbackSampling(rawFrames.length))) {
    if (request.mode === "auto" && warnings.length === 0) {
      warnings.push("Scene detection found fewer than 5 frames; used fallback sampling every 3 seconds.");
    }
    extractionMode = "fallback-sampling";
    rawFrames = await extractFallbackFrames(sourcePath, outputDir, duration, runner);
  }

  const selected = applyFramePolicy(rawFrames, { maxFrames, minGapSeconds: request.minGapSeconds });
  const frames = await copySelectedFrames(selected, outputDir);

  return {
    duration,
    sourcePath,
    outputDir,
    extractionMode,
    maxFrames,
    performanceEstimate: {
      ffmpegExtractionSeconds: duration <= 60 ? "1-5" : "varies by duration and resolution",
      claudeVisionSeconds: frames.length <= 25 ? "10-30" : "30+",
      targetEndToEndSeconds: duration <= 60 && frames.length <= 25 ? "under 30" : "best effort"
    },
    warnings,
    frames
  };
}

export async function cleanupOutputDir(outputDir: string): Promise<{ removed: string }> {
  const resolved = resolve(outputDir);
  await rm(resolved, { recursive: true, force: true });
  return { removed: resolved };
}

export async function installFfmpeg(options: InstallFfmpegOptions = {}): Promise<InstallFfmpegResult> {
  const status = await resolveToolingStatus(
    options.exists ?? commandExists,
    options.platform ? { platform: options.platform } : {}
  );

  if (status.ok) {
    return {
      executed: false,
      commands: [],
      message: "ffmpeg and ffprobe are already available."
    };
  }

  if (!status.installPlan.canAutoInstall) {
    return {
      executed: false,
      commands: status.installPlan.commands,
      message: status.installPlan.message
    };
  }

  if (!options.execute) {
    return {
      executed: false,
      commands: status.installPlan.commands,
      message: `${status.installPlan.message}. Pass execute: true to run the command.`
    };
  }

  const runner = options.runner ?? runCommand;
  for (const commandLine of status.installPlan.commands) {
    const [command, ...args] = splitCommandLine(commandLine);
    await runner(command, args);
  }

  return {
    executed: true,
    commands: status.installPlan.commands,
    message: "ffmpeg install command completed. Rerun video.check_ffmpeg to verify availability."
  };
}

export function parseSceneShowinfo(stderr: string, framePattern: string): RawFrame[] {
  const timestamps = [...stderr.matchAll(/pts_time:([0-9.]+)/g)].map((match) => Number(match[1]));
  const scores = [...stderr.matchAll(/scene:([0-9.]+)/g)].map((match) => Number(match[1]));
  return timestamps.map((timestamp, index) => ({
    timestamp,
    path: framePattern.replace("%06d", String(index + 1).padStart(6, "0")),
    sceneScore: scores[index]
  }));
}

export function isNoSceneFramesError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("No filtered frames for output stream") ||
    message.includes("Nothing was written into output file")
  );
}

async function probeDuration(sourcePath: string, runner: CommandRunner): Promise<number> {
  const { stdout } = await runner("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    sourcePath
  ]);
  const duration = Number(stdout.trim());
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error("Input is not a playable video or has no duration");
  }
  return duration;
}

async function extractSceneFrames(
  sourcePath: string,
  outputDir: string,
  sensitivity: number,
  runner: CommandRunner
): Promise<RawFrame[]> {
  const rawDir = join(outputDir, "raw-scene");
  await mkdir(rawDir, { recursive: true });
  const pattern = join(rawDir, "frame_%06d.jpg");
  const filter = `select='gt(scene,${sensitivity})',showinfo,scale='min(1280,iw)':-2`;

  const { stderr } = await runner("ffmpeg", [
    "-hide_banner",
    "-y",
    "-i",
    sourcePath,
    "-vf",
    filter,
    "-vsync",
    "vfr",
    "-q:v",
    "3",
    pattern
  ]);

  const parsed = parseSceneShowinfo(stderr, pattern);
  const files = await existingJpegs(rawDir);
  return parsed.filter((frame) => files.has(frame.path));
}

async function extractFallbackFrames(
  sourcePath: string,
  outputDir: string,
  duration: number,
  runner: CommandRunner
): Promise<RawFrame[]> {
  const rawDir = join(outputDir, "raw-sample");
  await mkdir(rawDir, { recursive: true });
  const pattern = join(rawDir, "frame_%06d.jpg");

  await runner("ffmpeg", [
    "-hide_banner",
    "-y",
    "-i",
    sourcePath,
    "-vf",
    "fps=1/3,scale='min(1280,iw)':-2",
    "-q:v",
    "3",
    pattern
  ]);

  const files = [...(await existingJpegs(rawDir))].sort();
  return files.map((path, index) => ({
    timestamp: Math.min(index * 3, duration),
    path
  }));
}

async function existingJpegs(dir: string): Promise<Set<string>> {
  const names = await readdir(dir);
  return new Set(
    names.filter((name) => name.toLowerCase().endsWith(".jpg")).map((name) => join(dir, name))
  );
}

async function copySelectedFrames(frames: SelectedFrame[], outputDir: string): Promise<SelectedFrame[]> {
  const copied: SelectedFrame[] = [];
  for (const [position, frame] of frames.entries()) {
    const index = position + 1;
    const path = join(outputDir, `frame_${String(index).padStart(4, "0")}.jpg`);
    await copyFile(frame.path, path);
    copied.push({ ...frame, index, path });
  }
  return copied;
}

function splitCommandLine(commandLine: string): string[] {
  return commandLine.split(/\s+/).filter(Boolean);
}
