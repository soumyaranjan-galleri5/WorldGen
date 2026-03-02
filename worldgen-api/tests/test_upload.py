"""
Tests for POST /generate_world/upload

Verifies image upload via the two-step presigned URL flow:
- Step 1: POST to S3_URL_ENDPOINT to get a presigned upload URL
- Step 2: PUT file bytes directly to the presigned URL
- Accepts valid image files and returns the permanent file URL
- Rejects non-image files with 400
- Returns 502 when presigned URL fetch fails
- Returns 502 when storage upload fails
"""

import pytest
from unittest.mock import AsyncMock, patch, MagicMock
from httpx import AsyncClient, ASGITransport

from main import app

FAKE_FILE_URL = "https://storage.example.com/uploads/test-uuid.png"
FAKE_UPLOAD_URL = "https://storage.example.com/presigned-put-url?sig=abc"


def _mock_httpx_presigned(presign_status=200, upload_status=200):
    """Mock httpx.AsyncClient for the two-step presigned URL flow."""
    # Step 1 response: POST to get presigned URL
    presign_response = MagicMock()
    presign_response.status_code = presign_status
    presign_response.json.return_value = {
        "upload_url": FAKE_UPLOAD_URL,
        "file_url": FAKE_FILE_URL,
        "instructions": {
            "headers": {"Content-Type": "application/octet-stream"},
        },
    }
    presign_response.text = "Presign error"

    # Step 2 response: PUT to storage
    upload_response = MagicMock()
    upload_response.status_code = upload_status
    upload_response.text = "Upload error"

    mock_client = AsyncMock()
    mock_client.post = AsyncMock(return_value=presign_response)
    mock_client.put = AsyncMock(return_value=upload_response)
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)

    p = patch("httpx.AsyncClient", return_value=mock_client)
    p._mock_client = mock_client
    return p


@pytest.mark.asyncio
async def test_upload_valid_image():
    """Uploading a valid image should return the permanent file URL."""
    with _mock_httpx_presigned(200, 200) as mock_cls:
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.post(
                "/generate_world/upload",
                files={"file": ("test.png", b"fake png data", "image/png")},
            )

    assert response.status_code == 200
    data = response.json()
    assert data["url"] == FAKE_FILE_URL

    mock_client = mock_cls._mock_client
    mock_client.post.assert_called_once()
    mock_client.put.assert_called_once()
    put_args = mock_client.put.call_args
    assert put_args.args[0] == FAKE_UPLOAD_URL


@pytest.mark.asyncio
async def test_upload_rejects_non_image():
    """Uploading a non-image file should return 400."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post(
            "/generate_world/upload",
            files={"file": ("data.json", b'{"key": "value"}', "application/json")},
        )

    assert response.status_code == 400
    assert "must be an image" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_presign_failure():
    """If the presigned URL request fails, endpoint should return 502."""
    with _mock_httpx_presigned(presign_status=500):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.post(
                "/generate_world/upload",
                files={"file": ("test.jpg", b"fake jpg data", "image/jpeg")},
            )

    assert response.status_code == 502
    assert "Failed to get presigned URL" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_storage_failure():
    """If the PUT to storage fails, endpoint should return 502."""
    with _mock_httpx_presigned(presign_status=200, upload_status=500):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.post(
                "/generate_world/upload",
                files={"file": ("test.jpg", b"fake jpg data", "image/jpeg")},
            )

    assert response.status_code == 502
    assert "Storage upload failed" in response.json()["detail"]
