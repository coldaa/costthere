#!/bin/sh
# Starts Google's Chrome DevTools MCP server for Claude Code (see .mcp.json).
# It gives an agent DevTools: performance traces with Core Web Vitals
# insights, network requests, console messages, device and network emulation.
# The Playwright suite in e2e/ stays the regression test that CI runs.
#
# A laptop launches its own Chrome. A machine with no display (a Claude Code
# cloud session, CI) runs headless, using the Chromium that Playwright ships
# there. --isolated starts every session with a clean, throwaway profile.
set -e

args="--isolated --no-usage-statistics"

if [ "$(uname)" = "Linux" ] && [ -z "$DISPLAY" ] && [ -z "$WAYLAND_DISPLAY" ]; then
  args="$args --headless --chromeArg=--no-sandbox"
  if [ -x /opt/pw-browsers/chromium ]; then
    args="$args --executablePath=/opt/pw-browsers/chromium"
  fi
fi

# shellcheck disable=SC2086
exec npx -y chrome-devtools-mcp@1 $args "$@"
