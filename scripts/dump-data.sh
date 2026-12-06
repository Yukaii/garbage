#!/bin/bash

# Script to extract data files from the orphan 'data' branch to public/ folder
# This is run before build to populate the public/ directory with latest data

set -euo pipefail

echo "🗂️  Dumping data from 'data' branch to public/..."
echo ""

# Check if we're in a git repository
if ! git rev-parse --git-dir > /dev/null 2>&1; then
  echo "❌ Error: Not in a git repository"
  exit 1
fi

# Check if data branch exists
if ! git rev-parse --verify data > /dev/null 2>&1; then
  echo "❌ Error: 'data' branch does not exist"
  exit 1
fi

# Create public directory if it doesn't exist
mkdir -p public

# Dump Taipei City data
echo "📍 Taipei City..."
git show data:trash-collection-points.json > public/trash-collection-points.json
TAIPEI_SIZE=$(du -h public/trash-collection-points.json | cut -f1)
TAIPEI_COUNT=$(jq '.result.results | length' public/trash-collection-points.json)
echo "   ✓ $TAIPEI_COUNT records ($TAIPEI_SIZE)"

# Dump New Taipei City data
echo "📍 New Taipei City..."
git show data:new-taipei-trash-collection-points.json > public/new-taipei-trash-collection-points.json
NTPC_SIZE=$(du -h public/new-taipei-trash-collection-points.json | cut -f1)
NTPC_COUNT=$(jq 'length' public/new-taipei-trash-collection-points.json)
echo "   ✓ $NTPC_COUNT records ($NTPC_SIZE)"

# Dump Keelung City data (optional until initial data refresh is published to data branch)
if git cat-file -e data:keelung-trash-collection-points.json 2>/dev/null; then
  echo "📍 Keelung City..."
  git show data:keelung-trash-collection-points.json > public/keelung-trash-collection-points.json
  KEELUNG_SIZE=$(du -h public/keelung-trash-collection-points.json | cut -f1)
  KEELUNG_COUNT=$(jq 'length' public/keelung-trash-collection-points.json)
  echo "   ✓ $KEELUNG_COUNT records ($KEELUNG_SIZE)"
else
  echo "📍 Keelung City... (not yet on data branch, skipping)"
fi

# Dump Taoyuan City data (optional until initial data refresh is published to data branch)
if git cat-file -e data:taoyuan-trash-collection-points.json 2>/dev/null; then
  echo "📍 Taoyuan City..."
  git show data:taoyuan-trash-collection-points.json > public/taoyuan-trash-collection-points.json
  TAOYUAN_SIZE=$(du -h public/taoyuan-trash-collection-points.json | cut -f1)
  TAOYUAN_COUNT=$(jq 'length' public/taoyuan-trash-collection-points.json)
  echo "   ✓ $TAOYUAN_COUNT records ($TAOYUAN_SIZE)"
else
  echo "📍 Taoyuan City... (not yet on data branch, skipping)"
fi

# Dump Hsinchu City data (optional until initial data refresh is published to data branch)
if git cat-file -e data:hsinchu-trash-collection-points.json 2>/dev/null; then
  echo "📍 Hsinchu City..."
  git show data:hsinchu-trash-collection-points.json > public/hsinchu-trash-collection-points.json
  HSINCHU_SIZE=$(du -h public/hsinchu-trash-collection-points.json | cut -f1)
  HSINCHU_COUNT=$(jq 'length' public/hsinchu-trash-collection-points.json)
  echo "   ✓ $HSINCHU_COUNT records ($HSINCHU_SIZE)"
else
  echo "📍 Hsinchu City... (not yet on data branch, skipping)"
fi

# Dump Taichung City data
echo "📍 Taichung City..."
git show data:taichung-trash-collection-points.json > public/taichung-trash-collection-points.json
TAICHUNG_SIZE=$(du -h public/taichung-trash-collection-points.json | cut -f1)
TAICHUNG_COUNT=$(jq 'length' public/taichung-trash-collection-points.json)
echo "   ✓ $TAICHUNG_COUNT records ($TAICHUNG_SIZE)"

# Dump Kaohsiung City data
echo "📍 Kaohsiung City..."
git show data:kaohsiung-trash-collection-points.json > public/kaohsiung-trash-collection-points.json
KAOHSIUNG_SIZE=$(du -h public/kaohsiung-trash-collection-points.json | cut -f1)
KAOHSIUNG_COUNT=$(jq 'length' public/kaohsiung-trash-collection-points.json)
echo "   ✓ $KAOHSIUNG_COUNT records ($KAOHSIUNG_SIZE)"

