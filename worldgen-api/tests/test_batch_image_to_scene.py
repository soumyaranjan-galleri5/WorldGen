"""
Tests for POST /generate_world/batch/image-to-scene

Verifies that the batch endpoint:
- Streams SSE events in the correct order
- Produces splat generations (status=completed with splat_url) for each item
- Persists results to the database
- Handles partial failures gracefully
"""

import json
import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from httpx import AsyncClient, ASGITransport

from main import app


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

async def collect_sse_events(response) -> list[dict]:
    """Read all newline-delimited JSON events from a streaming response."""
    events = []
    body = b""
    async for chunk in response.aiter_bytes():
        body += chunk
    for line in body.decode().strip().split("\n"):
        line = line.strip()
        if line:
            events.append(json.loads(line))
    return events


BATCH_PAYLOAD = {
    "items": [
        {"url": "https://example.com/image1.png", "prompt": "a medieval castle"},
        {"url": "https://example.com/image2.png", "prompt": "a futuristic city"},
        {"url": "https://example.com/image3.png", "prompt": "an underwater temple"},
    ]
}


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_batch_i2s_produces_splat_for_every_item(
    mock_worldgen_class, mock_download_image, mock_upload, mock_db
):
    """Each item in the batch must result in a completed splat generation."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post(
            "/generate_world/batch/image-to-scene",
            json=BATCH_PAYLOAD,
            timeout=30,
        )

    assert response.status_code == 200
    events = await collect_sse_events(response)

    item_events = [e for e in events if "index" in e]
    assert len(item_events) == 3, f"Expected 3 item results, got {len(item_events)}"

    for ie in item_events:
        assert ie["status"] == "completed", f"Item {ie['index']} not completed: {ie}"
        assert ie["splat_url"].endswith(".ply")
        assert "item_id" in ie


@pytest.mark.asyncio
async def test_batch_i2s_streams_correct_event_order(
    mock_worldgen_class, mock_download_image, mock_upload, mock_db
):
    """SSE events must follow: loading_model -> processing -> per-item -> done."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post(
            "/generate_world/batch/image-to-scene",
            json=BATCH_PAYLOAD,
            timeout=30,
        )

    events = await collect_sse_events(response)
    statuses = [e.get("status") for e in events]

    assert statuses[0] == "loading_model"
    assert "job_id" in events[0]

    assert statuses[1] == "processing"
    assert events[1]["total"] == 3

    assert statuses[-1] == "done"
    assert "results" in events[-1]
    assert events[-1]["job_id"] == "test-job-id-123"


@pytest.mark.asyncio
async def test_batch_i2s_done_event_contains_all_splat_urls(
    mock_worldgen_class, mock_download_image, mock_upload, mock_db
):
    """The final 'done' event must list splat_url for every completed item."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post(
            "/generate_world/batch/image-to-scene",
            json=BATCH_PAYLOAD,
            timeout=30,
        )

    events = await collect_sse_events(response)
    done_event = events[-1]

    assert done_event["status"] == "done"
    results = done_event["results"]
    assert len(results) == 3

    for r in results:
        assert "splat_url" in r
        assert r["splat_url"].endswith(".ply")
        assert "item_id" in r
        assert "index" in r

    indices = sorted(r["index"] for r in results)
    assert indices == [0, 1, 2]


@pytest.mark.asyncio
async def test_batch_i2s_calls_worldgen_per_item(
    mock_worldgen_class, mock_download_image, mock_upload, mock_db
):
    """WorldGen.generate_world must be called once per batch item."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        await client.post(
            "/generate_world/batch/image-to-scene",
            json=BATCH_PAYLOAD,
            timeout=30,
        )

    instance = mock_worldgen_class._instance
    assert instance.generate_world.call_count == 3

    for c in instance.generate_world.call_args_list:
        assert "image" in c.kwargs
        assert "prompt" in c.kwargs


@pytest.mark.asyncio
async def test_batch_i2s_saves_splat_files(
    mock_worldgen_class, mock_download_image, mock_upload, mock_db
):
    """splat.save() must be called for every generated splat."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        await client.post(
            "/generate_world/batch/image-to-scene",
            json=BATCH_PAYLOAD,
            timeout=30,
        )

    splat = mock_worldgen_class._splat
    assert splat.save.call_count == 3

    for c in splat.save.call_args_list:
        filepath = c.args[0]
        assert filepath.endswith(".ply")


@pytest.mark.asyncio
async def test_batch_i2s_uploads_to_storage(
    mock_worldgen_class, mock_download_image, mock_upload, mock_db
):
    """upload_to_storage must be called once per completed item."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        await client.post(
            "/generate_world/batch/image-to-scene",
            json=BATCH_PAYLOAD,
            timeout=30,
        )

    assert mock_upload.call_count == 3
    for c in mock_upload.call_args_list:
        filepath, filename = c.args
        assert filename.endswith(".ply")


