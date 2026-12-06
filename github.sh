#! /usr/bin/bash

# Runs in a cron job, so navigate to the app directory first
cd /var/www/app/

# Store the latest commit hash
BEFORE=$(git rev-parse HEAD)

# Pull the latest changes from remote
git pull origin main --ff-only
# And store the new commit hash
AFTER=$(git rev-parse HEAD)

if [ "$BEFORE" != "$AFTER" ]; then
  # If the commit hashes are different, run npm install to update dependencies
  npm install
  # And restart the app using pm2
  pm2 restart app
fi
