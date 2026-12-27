# https://github.com/astral-sh/uv/releases
FROM ghcr.io/astral-sh/uv:0.14.0@sha256:63f073253f2826c7776cfd6072c08003422c4ada0ed87c7edc734ad2358f2c7f AS uv

# https://hub.docker.com/_/debian/tags?name=trixie
FROM docker.io/library/debian:trixie-20261218-slim@sha256:faa19aad47c2bab02ff384beff2e98af8a452d6a089015a639b502e123d48979

ARG USERNAME=developer
# Single volume (see devcontainer.json mounts) holding shell history, the Claude Code config and login,
# and the Playwright browsers
ARG STATE_FOLDER=/home/${USERNAME}/.devcontainer-state
# Volume for npm run tts: the speech model, its Python and packages
ARG TTS_FOLDER=/home/${USERNAME}/.tts-cache
ARG USER_UID=1000
ARG USER_GID=1000
ARG TZ=Europe/Berlin
# https://nodejs.org/en/about/previous-releases
# package.json requires Node 26 or newer
# renovate: datasource=node-version depName=node
ARG NODE_VERSION=26.15.1
# https://github.com/npm/cli/releases
# Installed over the Node-bundled npm, because Node no longer bumps npm majors within a release line.
# renovate: datasource=npm depName=npm
ARG NPM_VERSION=12.2.3
# https://github.com/microsoft/playwright/releases
# Keep in sync with @playwright/test in package.json.
# renovate: datasource=npm depName=playwright
ARG PLAYWRIGHT_VERSION=1.66.1

# DEVCONTAINER: signal to processes that they run in the dev container
# CLAUDE_CONFIG_DIR: Claude Code settings, sessions and the subscription login live on the state volume
# PLAYWRIGHT_BROWSERS_PATH: the browser lives on the state volume, so a new container does not download it again
# HF_HOME, UV_*: what npm run tts downloads lives on the TTS volume.
ENV TZ=${TZ} \
    EDITOR=nano \
    VISUAL=nano \
    DEVCONTAINER=true \
    HISTFILE=${STATE_FOLDER}/bash_history \
    CLAUDE_CONFIG_DIR=${STATE_FOLDER}/claude \
    PLAYWRIGHT_BROWSERS_PATH=${STATE_FOLDER}/ms-playwright \
    HF_HOME=${TTS_FOLDER}/huggingface \
    UV_CACHE_DIR=${TTS_FOLDER}/uv \
    UV_PYTHON_INSTALL_DIR=${TTS_FOLDER}/python \
    UV_PROJECT_ENVIRONMENT=${TTS_FOLDER}/venv \
    NPM_CONFIG_PREFIX=/home/${USERNAME}/.npm-global \
    PATH="/home/${USERNAME}/.local/bin:/home/${USERNAME}/.npm-global/bin:$PATH"

RUN apt-get update && apt-get install -y --no-install-recommends \
    # common utilities
    ca-certificates curl git jq nano unzip zip htop xz-utils procps python3 \
    # the Claude Code sandbox
    bubblewrap socat \
    # ssh client so git can push via the host's ssh-agent (VS Code forwards SSH_AUTH_SOCK, no keys live in here)
    openssh-client \
    # pdftoppm/pdftotext, so Claude Code can read PDF pages
    poppler-utils \
    # npm run tts writes the recordings with it
    ffmpeg \
    # draws the check marks in the pictures in docs/, like in .github/workflows/pages.yml
    fonts-dejavu-core \
    # the official Node.js binaries link against it since Node 26, the slim image doesn't ship it
    libatomic1 \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

# Install Node.js, checked against the release's SHASUMS256.txt.
# Node calls amd64 "x64".
RUN ARCH="$(dpkg --print-architecture)" \
    && case "${ARCH}" in amd64) ARCH=x64 ;; esac \
    && FILE="node-v${NODE_VERSION}-linux-${ARCH}.tar.xz" \
    && cd /tmp \
    && curl -fsSLO "https://nodejs.org/dist/v${NODE_VERSION}/SHASUMS256.txt" \
    && curl -fsSLO "https://nodejs.org/dist/v${NODE_VERSION}/${FILE}" \
    && grep " ${FILE}\$" SHASUMS256.txt | sha256sum -c - \
    && tar -xJf "${FILE}" -C /usr/local --strip-components=1 \
    && rm "${FILE}" SHASUMS256.txt

COPY --from=uv /uv /uvx /usr/local/bin/

RUN groupadd --gid ${USER_GID} ${USERNAME} \
    && useradd --uid ${USER_UID} --gid ${USER_GID} --create-home --shell /bin/bash ${USERNAME} \
    && mkdir -p ${CLAUDE_CONFIG_DIR} ${TTS_FOLDER} \
    && touch ${HISTFILE} \
    && chown -R ${USERNAME}:${USERNAME} ${STATE_FOLDER} ${TTS_FOLDER}

# System libraries of Chromium, which require root.
# The browser itself comes with updateContentCommand in devcontainer.json, so it always fits package.json.
RUN npx --yes playwright@${PLAYWRIGHT_VERSION} install-deps chromium \
    && rm -rf /var/lib/apt/lists/* /root/.npm

USER ${USERNAME}

# Install pinned npm into NPM_CONFIG_PREFIX, which precedes /usr/local/bin on PATH and thus shadows the Node-bundled npm
RUN npm install -g npm@${NPM_VERSION}

# Debian's ~/.profile puts ~/.local/bin first on PATH in login shells.
# PATH is complete from ENV above, so the profile only sources .bashrc.
RUN printf '%s\n' 'if [ -n "$BASH_VERSION" ] && [ -f "$HOME/.bashrc" ]; then . "$HOME/.bashrc"; fi' \
        > /home/${USERNAME}/.profile

# Install Claude Code (version not pinned since postStartCommand in devcontainer.json updates it).
# Log in once with /login (claude.ai subscription).
RUN curl -fsSL https://claude.ai/install.sh | bash \
    && claude plugin marketplace add anthropics/claude-plugins-official

WORKDIR /workspace
