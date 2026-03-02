"""
Tests for job and item lookup endpoints:
- GET /generate_world/batch/{job_id}
- GET /generate_world/item/{item_id}
- GET /generate_world/items
"""

import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from httpx import AsyncClient, ASGITransport

from main import app


# ---------------------------------------------------------------------------
# GET /generate_world/batch/{job_id}
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_get_batch_job_found():
    """Returns job data when job exists."""
    fake_job = {
        "job_id": "abc-123",
        "status": "done",
        "total": 2,
        "items": {
            "item-1": {"index": 0, "item_id": "item-1", "status": "completed", "splat_url": "https://s3/a.ply", "error": None},
            "item-2": {"index": 1, "item_id": "item-2", "status": "completed", "splat_url": "https://s3/b.ply", "error": None},
        },
        "created_at": "2026-03-02T06:00:00",
    }

    with patch("src.routes.worldgen.get_job", new_callable=AsyncMock, return_value=fake_job):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.get("/generate_world/batch/abc-123")

    assert response.status_code == 200
    data = response.json()
    assert data["job_id"] == "abc-123"
    assert data["status"] == "done"
    assert data["total"] == 2
    assert len(data["items"]) == 2


@pytest.mark.asyncio
async def test_get_batch_job_not_found():
    """Returns 404 when job does not exist."""
    with patch("src.routes.worldgen.get_job", new_callable=AsyncMock, return_value=None):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.get("/generate_world/batch/nonexistent-id")

    assert response.status_code == 404
    assert "Job not found" in response.json()["detail"]


# ---------------------------------------------------------------------------
# GET /generate_world/item/{item_id}
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_get_item_found():
    """Returns item data when item exists."""
    fake_item = {
        "item_id": "item-abc",
        "job_id": "job-xyz",
        "index": 0,
        "status": "completed",
        "splat_url": "https://s3/splat.ply",
        "error": None,
    }

    with patch("src.routes.worldgen.get_item", new_callable=AsyncMock, return_value=fake_item):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.get("/generate_world/item/item-abc")

    assert response.status_code == 200
    data = response.json()
    assert data["item_id"] == "item-abc"
    assert data["status"] == "completed"
    assert data["splat_url"].endswith(".ply")


@pytest.mark.asyncio
async def test_get_item_not_found():
    """Returns 404 when item does not exist."""
    with patch("src.routes.worldgen.get_item", new_callable=AsyncMock, return_value=None):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.get("/generate_world/item/nonexistent")

    assert response.status_code == 404
    assert "Item not found" in response.json()["detail"]


# ---------------------------------------------------------------------------
# GET /generate_world/items
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_list_items():
    """Returns a list of items from the database."""
    fake_item = MagicMock()
    fake_item.item_id = "item-1"
    fake_item.job_id = "job-1"
    fake_item.index = 0
    fake_item.status = "completed"
    fake_item.splat_url = "https://s3/splat.ply"
    fake_item.error = None
    fake_item.created_at = MagicMock()
    fake_item.created_at.isoformat.return_value = "2026-03-02T06:00:00"

    mock_scalars = MagicMock()
    mock_scalars.all.return_value = [fake_item]

    mock_result = MagicMock()
    mock_result.scalars.return_value = mock_scalars

    mock_session = AsyncMock()
    mock_session.execute = AsyncMock(return_value=mock_result)
    mock_session.__aenter__ = AsyncMock(return_value=mock_session)
    mock_session.__aexit__ = AsyncMock(return_value=False)

    with patch("src.routes.worldgen.AsyncSessionLocal", return_value=mock_session):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.get("/generate_world/items")

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["item_id"] == "item-1"
    assert data[0]["status"] == "completed"