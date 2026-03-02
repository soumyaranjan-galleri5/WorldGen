"""
Tests for POST /generate_world/image-to-scene

Verifies the single image-to-scene SSE stream:
- Correct event order: downloading_image -> loading_model -> generating -> saving -> uploading -> done
- Produces a splat_url on success
- Handles failures at each stage
"""

import json
import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from httpx import AsyncClient, ASGITransport

from main import app


async def collect_sse_events(response) -> list[dict]:
    events = []
    body = b""
    async for chunk in response.aiter_bytes():
        body += chunk
    for line in body.decode().strip().split("\n"):
        line = line.strip()
        if line:
            events.append(json.loads(line))
    return events


SINGLE_PAYLOAD = {"url": "https://example.com/image.png", "prompt": "a castle"}


@pytest.mark.asyncio
async def test_single_i2s_full_success(mock_worldgen_class, mock_download_image, mock_upload):
    """Full pipeline should stream all status events and end with done + splat_url."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post(
            "/generate_world/image-to-scene",
            json=SINGLE_PAYLOAD,
            timeout=30,
        )

    assert response.status_code == 200
    events = await collect_sse_events(response)
    statuses = [e["status"] for e in events]

    assert statuses == ["downloading_image", "loading_model", "generating", "saving", "uploading", "done"]
    assert events[-1]["splat_url"].endswith(".ply")


@pytest.mark.asyncio
async def test_single_i2s_image_download_failure(mock_upload):
    """If image download fails, stream a failed event after downloading_image."""
    with (
        patch("src.worldgen_worker.download_image", side_effect=Exception("404 Not Found")),
        patch("src.worldgen_worker.WorldGen"),
    ):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.post(
                "/generate_world/image-to-scene",
                json=SINGLE_PAYLOAD,
                timeout=30,
            )

        events = await collect_sse_events(response)

    assert events[0]["status"] == "downloading_image"
    assert events[1]["status"] == "failed"
    assert "Failed to download image" in events[1]["error"]


@pytest.mark.asyncio
async def test_single_i2s_model_load_failure(mock_download_image, mock_upload):
    """If WorldGen model fails to load, stream a failure after loading_model."""
    with patch("src.worldgen_worker.WorldGen", side_effect=RuntimeError("CUDA OOM")):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.post(
                "/generate_world/image-to-scene",
                json=SINGLE_PAYLOAD,
                timeout=30,
            )

        events = await collect_sse_events(response)

    statuses = [e["status"] for e in events]
    assert "loading_model" in statuses
    assert events[-1]["status"] == "failed"
    assert "CUDA OOM" in events[-1]["error"]


@pytest.mark.asyncio
async def test_single_i2s_generation_failure(mock_worldgen_class, mock_download_image, mock_upload):
    """If generate_world raises, stream a failure after generating."""
    mock_worldgen_class._instance.generate_world.side_effect = RuntimeError("Out of memory")

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post(
            "/generate_world/image-to-scene",
            json=SINGLE_PAYLOAD,
            timeout=30,
        )

    events = await collect_sse_events(response)
    assert events[-1]["status"] == "failed"
    assert "Failed to generate world" in events[-1]["error"]


@pytest.mark.asyncio
async def test_single_i2s_upload_failure(mock_worldgen_class, mock_download_image):
    """If S3 upload fails, stream a failure after uploading."""
    async def _fail_upload(filepath, filename, content_type="application/octet-stream"):
        raise RuntimeError("Storage upload failed (503)")

    with patch("src.worldgen_worker.upload_to_storage", side_effect=_fail_upload):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.post(
                "/generate_world/image-to-scene",
                json=SINGLE_PAYLOAD,
                timeout=30,
            )

        events = await collect_sse_events(response)

    assert events[-1]["status"] == "failed"
    assert "Failed to upload splat" in events[-1]["error"]


@pytest.mark.asyncio
async def test_single_i2s_passes_custom_params(mock_worldgen_class, mock_download_image, mock_upload):
    """Custom mode/use_sharp/inpaint_bg/resolution/low_vram are forwarded to WorldGen."""
    payload = {
        "url": "https://example.com/image.png",
        "prompt": "a castle",
        "mode": "t2s",
        "use_sharp": True,
        "inpaint_bg": True,
        "resolution": 800,
        "low_vram": True,
    }

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        await client.post(
            "/generate_world/image-to-scene",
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
