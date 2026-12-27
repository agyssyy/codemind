#!/usr/bin/env bash
# CodeMind toolchain manager. Run it in any project terminal.
#   tools status          show installed versions
#   tools update          update everything (apt, pip, npm, opencode)
#   tools install <pkg>   e.g. tools install some-cli
set -u
TOOLS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NODE_BIN="$TOOLS_DIR/node/bin"
export PATH="$NODE_BIN:/usr/local/bin:/usr/bin:/bin"

status() {
  printf '%-10s %s\n' "node" "$(node -v 2>/dev/null || echo missing)"
  printf '%-10s %s\n' "npm" "$(npm -v 2>/dev/null || echo missing)"
  printf '%-10s %s\n' "python" "$(python3 --version 2>/dev/null || echo missing)"
  printf '%-10s %s\n' "pip" "$(python3 -m pip --version 2>/dev/null | cut -d' ' -f2 || echo missing)"
  printf '%-10s %s\n' "tsc" "$(tsc --version 2>/dev/null || echo missing)"
  printf '%-10s %s\n' "opencode" "$(opencode --version 2>/dev/null || echo missing)"
  printf '%-10s %s\n' "tree" "$(tree --version 2>/dev/null | head -1 || echo missing)"
  printf '%-10s %s\n' "git" "$(git --version 2>/dev/null || echo missing)"
}

update() {
  echo "== system packages (python, tree, git) =="
  if command -v apt-get >/dev/null 2>&1; then
    apt-get update -qq && apt-get install -y -qq python3 python3-pip tree git 2>&1 | tail -2
  fi
  echo "== python packages =="
  python3 -m pip install --quiet --upgrade pip setuptools wheel 2>&1 | tail -1
  echo "== node packages =="
  npm install -g --prefix "$TOOLS_DIR/node" typescript@latest @opencode/cli@latest --no-audit --no-fund 2>&1 | tail -1
  echo "== done =="
  status
}

case "${1:-status}" in
  status) status ;;
  update) update ;;
  install)
    shift
    if [ $# -eq 0 ]; then echo "usage: tools install <package>"; exit 1; fi
    npm install -g --prefix "$TOOLS_DIR/node" "$@" --no-audit --no-fund 2>&1 | tail -1
    ;;
  *)
    echo "usage: tools [status|update|install <pkg>]"
    exit 1
    ;;
esac
