#!/usr/bin/env bash
set -euo pipefail

PLUGIN_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MCP_ROOT="$PLUGIN_ROOT/mcp"

info() {
  printf '%s\n' "$*"
}

confirm() {
  local prompt="$1"
  local answer
  printf '%s [y/N] ' "$prompt"
  read -r answer || true
  case "$answer" in
    y|Y|yes|YES) return 0 ;;
    *) return 1 ;;
  esac
}

command_exists() {
  command -v "$1" >/dev/null 2>&1
}

install_mcp() {
  info "Installing embedded MCP dependencies..."
  (cd "$MCP_ROOT" && npm install && npm run build)
}

detect_ffmpeg_command() {
  if [[ "$(uname -s)" == "Darwin" ]] && command_exists brew; then
    printf '%s\n' "brew install ffmpeg"
    return 0
  fi

  if [[ "$(uname -s)" == "Linux" ]]; then
    if command_exists apt-get; then
      printf '%s\n' "sudo apt-get update && sudo apt-get install -y ffmpeg"
      return 0
    fi
    if command_exists brew; then
      printf '%s\n' "brew install ffmpeg"
      return 0
    fi
  fi

  case "${OS:-}" in
    Windows_NT)
      if command_exists winget; then
        printf '%s\n' "winget install --id Gyan.FFmpeg -e"
        return 0
      fi
      if command_exists choco; then
        printf '%s\n' "choco install ffmpeg -y"
        return 0
      fi
      ;;
  esac

  return 1
}

check_ffmpeg() {
  if command_exists ffmpeg && command_exists ffprobe; then
    info "ffmpeg and ffprobe are available."
    return 0
  fi

  info "ffmpeg and/or ffprobe are missing."
  info "This plugin needs both for local video frame extraction."

  if install_cmd="$(detect_ffmpeg_command)"; then
    info ""
    info "Detected install command:"
    info "  $install_cmd"
    if confirm "Run this command now?"; then
      eval "$install_cmd"
    else
      info "Skipped ffmpeg install. You can run this later:"
      info "  $install_cmd"
    fi
  else
    info "No supported package manager was detected. Install ffmpeg manually from https://ffmpeg.org/download.html"
  fi
}

install_mcp
check_ffmpeg
info "Dependency setup finished."

