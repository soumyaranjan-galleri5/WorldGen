# Calls WorldGen logic
import warnings
warnings.filterwarnings("ignore", message="Using torch.cross without specifying the dim arg")

from worldgen import WorldGen
import json
import tempfile
import os
import uuid
import asyncio
import logging
from datetime import datetime, timezone
from sqlalchemy import select
from sqlalchemy.orm import selectinload
import httpx
from src.utils import download_image

from src.config import settings
from src.database import AsyncSessionLocal
from src.models import JobModel, ItemModel

logger = logging.getLogger(__name__)


async def upload_to_storage(filepath: str, filename: str, content_type: str = "application/octet-stream") -> str:
    """Upload a file via presigned URL and return the permanent file URL."""
    headers = {"X-API-Key": settings.S3_API_KEY}

    async with httpx.AsyncClient() as client:
        # Step 1: Get presigned URL from the backend
        resp = await client.post(
            settings.S3_URL_ENDPOINT,
            headers=headers,
            data={"filename": filename, "content_type": content_type},
            timeout=60,
        )
        if resp.status_code not in (200, 201):
            raise RuntimeError(f"Failed to get presigned URL ({resp.status_code}): {resp.text}")
        result = resp.json()

        # Step 2: Upload file directly to storage using the presigned URL
        upload_url = result["upload_url"]
        upload_headers = result["instructions"]["headers"]
        upload_headers["x-ms-blob-type"] = "BlockBlob"

        with open(filepath, "rb") as f:
            content = f.read()

        resp = await client.put(upload_url, headers=upload_headers, content=content, timeout=600)
        if resp.status_code not in (200, 201):
            raise RuntimeError(f"Storage upload failed ({resp.status_code}): {resp.text}")

    return result["file_url"]

async def create_job(total):
    job_id = str(uuid.uuid4())
    async with AsyncSessionLocal() as session:
        job = JobModel(job_id=job_id, status="pending", total=total)
        session.add(job)
        await session.commit()
    return job_id


async def update_job_status(job_id, status):
    async with AsyncSessionLocal() as session:
        job = await session.get(JobModel, job_id)
        if job:
            job.status = status
            job.updated_at = datetime.now(timezone.utc)
            await session.commit()


async def save_item(item_id, job_id, index, status, splat_url=None, error=None):
    async with AsyncSessionLocal() as session:
        item = ItemModel(
            item_id=item_id, job_id=job_id, index=index,
            status=status, splat_url=splat_url, error=error,
        )
        session.add(item)
        await session.commit()


async def get_job(job_id):
    async with AsyncSessionLocal() as session:
        stmt = select(JobModel).where(JobModel.job_id == job_id).options(selectinload(JobModel.items))
        result = await session.execute(stmt)
        job = result.scalar_one_or_none()
        if not job:
            return None
        items = {}
        for item in job.items:
            items[item.item_id] = {
                "index": item.index,
                "item_id": item.item_id,
                "status": item.status,
                "splat_url": item.splat_url,
                "error": item.error,
            }
        return {
            "job_id": job.job_id,
            "status": job.status,
            "total": job.total,
            "items": items,
            "created_at": job.created_at.isoformat() if job.created_at else None,
        }


async def get_item(item_id):
    async with AsyncSessionLocal() as session:
        item = await session.get(ItemModel, item_id)
        if not item:
            return None
        return {
            "item_id": item.item_id,
            "job_id": item.job_id,
            "index": item.index,
            "status": item.status,
            "splat_url": item.splat_url,
            "error": item.error,
        }


