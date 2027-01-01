@echo off
setlocal
cd /d "%~dp0linuxdoom-1.10"
set "TEMP=%~dp0..\tmp"
set "TMP=%TEMP%"
set EMSDK_QUIET=1
call "%~dp0..\dependencies\emsdk\emsdk_env.bat"
if errorlevel 1 exit /b 1
setlocal EnableDelayedExpansion
set "sources="
for %%f in (*.c) do if not "%%f"=="i_video.c" if not "%%f"=="i_net.c" if not "%%f"=="i_sound.c" set "sources=!sources! %%f"
call emcc !sources! -std=gnu89 -DNORMALUNIX -DLINUX -fwrapv -fno-strict-aliasing -O1 -sUSE_SDL=2 -sSTACK_SIZE=1048576 -sALLOW_MEMORY_GROWTH -sEMULATE_FUNCTION_POINTER_CASTS -sSINGLE_FILE -sEXIT_RUNTIME -sENVIRONMENT=web -sEXPORTED_RUNTIME_METHODS=FS -o ..\doom.js
if errorlevel 1 exit /b 1
node ..\bundle.cjs