# Dump Changhua County data (optional until initial TGOS geocodes are pushed to data branch)
if git cat-file -e data:changhua-trash-collection-points.json 2>/dev/null; then
  echo "📍 Changhua County..."
  git show data:changhua-trash-collection-points.json > public/changhua-trash-collection-points.json
  CHANGHUA_SIZE=$(du -h public/changhua-trash-collection-points.json | cut -f1)
  CHANGHUA_COUNT=$(jq 'length' public/changhua-trash-collection-points.json)
  echo "   ✓ $CHANGHUA_COUNT records ($CHANGHUA_SIZE)"
else
  echo "📍 Changhua County... (not yet on data branch, skipping)"
fi

# Dump Yunlin County data (optional until initial TGOS geocodes are pushed to data branch)
if git cat-file -e data:yunlin-trash-collection-points.json 2>/dev/null; then
  echo "📍 Yunlin County..."
  git show data:yunlin-trash-collection-points.json > public/yunlin-trash-collection-points.json
  YUNLIN_SIZE=$(du -h public/yunlin-trash-collection-points.json | cut -f1)
  YUNLIN_COUNT=$(jq 'length' public/yunlin-trash-collection-points.json)
  echo "   ✓ $YUNLIN_COUNT records ($YUNLIN_SIZE)"
else
  echo "📍 Yunlin County... (not yet on data branch, skipping)"
fi

# Taipei street trash bins, a separate map layer (optional until the first refresh publishes it)
if git cat-file -e data:taipei-street-bins.json 2>/dev/null; then
  echo "🗑️  Taipei street bins..."
  git show data:taipei-street-bins.json > public/taipei-street-bins.json
  echo "   ✓ $(jq 'length' public/taipei-street-bins.json) bins and venues"
else
  echo "🗑️  Taipei street bins... (not yet on data branch, skipping)"
fi

# Route geometries (Valhalla, rebuilt weekly on the data branch), minified for the site
echo "🛣️  Routes..."
ROUTES_TMP=$(mktemp -d)
git archive data routes | tar -x -C "$ROUTES_TMP"
rm -rf public/routes
bun scripts/data/export-routes.ts "$ROUTES_TMP/routes" public/routes
rm -rf "$ROUTES_TMP"

# One-time legacy point-ID maps (src/utils/legacyPointIds.ts), stored on the data branch
echo "🔁 Point-ID migrations..."
rm -rf public/migrations && mkdir -p public/migrations
for file in $(git ls-tree --name-only data migrations/); do
  git show "data:$file" > "public/$file"
done
echo "   ✓ $(ls public/migrations | wc -l | tr -d ' ') files"

# Per-city data dates for the site's "資料更新於" label. meta.json is written by the
# refresh workflow (scripts/data/record-meta.ts); before its first run, fall back to
# each file's last commit on the data branch.
echo "🗓️  Data dates..."
if git cat-file -e data:meta.json 2>/dev/null; then
  git show data:meta.json > public/data-meta.json
else
  {
    echo "{"
    sep=""
    for pair in "taipei:trash-collection-points.json" "new-taipei:new-taipei-trash-collection-points.json" \
                "keelung:keelung-trash-collection-points.json" "taoyuan:taoyuan-trash-collection-points.json" \
                "hsinchu:hsinchu-trash-collection-points.json" "taichung:taichung-trash-collection-points.json" \
                "kaohsiung:kaohsiung-trash-collection-points.json" "changhua:changhua-trash-collection-points.json" \
                "yunlin:yunlin-trash-collection-points.json"; do
      city="${pair%%:*}"; file="${pair#*:}"
      date=$(git log -1 --format=%cI data -- "$file")
      if [ -n "$date" ]; then printf '%s  "%s": { "updatedAt": "%s" }' "$sep" "$city" "$date"; sep=$',\n'; fi
    done
    printf '\n}\n'
  } > public/data-meta.json
fi
jq -c 'map_values(.updatedAt)' public/data-meta.json

# English names for stop data (public/i18n/<city>.json), loaded by the app for en/ko visitors
bun scripts/data/translate-stops.ts

echo ""
echo "✅ Data dumped successfully to public/"
echo ""
echo "📊 Summary:"
echo "   Total files: $(ls -1 public/*trash-collection-points.json 2>/dev/null | wc -l | tr -d ' ')"
echo "   Total size: $(du -sh public/*.json | awk '{sum+=$1} END {print sum}' | numfmt --to=iec-i --suffix=B 2>/dev/null || echo 'N/A')"
echo ""