async def image_2_scene(image_url, prompt, mode="i2s", use_sharp=False, inpaint_bg=False, resolution=1600, low_vram=None):
    device = settings.DEVICE
    if low_vram is None:
        low_vram = settings.LOW_VRAM
    tmpdir = tempfile.mkdtemp()
    filepath = None

    try:
        yield json.dumps({"status": "downloading_image"}) + "\n"
        try:
            image = download_image(image_url)
        except Exception as e:
            logger.error("Failed to download image: %s", e, exc_info=True)
            yield json.dumps({"status": "failed", "error": "Failed to download image"}) + "\n"
            return

        yield json.dumps({"status": "loading_model"}) + "\n"
        try:
            worldgen = WorldGen(mode=mode, device=device, use_sharp=use_sharp, inpaint_bg=inpaint_bg, resolution=resolution, low_vram=low_vram)
        except Exception as e:
            logger.error("Failed to load model: %s", e, exc_info=True)
            yield json.dumps({"status": "failed", "error": "Failed to load model"}) + "\n"
            return

        yield json.dumps({"status": "generating"}) + "\n"
        try:
            splat = worldgen.generate_world(image=image, prompt=prompt)
        except Exception as e:
            logger.error("Failed to generate world: %s", e, exc_info=True)
            yield json.dumps({"status": "failed", "error": "Generation failed"}) + "\n"
            return

        yield json.dumps({"status": "saving"}) + "\n"
        try:
            timestamp = datetime.now().strftime("%Y-%m-%d_%H-%M-%S")
            filename = f"output_splat_{timestamp}.ply"
            filepath = os.path.join(tmpdir, filename)
            splat.save(filepath)
        except Exception as e:
            logger.error("Failed to save splat: %s", e, exc_info=True)
            yield json.dumps({"status": "failed", "error": "Failed to save output"}) + "\n"
            return

        yield json.dumps({"status": "uploading"}) + "\n"
        try:
            splat_url = await upload_to_storage(filepath, filename)
        except Exception as e:
            logger.error("Failed to upload splat: %s", e, exc_info=True)
            yield json.dumps({"status": "failed", "error": "Failed to upload output"}) + "\n"
            return

        yield json.dumps({"status": "done", "splat_url": splat_url}) + "\n"

    finally:
        if filepath and os.path.exists(filepath):
            os.remove(filepath)
        if os.path.exists(tmpdir):
            os.rmdir(tmpdir)


async def _process_single_item(i, item, worldgen, tmpdir, job_id):
    item_id = str(uuid.uuid4())
    filepath = None

    try:
        image = download_image(item.url)
    except Exception as e:
        logger.error("Batch item %d: failed to download image: %s", i, e, exc_info=True)
        await save_item(item_id, job_id, i, "failed", error="Failed to download image")
        return {"index": i, "item_id": item_id, "status": "failed", "error": "Failed to download image", "filepath": None}

    try:
        splat = worldgen.generate_world(image=image, prompt=item.prompt)
    except Exception as e:
        logger.error("Batch item %d: failed to generate world: %s", i, e, exc_info=True)
        await save_item(item_id, job_id, i, "failed", error="Generation failed")
        return {"index": i, "item_id": item_id, "status": "failed", "error": "Generation failed", "filepath": None}

    try:
        timestamp = datetime.now().strftime("%Y-%m-%d_%H-%M-%S")
        filename = f"output_splat_{i}_{timestamp}.ply"
        filepath = os.path.join(tmpdir, filename)
        splat.save(filepath)
    except Exception as e:
        logger.error("Batch item %d: failed to save splat: %s", i, e, exc_info=True)
        await save_item(item_id, job_id, i, "failed", error="Failed to save output")
        return {"index": i, "item_id": item_id, "status": "failed", "error": "Failed to save output", "filepath": filepath}

    try:
        splat_url = await upload_to_storage(filepath, filename)
    except Exception as e:
        logger.error("Batch item %d: failed to upload splat: %s", i, e, exc_info=True)
        await save_item(item_id, job_id, i, "failed", error="Failed to upload output")
        return {"index": i, "item_id": item_id, "status": "failed", "error": "Failed to upload output", "filepath": filepath}

    await save_item(item_id, job_id, i, "completed", splat_url=splat_url)
    return {"index": i, "item_id": item_id, "status": "completed", "splat_url": splat_url, "filepath": None}


