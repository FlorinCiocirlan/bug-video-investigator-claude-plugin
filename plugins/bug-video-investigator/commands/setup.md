---
description: Build/check the embedded video MCP and confirm before installing ffmpeg when missing
---

Run the plugin dependency setup script:

```bash
"${CLAUDE_PLUGIN_ROOT}/scripts/install-deps.sh"
```

This script builds the embedded MCP server, checks for `ffmpeg` and `ffprobe`, and asks for confirmation before installing ffmpeg through a detected package manager.