@pytest.mark.asyncio
async def test_batch_i2s_persists_items_to_db(
    mock_worldgen_class, mock_download_image, mock_upload, mock_db
):
    """save_item must be called once per item with status=completed."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        await client.post(
            "/generate_world/batch/image-to-scene",
            json=BATCH_PAYLOAD,
            timeout=30,
        )

    save_item = mock_db["save_item"]
    assert save_item.call_count == 3

    for c in save_item.call_args_list:
        assert c.args[3] == "completed"
        assert c.kwargs.get("splat_url", "").endswith(".ply")

    update_calls = mock_db["update_job_status"].call_args_list
    statuses = [c.args[1] for c in update_calls]
    assert statuses == ["processing", "done"]


@pytest.mark.asyncio
async def test_batch_i2s_partial_failure(
    mock_worldgen_class, mock_upload, mock_db
):
    """If one image fails to download, others should still produce splats."""
    def side_effect(url):
        if "image2" in url:
            raise Exception("Network timeout")
        return MagicMock(name="FakePILImage")

    with patch("src.worldgen_worker.download_image", side_effect=side_effect):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.post(
                "/generate_world/batch/image-to-scene",
                json=BATCH_PAYLOAD,
                timeout=30,
            )

        events = await collect_sse_events(response)

    item_events = [e for e in events if "index" in e]
    assert len(item_events) == 3

    completed = [e for e in item_events if e["status"] == "completed"]
    failed = [e for e in item_events if e["status"] == "failed"]

    assert len(completed) == 2
    assert len(failed) == 1
    assert "Network timeout" in failed[0]["error"]

    done_event = events[-1]
    assert done_event["status"] == "done"
    assert len(done_event["results"]) == 2


@pytest.mark.asyncio
async def test_batch_i2s_model_load_failure(mock_db):
    """If the WorldGen model fails to load, stream a failure event immediately."""
    with (
        patch("src.worldgen_worker.WorldGen", side_effect=RuntimeError("CUDA OOM")),
        patch("src.worldgen_worker.download_image"),
        patch("src.worldgen_worker.upload_to_storage", new_callable=AsyncMock),
    ):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.post(
                "/generate_world/batch/image-to-scene",
                json=BATCH_PAYLOAD,
                timeout=30,
            )

        events = await collect_sse_events(response)

    assert events[0]["status"] == "loading_model"
    assert events[1]["status"] == "failed"
    assert "CUDA OOM" in events[1]["error"]

    mock_db["update_job_status"].assert_called_with("test-job-id-123", "failed")


@pytest.mark.asyncio
async def test_batch_i2s_single_item(
    mock_worldgen_class, mock_download_image, mock_upload, mock_db
):
    """Batch with a single item should still produce one splat."""
    payload = {
        "items": [
            {"url": "https://example.com/solo.png", "prompt": "a lone mountain"},
        ]
    }

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post(
            "/generate_world/batch/image-to-scene",
            json=payload,
            timeout=30,
        )

    events = await collect_sse_events(response)
    item_events = [e for e in events if "index" in e]

    assert len(item_events) == 1
    assert item_events[0]["status"] == "completed"
    assert item_events[0]["splat_url"].endswith(".ply")

    done_event = events[-1]
    assert done_event["status"] == "done"
    assert len(done_event["results"]) == 1


@pytest.mark.asyncio
async def test_batch_i2s_passes_custom_params(
    mock_worldgen_class, mock_download_image, mock_upload, mock_db
):
    """Custom mode/use_sharp/inpaint_bg/resolution/low_vram from first item are forwarded to WorldGen."""
    payload = {
        "items": [
            {
                "url": "https://example.com/img.png",
                "prompt": "test",
                "mode": "t2s",
                "use_sharp": True,
                "inpaint_bg": True,
                "resolution": 800,
                "low_vram": True,
            },
        ]
    }

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        await client.post(
            "/generate_world/batch/image-to-scene",
            json=payload,
            timeout=30,
        )

    mock_worldgen_class.assert_called_once_with(
        mode="t2s",
        device="cuda",
        use_sharp=True,
        inpaint_bg=True,
        resolution=800,
        low_vram=True,
    )