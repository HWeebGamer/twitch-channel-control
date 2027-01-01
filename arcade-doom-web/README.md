# DOOM Web Port Workbench

This directory is a separate working copy of the GPL-licensed `linuxdoom-1.10`
source by id Software. See ../arcade-doom-source/GPL.txt for GPL v2.

## Current scope

- Target: Emscripten/WebAssembly for an Electron arcade panel.
- Initial mode: single-player only.
- Web changes (2026-10-26 and later): SDL2 video and keyboard, browser
  frame scheduling, WAD loader compatibility, silent audio and offline play.
- No IWAD or other commercial DOOM data is included here. A user-supplied,
  legally obtained WAD must remain outside the distributable and repository.

## Toolchain

Run build.cmd on Windows with Node.js on PATH, an activated Emscripten
6.0.13 SDK in ../dependencies/emsdk and a writable ../tmp directory.
Emscripten retrieves SDL2 via -sUSE_SDL=2. The build embeds the compiled
module into doom.html. The parent Arcade page supplies a selected IWAD
to the sandboxed frame in memory. Audio and persistent saves are unavailable.
