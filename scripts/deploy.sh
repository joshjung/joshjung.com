#!/usr/bin/env bash
# Upload the site to S3 and clear the CloudFront cache.
# Usage: npm run deploy
set -euo pipefail

# Don't open the AWS CLI pager (less), which waits for "q" after the cache-invalidation table prints.
export AWS_PAGER=""

BUCKET="joshjung-com"
REGION="us-east-2"
DISTRIBUTION_ID="E1A8RSCWPDQOKZ"

cd "$(dirname "$0")/.."

EXCLUDES=(
  --exclude ".git/*"
  --exclude ".gitignore"
  --exclude "node_modules/*"
  --exclude "scripts/*"
  --exclude "package.json"
  --exclude "package-lock.json"
  --exclude "Readme.md"
  --exclude ".DS_Store"
)

echo "Uploading static assets (cached 1 day)..."
aws s3 sync . "s3://$BUCKET/" --region "$REGION" "${EXCLUDES[@]}" \
  --exclude "*.html" \
  --cache-control "public, max-age=86400"

echo "Uploading HTML (always revalidated)..."
aws s3 sync . "s3://$BUCKET/" --region "$REGION" "${EXCLUDES[@]}" \
  --exclude "*" --include "*.html" \
  --cache-control "no-cache"

echo "Clearing CloudFront cache..."
aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION_ID" --paths "/*" \
  --query 'Invalidation.{Id:Id,Status:Status}' --output table

echo "Done: https://joshjung.com"
