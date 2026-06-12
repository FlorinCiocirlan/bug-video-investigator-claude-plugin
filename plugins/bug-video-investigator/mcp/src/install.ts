export type InstallProbe = {
  platform: NodeJS.Platform;
  hasBrew?: boolean;
  hasWinget?: boolean;
  hasChoco?: boolean;
  hasApt?: boolean;
};

export type FfmpegInstallPlan = {
  canAutoInstall: boolean;
  commands: string[];
  message: string;
};

export function getFfmpegInstallPlan(probe: InstallProbe): FfmpegInstallPlan {
  if (probe.platform === "darwin" && probe.hasBrew) {
    return {
      canAutoInstall: true,
      commands: ["brew install ffmpeg"],
      message: "ffmpeg was not found. Install it with Homebrew: brew install ffmpeg"
    };
  }

  if (probe.platform === "win32") {
    if (probe.hasWinget) {
      return {
        canAutoInstall: true,
        commands: ["winget install --id Gyan.FFmpeg -e"],
        message: "ffmpeg was not found. Install it with winget: winget install --id Gyan.FFmpeg -e"
      };
    }
    if (probe.hasChoco) {
      return {
        canAutoInstall: true,
        commands: ["choco install ffmpeg -y"],
        message: "ffmpeg was not found. Install it with Chocolatey: choco install ffmpeg -y"
      };
    }
  }

  if (probe.platform === "linux") {
    if (probe.hasApt) {
      return {
        canAutoInstall: true,
        commands: ["sudo apt-get update", "sudo apt-get install -y ffmpeg"],
        message: "ffmpeg was not found. Install it with apt: sudo apt-get install -y ffmpeg"
      };
    }
    if (probe.hasBrew) {
      return {
        canAutoInstall: true,
        commands: ["brew install ffmpeg"],
        message: "ffmpeg was not found. Install it with Linuxbrew: brew install ffmpeg"
      };
    }
  }

  return {
    canAutoInstall: false,
    commands: [],
    message:
      "Install ffmpeg and ffprobe, then rerun this tool. See https://ffmpeg.org/download.html for platform-specific packages."
  };
}
