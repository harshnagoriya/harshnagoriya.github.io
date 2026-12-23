#!/bin/bash
# macOS developer bootstrap. Run with /bin/bash as your normal user.
# Options: --dry-run (preview), --model (also download GPT-OSS), --minimal.
set -euo pipefail
preview=0
model=0
full=1
for arg in "$@"; do
  case "$arg" in
    --dry-run) preview=1 ;;
    --model) model=1 ;;
    --minimal) full=0 ;;
    --help|-h) echo 'Usage: /bin/bash mac-setup.sh [--dry-run] [--minimal] [--model]'; exit 0 ;;
    *) echo "Unknown option: $arg" >&2; exit 2 ;;
  esac
done

packages=(git gh mise uv wget jq ripgrep fd fzf bat tree shellcheck)
runtimes=(python@3.13 java@temurin-21 node@24)
apps=(visual-studio-code firefox)
extensions=(ms-python.python ms-python.vscode-pylance vscjava.vscode-java-pack
  dbaeumer.vscode-eslint esbenp.prettier-vscode)
if (( full )); then
  packages+=(git-delta lazygit zoxide eza btop tmux neovim yq httpie
    cmake ninja pkgconf openssl@3 libpq redis awscli kubernetes-cli helm
    k9s opentofu ollama ruff pre-commit)
  runtimes+=(go@latest maven@3 gradle@9 pnpm@10)
  apps+=(iterm2 docker-desktop postman dbeaver-community
    font-jetbrains-mono-nerd-font)
  extensions+=(golang.go charliermarsh.ruff redhat.vscode-yaml
    ms-vscode-remote.remote-containers ms-vscode-remote.remote-ssh
    ms-toolsai.jupyter tamasfe.even-better-toml editorconfig.editorconfig)
elif (( model )); then
  packages+=(ollama)
fi
echo "Base: Apple Command Line Tools, Homebrew, Oh My Zsh"
echo "Homebrew: ${packages[*]}"
echo "mise global defaults: ${runtimes[*]}"
echo "Applications: ${apps[*]}"
echo "VS Code extensions: ${extensions[*]}"
echo "Shell: configure ~/.zprofile and ~/.zshrc. Back up existing files before edits."
if (( model )); then echo 'Download gpt-oss:20b (~14 GB)'; fi
if (( preview )); then exit 0; fi
die() { echo "ERROR: $*" >&2; exit 1; }
[[ $(uname -s) == Darwin ]] || die 'Run this on macOS.'
(( EUID != 0 )) || die 'Run as your own account, without sudo.'
[[ -t 0 ]] || die 'Run interactively in Terminal.'
cd "$HOME"
case "$(uname -m)" in
  arm64) prefix=/opt/homebrew ;;
  x86_64)
    [[ $(sysctl -in sysctl.proc_translated 2>/dev/null || true) != 1 ]] ||
      die 'Reopen Terminal without Rosetta.'
    prefix=/usr/local ;;
  *) die 'Unsupported architecture.' ;;
esac
echo 'You may be prompted for your Mac password and Apple installer approval.'
if ! xcode-select -p >/dev/null 2>&1 || ! xcrun --find clang >/dev/null 2>&1; then
  xcode-select --install || true
  read -r -p 'Finish the Apple Command Line Tools installation, then press Return. ' answer
  xcrun --find clang >/dev/null || die 'Finish installing Command Line Tools and rerun.'
fi
if [[ ! -x "$prefix/bin/brew" ]]; then
  installer=$(mktemp -t mac-dev-brew)
  trap 'rm -f "$installer"' EXIT
  curl -fsSL --retry 3 https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh -o "$installer"
  /bin/bash "$installer"
  rm -f "$installer"
  trap - EXIT
