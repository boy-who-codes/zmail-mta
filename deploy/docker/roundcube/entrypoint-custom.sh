#!/bin/bash
set -e
echo "Applying HawkMTA custom assets to Roundcube..."
cp -f /tmp/custom-roundcube/styles.min.css /var/www/html/skins/elastic/styles/styles.min.css
cp -f /tmp/custom-roundcube/logo.svg /var/www/html/skins/elastic/images/logo.svg
echo "HawkMTA custom assets successfully installed."
