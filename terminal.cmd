@echo off
cd /d "%~dp0"
if exist ".tools\node-dir.txt" set /p COOKLY_NODE_DIR=<".tools\node-dir.txt"
if defined COOKLY_NODE_DIR set "PATH=%CD%\.tools\%COOKLY_NODE_DIR%;%PATH%"
cmd /k