fi
[[ -x "$prefix/bin/brew" ]] || die 'Homebrew installation incomplete.'
brew_env=$("$prefix/bin/brew" shellenv bash)
eval "$brew_env"
stamp="$(date +%Y%m%d-%H%M%S)-$$"
backup() {
  if [[ -f "$1" ]]; then
    cp -pL "$1" "$1.before-mac-setup.$stamp"
    echo "Saved $1.before-mac-setup.$stamp"
  fi
}
# Append only once. Leave the user's other shell settings in place.
append_block() {
  local file="$1" marker="# mac-setup.sh: $2" body
  body=$(cat)
  if [[ -f "$file" ]] && grep -Fqx "$marker" "$file"; then return 0; fi
  backup "$file"
  printf '\n%s\n%s\n' "$marker" "$body" >> "$file"
}
append_block "$HOME/.zprofile" homebrew <<EOF
eval "\$($prefix/bin/brew shellenv zsh)"
EOF
failed=()
attempt() {
  local label="$1"
  shift
  echo "==> $label"
  if ! "$@"; then
    echo "Failed: $label" >&2
    failed+=("$label")
  fi
  return 0
}
attempt 'Homebrew update' brew update
export HOMEBREW_NO_AUTO_UPDATE=1
for item in "${packages[@]}"; do
  if [[ -z $(brew list --formula --versions "$item" 2>/dev/null || true) ]]; then
    attempt "$item" brew install --formula "$item"
  fi
done
if [[ -x "$prefix/bin/mise" ]]; then
  config="${MISE_GLOBAL_CONFIG_FILE:-${XDG_CONFIG_HOME:-$HOME/.config}/mise/config.toml}"
  backup "$config"
  for tool in "${runtimes[@]}"; do
    attempt "$tool" mise use --global "$tool"
  done
else
  failed+=("mise unavailable, skipped runtimes")
fi
omz="$HOME/.oh-my-zsh"
if [[ ! -e "$omz" ]]; then
  attempt 'Oh My Zsh' git clone --depth=1 https://github.com/ohmyzsh/ohmyzsh.git "$omz"
fi
append_block "$HOME/.zshrc" development <<'ZSH'
if [[ -x /opt/homebrew/bin/brew ]]; then
  eval "$(/opt/homebrew/bin/brew shellenv zsh)"
elif [[ -x /usr/local/bin/brew ]]; then
  eval "$(/usr/local/bin/brew shellenv zsh)"
fi
if [[ -z ${ZSH:-} && -f "$HOME/.oh-my-zsh/oh-my-zsh.sh" ]]; then
  export ZSH="$HOME/.oh-my-zsh"
  ZSH_THEME="robbyrussell"
  plugins=(git)
  source "$ZSH/oh-my-zsh.sh"
fi
[[ -d "$HOMEBREW_PREFIX/opt/libpq/bin" ]] && export PATH="$HOMEBREW_PREFIX/opt/libpq/bin:$PATH"
if command -v zoxide >/dev/null; then eval "$(zoxide init zsh)"; fi
if command -v mise >/dev/null; then eval "$(mise activate zsh)"; fi
ZSH
attempt 'Zsh syntax' /bin/zsh -n "$HOME/.zshrc"
for app in "${apps[@]}"; do
  if [[ -z $(brew list --cask --versions "$app" 2>/dev/null || true) ]]; then
    attempt "$app" brew install --cask "$app"
  fi
done
codebin="/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code"
if [[ -x "$codebin" ]]; then
  for ext in "${extensions[@]}"; do
    attempt "$ext" "$codebin" --install-extension "$ext"
  done
else
  failed+=("VS Code CLI missing, skipped extensions")
fi
if (( model )); then
  export OLLAMA_HOST=127.0.0.1:11434
  server_pid=''
  if ! ollama list >/dev/null 2>&1; then
    ollama serve &
    server_pid=$!
    trap 'kill "$server_pid" 2>/dev/null || true' EXIT
    for ((i=0; i<30; i++)); do
      if ollama list >/dev/null 2>&1; then break; fi
      sleep 1
    done
  fi
  attempt 'GPT-OSS download' ollama pull gpt-oss:20b
  if [[ -n "$server_pid" ]]; then
    kill "$server_pid" 2>/dev/null || true
    trap - EXIT
  fi
fi
echo 'Checking core tools...'
for cmd in python java javac node npm; do
  attempt "$cmd version" mise exec -- "$cmd" --version
done
echo 'Open a new Terminal window to load the configuration.'
if (( ${#failed[@]} )); then
  printf 'Review and rerun after fixing these items:\n'
  printf '  - %s\n' "${failed[@]}"
  exit 1
fi
echo 'Setup complete.'
