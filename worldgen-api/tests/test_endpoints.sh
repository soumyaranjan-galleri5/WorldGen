#!/usr/bin/env bash
# ============================================================================
# WorldGen API - curl endpoint tests
# Usage: bash tests/test_endpoints.sh [BASE_URL]
# ============================================================================

BASE_URL="${1:-http://localhost:8000}"
IMAGE_URL="https://acnhsugecvmpsnidprwz.supabase.co/storage/v1/object/public/worldgen/uploads/c7eae759-ef18-41ea-8303-9557b3de8381.jpg"

# Log all output to tests/outputs.log as well as the terminal
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_FILE="$SCRIPT_DIR/outputs.log"
exec > >(tee "$LOG_FILE") 2>&1

echo "WorldGen API endpoint tests — $(date)"
echo "Base URL: $BASE_URL"
echo ""

PASS=0
FAIL=0

check() {
    local label="$1" expected="$2" actual="$3"
    if [ "$actual" = "$expected" ]; then
        echo -e "\033[92mPASS\033[0m $label (status=$actual)"
        ((PASS++))
    else
        echo -e "\033[91mFAIL\033[0m $label (expected=$expected, got=$actual)"
        ((FAIL++))
    fi
}

# ----------------------------------------------------------------------------
echo "=== 1. Health & Root ==="
# ----------------------------------------------------------------------------

STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/")
check "GET /" "200" "$STATUS"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/health")
check "GET /health" "200" "$STATUS"

# ----------------------------------------------------------------------------
echo ""
echo "=== 2. Upload Image ==="
# ----------------------------------------------------------------------------

# Download a test image to a temp file
TMPIMG=$(mktemp /tmp/test_img_XXXXXX.jpg)
curl -s -o "$TMPIMG" "$IMAGE_URL"

# Upload valid image
RESPONSE=$(curl -s -w "\n%{http_code}" \
    -F "file=@${TMPIMG};type=image/jpeg" \
    "$BASE_URL/generate_world/upload")
STATUS=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | sed '$d')
check "POST /generate_world/upload (valid image)" "200" "$STATUS"
echo "  Response: $BODY"

# Upload non-image (should fail with 400)
STATUS=$(curl -s -o /dev/null -w "%{http_code}" \
    -F "file=@${TMPIMG};type=application/json;filename=data.json" \
    "$BASE_URL/generate_world/upload")
check "POST /generate_world/upload (non-image rejected)" "400" "$STATUS"

rm -f "$TMPIMG"

# ----------------------------------------------------------------------------
echo ""
echo "=== 3. Single Image-to-Scene (SSE stream) ==="
# ----------------------------------------------------------------------------

echo "  Streaming events:"
curl -s -N -X POST "$BASE_URL/generate_world/image-to-scene" \
    -H "Content-Type: application/json" \
    -d "{
        \"url\": \"$IMAGE_URL\",
        \"prompt\": \"a scenic landscape\",
        \"mode\": \"i2s\"
    }" | while IFS= read -r line; do
    [ -n "$line" ] && echo "  $line"
done

# ----------------------------------------------------------------------------
echo ""
echo "=== 4. Batch Image-to-Scene (SSE stream) ==="
# ----------------------------------------------------------------------------

echo "  Streaming events:"
BATCH_OUTPUT=$(curl -s -N -X POST "$BASE_URL/generate_world/batch/image-to-scene" \
    -H "Content-Type: application/json" \
    -d "{
        \"items\": [
            {\"url\": \"$IMAGE_URL\", \"prompt\": \"a medieval castle\", \"mode\": \"i2s\"},
            {\"url\": \"$IMAGE_URL\", \"prompt\": \"a futuristic city\", \"mode\": \"i2s\"}
        ]
    }")
echo "$BATCH_OUTPUT" | while IFS= read -r line; do
    [ -n "$line" ] && echo "  $line"
done

# Extract job_id from the last line (done event)
JOB_ID=$(echo "$BATCH_OUTPUT" | grep '"status":"done"' | grep -o '"job_id":"[^"]*"' | head -1 | cut -d'"' -f4)

# ----------------------------------------------------------------------------
echo ""
echo "=== 5. Get Batch Job Status ==="
# ----------------------------------------------------------------------------

if [ -n "$JOB_ID" ]; then
    RESPONSE=$(curl -s -w "\n%{http_code}" "$BASE_URL/generate_world/batch/$JOB_ID")
    STATUS=$(echo "$RESPONSE" | tail -1)
    BODY=$(echo "$RESPONSE" | sed '$d')
    check "GET /generate_world/batch/{job_id}" "200" "$STATUS"
    echo "  Response: $(echo "$BODY" | head -c 200)..."
else
    echo "  Skipped (no job_id from batch)"
fi

# Non-existent job
STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/generate_world/batch/nonexistent-id")
check "GET /generate_world/batch/{job_id} (404)" "404" "$STATUS"

# ----------------------------------------------------------------------------
echo ""
echo "=== 6. Get Single Item Status ==="
# ----------------------------------------------------------------------------

# Extract an item_id from batch output
ITEM_ID=$(echo "$BATCH_OUTPUT" | grep '"item_id"' | grep -o '"item_id":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -n "$ITEM_ID" ]; then
    RESPONSE=$(curl -s -w "\n%{http_code}" "$BASE_URL/generate_world/item/$ITEM_ID")
    STATUS=$(echo "$RESPONSE" | tail -1)
    BODY=$(echo "$RESPONSE" | sed '$d')
    check "GET /generate_world/item/{item_id}" "200" "$STATUS"
    echo "  Response: $BODY"
else
    echo "  Skipped (no item_id from batch)"
fi

# Non-existent item
STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/generate_world/item/nonexistent-id")
check "GET /generate_world/item/{item_id} (404)" "404" "$STATUS"

# ----------------------------------------------------------------------------
echo ""
echo "=== 7. List All Items ==="
# ----------------------------------------------------------------------------

RESPONSE=$(curl -s -w "\n%{http_code}" "$BASE_URL/generate_world/items")
STATUS=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | sed '$d')
check "GET /generate_world/items" "200" "$STATUS"
echo "  Items: $(echo "$BODY" | head -c 200)..."

# ----------------------------------------------------------------------------
echo ""
echo "============================================"
echo "Results: $PASS passed, $FAIL failed"
echo "============================================"
