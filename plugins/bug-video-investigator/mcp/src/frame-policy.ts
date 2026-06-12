export type ExtractionMode = "scene" | "fallback-sampling";

export type RawFrame = {
  timestamp: number;
  path: string;
  sceneScore?: number;
};

export type SelectedFrame = RawFrame & {
  index: number;
};

export type ExtractScenesInput = {
  path?: unknown;
  sensitivity?: unknown;
  maxFrames?: unknown;
  minGapSeconds?: unknown;
  outputDir?: unknown;
  mode?: unknown;
};

export type ValidatedExtractScenesInput = {
  path: string;
  sensitivity: number;
  maxFrames?: number;
  minGapSeconds: number;
  outputDir?: string;
  mode: "auto" | "scene" | "sample";
};

export function computeDefaultMaxFrames(durationSeconds: number): number {
  return Math.min(80, Math.max(12, Math.ceil(durationSeconds / 3)));
}

export function applyFramePolicy(
  frames: RawFrame[],
  options: { maxFrames: number; minGapSeconds: number }
): SelectedFrame[] {
  const sorted = [...frames].sort((a, b) => a.timestamp - b.timestamp);
  const gapFiltered: RawFrame[] = [];

  for (const frame of sorted) {
    const previous = gapFiltered[gapFiltered.length - 1];
    if (!previous || frame.timestamp - previous.timestamp >= options.minGapSeconds) {
      gapFiltered.push(frame);
    }
  }

  const capped = capEvenly(gapFiltered, options.maxFrames);
  return capped.map((frame, index) => ({ ...frame, index: index + 1 }));
}

export function shouldUseFallbackSampling(sceneFrameCount: number): boolean {
  return sceneFrameCount < 5;
}

export function validateExtractScenesInput(input: ExtractScenesInput): ValidatedExtractScenesInput {
  if (typeof input.path !== "string" || input.path.trim() === "") {
    throw new Error("path is required");
  }

  const sensitivity = input.sensitivity === undefined ? 0.3 : input.sensitivity;
  if (typeof sensitivity !== "number" || sensitivity <= 0 || sensitivity >= 1) {
    throw new Error("sensitivity must be between 0 and 1");
  }

  const maxFrames = input.maxFrames;
  if (
    maxFrames !== undefined &&
    (typeof maxFrames !== "number" || !Number.isInteger(maxFrames) || maxFrames < 1 || maxFrames > 500)
  ) {
    throw new Error("maxFrames must be between 1 and 500");
  }

  const minGapSeconds = input.minGapSeconds === undefined ? 1.5 : input.minGapSeconds;
  if (typeof minGapSeconds !== "number" || minGapSeconds < 0) {
    throw new Error("minGapSeconds must be at least 0");
  }

  const outputDir = input.outputDir;
  if (outputDir !== undefined && (typeof outputDir !== "string" || outputDir.trim() === "")) {
    throw new Error("outputDir must be a non-empty string");
  }

  const mode = input.mode === undefined ? "auto" : input.mode;
  if (mode !== "auto" && mode !== "scene" && mode !== "sample") {
    throw new Error("mode must be one of auto, scene, or sample");
  }

  return {
    path: input.path,
    sensitivity,
    maxFrames,
    minGapSeconds,
    outputDir,
    mode
  };
}

function capEvenly<T>(items: T[], maxItems: number): T[] {
  if (items.length <= maxItems) {
    return items;
  }
  if (maxItems === 1) {
    return [items[0]];
  }

  const result: T[] = [];
  const lastIndex = items.length - 1;
  for (let i = 0; i < maxItems; i += 1) {
    const sourceIndex = Math.round((i * lastIndex) / (maxItems - 1));
    result.push(items[sourceIndex]);
  }
  return result;
}
