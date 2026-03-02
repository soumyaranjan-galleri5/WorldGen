import os
import pytest
from unittest.mock import AsyncMock, MagicMock, patch


def _fake_save(filepath):
    """Create a real file so shutil.move succeeds."""
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    with open(filepath, "wb") as f:
        f.write(b"fake ply data")


@pytest.fixture
def mock_worldgen_class():
    """Mock the WorldGen model so no GPU/weights are needed."""
    mock_splat = MagicMock()
    mock_splat.save = MagicMock(side_effect=_fake_save)

    mock_instance = MagicMock()
    mock_instance.generate_world = MagicMock(return_value=mock_splat)

    with patch("src.worldgen_worker.WorldGen", return_value=mock_instance) as mock_cls:
        mock_cls._instance = mock_instance
        mock_cls._splat = mock_splat
        yield mock_cls


@pytest.fixture
def mock_download_image():
    """Mock image download to return a fake PIL Image."""
    fake_image = MagicMock(name="FakePILImage")
    with patch("src.worldgen_worker.download_image", return_value=fake_image) as mock_dl:
        mock_dl._image = fake_image
        yield mock_dl


@pytest.fixture
def mock_upload():
    """Mock presigned-URL upload to return a fake URL based on the filename."""
    async def _fake_upload(filepath, filename, content_type="application/octet-stream"):
        return f"https://storage.example.com/outputs/{filename}"

    with patch("src.worldgen_worker.upload_to_storage", side_effect=_fake_upload) as mock_up:
        yield mock_up


@pytest.fixture
def mock_db():
    """Mock all database operations."""
    with (
        patch("src.worldgen_worker.create_job", new_callable=AsyncMock, return_value="test-job-id-123") as mock_create,
        patch("src.worldgen_worker.update_job_status", new_callable=AsyncMock) as mock_update,
        patch("src.worldgen_worker.save_item", new_callable=AsyncMock) as mock_save,
    ):
        yield {
            "create_job": mock_create,
            "update_job_status": mock_update,
            "save_item": mock_save,
        }
