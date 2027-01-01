#!/bin/sh
# Xcode Cloud runs this after fetching the repository and before building.
# node_modules and the app's web files aren't kept in git, and the Xcode
# project needs both, so make them here.
set -e

export HOMEBREW_NO_AUTO_UPDATE=1
brew install node

cd "$CI_PRIMARY_REPOSITORY_PATH"
npm ci
npm run ios
