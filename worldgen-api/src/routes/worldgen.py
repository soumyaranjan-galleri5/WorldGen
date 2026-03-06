# API endpoints
from fastapi import APIRouter, HTTPException, UploadFile, File
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from src.schemas import WorldGenRequest, WorldGenBatchRequest, PanoRequest
from src.worldgen_worker import image_2_scene, pano_2_scene, batch_image_2_scene, get_job, get_item
from src.config import settings
from src.database import AsyncSessionLocal
from src.models import ItemModel

router = APIRouter()


MAX_UPLOAD_SIZE = 10 * 1024 * 1024  # 10 MB
ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg"}


@router.post("/generate_world/upload")
async def upload_image_file(file: UploadFile = File(...)):
    """Upload an image via presigned URL and return the permanent file URL."""
    import httpx
    import uuid

    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")

    ext = (file.filename.rsplit(".", 1)[-1].lower() if file.filename and "." in file.filename else "png")
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported file type: .{ext}")

    filename = f"uploads/{uuid.uuid4()}.{ext}"
    content_type = file.content_type or "application/octet-stream"
    content = await file.read()

    if len(content) > MAX_UPLOAD_SIZE:
        raise HTTPException(status_code=413, detail="File too large. Maximum size is 10 MB")

    headers = {"X-API-Key": settings.S3_API_KEY}

    async with httpx.AsyncClient() as client:
        # Step 1: Get presigned URL
        resp = await client.post(
            settings.S3_URL_ENDPOINT,
            headers=headers,
            data={"filename": filename, "content_type": content_type},
            timeout=60,
        )
        if resp.status_code not in (200, 201):
            raise HTTPException(status_code=502, detail="Storage service unavailable")
        result = resp.json()

        # Step 2: Upload directly to storage
        upload_url = result["upload_url"]
        upload_headers = result["instructions"]["headers"]
        upload_headers["x-ms-blob-type"] = "BlockBlob"

        resp = await client.put(upload_url, headers=upload_headers, content=content, timeout=600)
        if resp.status_code not in (200, 201):
            raise HTTPException(status_code=502, detail="File upload failed")

    return {"url": result["file_url"]}


@router.get("/generate_world/items")
async def list_items():
    """List all generation items, newest first."""
    async with AsyncSessionLocal() as session:
        stmt = select(ItemModel).order_by(ItemModel.created_at.desc()).limit(50)
        result = await session.execute(stmt)
        items = result.scalars().all()
        return [
            {
                "item_id": item.item_id,
                "job_id": item.job_id,
                "index": item.index,
                "status": item.status,
                "splat_url": item.splat_url,
                "error": item.error,
                "created_at": item.created_at.isoformat() if item.created_at else None,
            }
            for item in items
        ]


@router.post("/generate_world/image-to-scene")
async def generate_world_i2s(request: WorldGenRequest):
    return StreamingResponse(
        image_2_scene(
            request.url, request.prompt,
            mode=request.mode,
            use_sharp=request.use_sharp,
            inpaint_bg=request.inpaint_bg,
            resolution=request.resolution,
            low_vram=request.low_vram,
        ),
        media_type="text/event-stream",
    )

@router.post("/generate_world/pano-to-scene")
async def generate_world_pano(request: PanoRequest):
    return StreamingResponse(
        pano_2_scene(
            request.url,
            use_sharp=request.use_sharp,
            low_vram=request.low_vram,
        ),
        media_type="text/event-stream",
    )

@router.post("/generate_world/batch/image-to-scene")
async def generate_world_batch_i2s(request: WorldGenBatchRequest):
    return StreamingResponse(
        batch_image_2_scene(request.items),
        media_type="text/event-stream",
    )

@router.get("/generate_world/batch/{job_id}")
async def get_batch_job(job_id: str):
    job = await get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job

@router.get("/generate_world/item/{item_id}")
async def get_single_item(item_id: str):
    item = await get_item(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    return item


