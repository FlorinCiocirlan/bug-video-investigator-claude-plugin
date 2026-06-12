#!/usr/bin/env bash
set -euo pipefail

REPO_URL="https://github.com/FlorinCiocirlan/bug-video-investigator-claude-plugin.git"
DEFAULT_INSTALL_DIR="${HOME}/.claude/bug-video-investigator-claude-plugin"
PLUGIN_NAME="bug-video-investigator"
MARKETPLACE_NAME="bug-video-tools"

info() {
  printf '%s\n' "$*"
}

if ! command -v claude >/dev/null 2>&1; then
  echo "Claude Code CLI is required. Install or update Claude Code, then rerun this script."
  exit 1
fi

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Node.js and npm are required to build the embedded MCP server."
  exit 1
fi

if ! command -v git >/dev/null 2>&1; then
  echo "git is required to clone or update the plugin marketplace repo."
  exit 1
fi

if [[ -f ".claude-plugin/marketplace.json" && -d "plugins/$PLUGIN_NAME" ]]; then
  ROOT="$(pwd)"
else
  ROOT="${BVI_INSTALL_DIR:-$DEFAULT_INSTALL_DIR}"
  if [[ -d "$ROOT/.git" ]]; then
    info "Updating Bug Video Investigator marketplace at $ROOT..."
    git -C "$ROOT" pull --ff-only
  elif [[ -e "$ROOT" ]]; then
    echo "$ROOT already exists but is not a git checkout. Set BVI_INSTALL_DIR to another path or remove it."
    exit 1
  else
    info "Cloning Bug Video Investigator marketplace to $ROOT..."
    mkdir -p "$(dirname "$ROOT")"
    git clone "$REPO_URL" "$ROOT"
  fi
fi

"$ROOT/plugins/$PLUGIN_NAME/scripts/install-deps.sh"

echo "Adding local Claude Code marketplace..."
claude plugin marketplace add "$ROOT" --scope user || true

echo "Installing $PLUGIN_NAME from $MARKETPLACE_NAME..."
claude plugin install "$PLUGIN_NAME@$MARKETPLACE_NAME" --scope user

echo "Installed. Restart Claude Code or run /reload-plugins, then use:"
echo "  /$PLUGIN_NAME:$PLUGIN_NAME"
