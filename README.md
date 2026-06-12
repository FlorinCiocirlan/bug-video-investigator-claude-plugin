# Bug Video Investigator Claude Code Plugin

Bug Video Investigator helps developers debug bugs from local screen recordings. It extracts timestamped frames locally with `ffmpeg`, asks Claude Code to inspect the current repository, and returns a strict systematic debugging report in chat.

It is designed for this workflow:

```text
bug recording
  -> local frame extraction
  -> visual evidence
  -> repo investigation
  -> root-cause hypothesis
  -> recommended next steps
```

It does not transcribe audio, upload video, write files, create implementation plans, or edit code unless the user explicitly asks for implementation after the investigation.

## Install

One command:

```bash
curl -fsSL https://raw.githubusercontent.com/FlorinCiocirlan/bug-video-investigator-claude-plugin/main/scripts/install.sh | bash
```

The installer clones or updates this marketplace at:

```text
~/.claude/bug-video-investigator-claude-plugin
```

You can choose a different install directory:

```bash
curl -fsSL https://raw.githubusercontent.com/FlorinCiocirlan/bug-video-investigator-claude-plugin/main/scripts/install.sh | BVI_INSTALL_DIR="$HOME/dev/bug-video-investigator-claude-plugin" bash
```

Manual local install:

```bash
git clone https://github.com/FlorinCiocirlan/bug-video-investigator-claude-plugin.git
cd bug-video-investigator-claude-plugin
./scripts/install.sh
```

The installer:

- builds the embedded MCP server
- adds this repo as a local Claude Code marketplace
- installs `bug-video-investigator`
- checks `ffmpeg` and `ffprobe`
- asks before running any package-manager command to install ffmpeg

## Marketplace Install

From Claude Code, you can add the marketplace directly after the repo is published:

```text
/plugin marketplace add FlorinCiocirlan/bug-video-investigator-claude-plugin
/plugin install bug-video-investigator@bug-video-tools
```

Then run dependency setup from the cloned repo:

```bash
./plugins/bug-video-investigator/scripts/install-deps.sh
```

Or, after installing the plugin, run the namespaced setup command inside Claude Code:

```text
/bug-video-investigator:setup
```

## Use

Open Claude Code in the repository that likely contains the bug, then invoke:

```text
/bug-video-investigator:bug-video-investigator
Analyze this bug recording: /absolute/path/to/screen-recording.mov
```

The plugin assumes the current Claude Code workspace is the relevant repository.

## Included MCP Tools

The embedded MCP server exposes:

- `video.extract_scenes`
- `video.cleanup`
- `video.check_ffmpeg`
- `video.install_ffmpeg`

Only extracted screenshots are analyzed by Claude. The original video stays local.

## Report Shape

The skill returns a strict report:

- Recording facts
- Observed user flow
- Visible failure or suspicious behavior
- Technical clues from the recording
- Repo investigation
- Root-cause hypothesis
- Recommended next steps

## Development

Build the embedded MCP:

```bash
cd plugins/bug-video-investigator/mcp
npm install
npm run typecheck
npm run build
```

Validate the plugin and marketplace:

```bash
claude plugin validate ./plugins/bug-video-investigator
claude plugin validate .
```