async def pano_2_scene(image_url, use_sharp=False, low_vram=None):
    device = settings.DEVICE
    if low_vram is None:
        low_vram = settings.LOW_VRAM
    tmpdir = tempfile.mkdtemp()
    filepath = None

    try:
        yield json.dumps({"status": "downloading_image"}) + "\n"
        try:
            pano_image = download_image(image_url)
        except Exception as e:
            logger.error("Failed to download panorama image: %s", e, exc_info=True)
            yield json.dumps({"status": "failed", "error": "Failed to download image"}) + "\n"
            return

        # Validate 2:1 aspect ratio for equirectangular panorama
        w, h = pano_image.size
        aspect = w / h
        if abs(aspect - 2.0) > 0.1:
            yield json.dumps({"status": "failed", "error": f"Panorama must have 2:1 aspect ratio (got {w}x{h})"}) + "\n"
            return

        # Use the image's native resolution (height, since width = 2 * height)
        resolution = h

        yield json.dumps({"status": "loading_model"}) + "\n"
        try:
            worldgen = WorldGen(mode="i2s", device=device, use_sharp=use_sharp, resolution=resolution, low_vram=low_vram)
        except Exception as e:
            logger.error("Failed to load model: %s", e, exc_info=True)
            yield json.dumps({"status": "failed", "error": "Failed to load model"}) + "\n"
            return

        yield json.dumps({"status": "generating"}) + "\n"
        try:
            splat = worldgen._generate_world(pano_image=pano_image)
        except Exception as e:
            logger.error("Failed to generate world from panorama: %s", e, exc_info=True)
            yield json.dumps({"status": "failed", "error": "Generation failed"}) + "\n"
            return

        yield json.dumps({"status": "saving"}) + "\n"
        try:
            timestamp = datetime.now().strftime("%Y-%m-%d_%H-%M-%S")
            filename = f"output_splat_pano_{timestamp}.ply"
            filepath = os.path.join(tmpdir, filename)
            splat.save(filepath)
        except Exception as e:
            logger.error("Failed to save splat: %s", e, exc_info=True)
            yield json.dumps({"status": "failed", "error": "Failed to save output"}) + "\n"
            return

        yield json.dumps({"status": "uploading"}) + "\n"
        try:
            splat_url = await upload_to_storage(filepath, filename)
        except Exception as e:
            logger.error("Failed to upload splat: %s", e, exc_info=True)
            yield json.dumps({"status": "failed", "error": "Failed to upload output"}) + "\n"
            return

        yield json.dumps({"status": "done", "splat_url": splat_url}) + "\n"

    finally:
        if filepath and os.path.exists(filepath):
            os.remove(filepath)
        if os.path.exists(tmpdir):
            os.rmdir(tmpdir)


async def batch_image_2_scene(items):
    device = settings.DEVICE
    # Use first item's params for model init (shared across batch)
    first = items[0]
    mode = getattr(first, "mode", "i2s")
    use_sharp = getattr(first, "use_sharp", False)
    inpaint_bg = getattr(first, "inpaint_bg", False)
    resolution = getattr(first, "resolution", 1600)
    low_vram = getattr(first, "low_vram", None)
    if low_vram is None:
        low_vram = settings.LOW_VRAM

    tmpdir = tempfile.mkdtemp()
    job_id = await create_job(len(items))

    try:
        yield json.dumps({"status": "loading_model", "job_id": job_id}) + "\n"
        try:
            worldgen = WorldGen(mode=mode, device=device, use_sharp=use_sharp, inpaint_bg=inpaint_bg, resolution=resolution, low_vram=low_vram)
        except Exception as e:
            logger.error("Batch: failed to load model: %s", e, exc_info=True)
            await update_job_status(job_id, "failed")
            yield json.dumps({"status": "failed", "error": "Failed to load model"}) + "\n"
            return

        await update_job_status(job_id, "processing")
        yield json.dumps({"status": "processing", "total": len(items)}) + "\n"

        tasks = [
            _process_single_item(i, item, worldgen, tmpdir, job_id)
            for i, item in enumerate(items)
        ]
        task_results = await asyncio.gather(*tasks)

        results = []
        for r in task_results:
            item_result = {k: v for k, v in r.items() if k != "filepath"}
            if r["status"] == "completed":
                results.append({"index": r["index"], "item_id": r["item_id"], "splat_url": r["splat_url"]})
            yield json.dumps(item_result) + "\n"

        await update_job_status(job_id, "done")
        yield json.dumps({"status": "done", "job_id": job_id, "results": results}) + "\n"

    finally:
        for f in os.listdir(tmpdir):
            os.remove(os.path.join(tmpdir, f))
        if os.path.exists(tmpdir):
            os.rmdir(tmpdir)
