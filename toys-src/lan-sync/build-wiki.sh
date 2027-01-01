#!/bin/bash

# Build the demonstration wiki, which the tests use

cd "$(dirname "$0")/../.."
export TIDDLYWIKI_PLUGIN_PATH="$PWD/plugins"
tiddlywiki demo-wikis/lan-sync --build index
