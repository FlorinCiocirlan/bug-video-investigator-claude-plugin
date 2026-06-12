#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { cleanupOutputDir, extractScenes, installFfmpeg, resolveToolingStatus } from "./ffmpeg.js";

export function jsonToolResult(value: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(value, null, 2)
      }
    ]
  };
}

export function createServer(): McpServer {
  const server = new McpServer({
    name: "local-video-scenes-mcp",
    version: "0.1.0"
  });

  server.registerTool(
    "video.extract_scenes",
    {
      title: "Extract Video Scenes",
      description:
        "Extract timestamped local screenshots from a video using ffmpeg scene detection with fallback sampling. Audio is not analyzed.",
      inputSchema: {
        path: z.string().describe("Path to a local video file."),
        sensitivity: z
          .number()
          .min(0)
          .max(1)
          .optional()
          .describe("Scene-change sensitivity. Default: 0.3."),
        maxFrames: z
          .number()
          .int()
          .min(1)
          .max(500)
          .optional()
          .describe("Maximum returned frames. Default: min(80, max(12, ceil(durationSeconds / 3)))."),
        minGapSeconds: z
          .number()
          .min(0)
          .optional()
          .describe("Minimum gap between returned frames. Default: 1.5."),
        outputDir: z.string().optional().describe("Optional directory for generated screenshots."),
        mode: z
          .enum(["auto", "scene", "sample"])
          .optional()
          .describe("auto uses scene detection then fallback sampling if too sparse.")
      }
    },
    async (args) => jsonToolResult(await extractScenes(args))
  );

  server.registerTool(
    "video.cleanup",
    {
      title: "Cleanup Video Frames",
      description: "Remove a generated video scene output directory.",
      inputSchema: {
        outputDir: z.string().describe("Output directory returned by video.extract_scenes.")
      }
    },
    async (args) => jsonToolResult(await cleanupOutputDir(args.outputDir))
  );

  server.registerTool(
    "video.check_ffmpeg",
    {
      title: "Check ffmpeg",
      description: "Check whether ffmpeg and ffprobe are available and return install guidance if not.",
      inputSchema: {}
    },
    async () => jsonToolResult(await resolveToolingStatus())
  );

  server.registerTool(
    "video.install_ffmpeg",
    {
      title: "Install ffmpeg",
      description:
        "Return or run detected ffmpeg install commands. Dry-run by default; pass execute: true to run package-manager commands.",
      inputSchema: {
        execute: z
          .boolean()
          .optional()
          .describe("Run the detected install commands. Default false returns commands only.")
      }
    },
    async (args) => jsonToolResult(await installFfmpeg({ execute: args.execute }))
  );

  return server;
}

export async function main(): Promise<void> {
  const server = createServer();
  await server.connect(new StdioServerTransport());
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.stack ?? error.message : String(error);
    console.error(message);
    process.exit(1);
  });
}
