#!/bin/bash

# Build the demonstration wiki, which the tests use, to wiki/output/index.html

cd "$(dirname "$0")" || exit 1
export TIDDLYWIKI_PLUGIN_PATH="$PWD/../../plugins"
export TIDDLYWIKI_THEME_PATH="$PWD/../../themes"
tiddlywiki wiki --build index
