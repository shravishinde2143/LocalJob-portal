"""Shop photos: checked, shrunk and saved under uploads/shop_photos/.

Every upload is opened with Pillow and saved again as a new JPEG. That rejects files
that aren't really images, and drops the phone's hidden photo data (EXIF), which can
include the exact GPS position where the photo was taken.
"""
import io
import secrets
from pathlib import Path

from fastapi import HTTPException, UploadFile
from PIL import Image, ImageOps, UnidentifiedImageError

from models import Shopkeeper, ShopPhoto
from otp import _now

UPLOAD_DIR = Path(__file__).parent / "uploads"
PHOTO_DIR = UPLOAD_DIR / "shop_photos"
PHOTO_DIR.mkdir(parents=True, exist_ok=True)

MIN_PHOTOS = 2
MAX_PHOTOS = 3
MAX_PHOTO_MB = 8
MAX_SIDE_PX = 1600   # big enough to see the shop clearly, small enough to load fast on phones


def read_image(upload: UploadFile, max_mb: int) -> Image.Image:
    """Opens an uploaded photo, or raises a 400 the website can show."""
    data = upload.file.read(max_mb * 1024 * 1024 + 1)
    if len(data) > max_mb * 1024 * 1024:
        raise HTTPException(status_code=400, detail=f"Each photo must be smaller than {max_mb} MB.")
    try:
        image = Image.open(io.BytesIO(data))
        image.load()
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=400, detail="Please upload photos in JPG or PNG format.")
    # Phones store "which way is up" separately; apply it before the data is dropped
    return ImageOps.exif_transpose(image).convert("RGB")


def read_photos(uploads: list[UploadFile]) -> list[Image.Image]:
    """Checks every photo before anything is saved."""
    return [read_image(upload, MAX_PHOTO_MB) for upload in uploads]


def save_photos(shop: Shopkeeper, images: list[Image.Image]):
    """Adds the photos to the shop (caller commits)."""
    for image in images:
        image.thumbnail((MAX_SIDE_PX, MAX_SIDE_PX))
        # A random name, so photo addresses can't be guessed one after another
        filename = f"{secrets.token_urlsafe(16)}.jpg"
        image.save(PHOTO_DIR / filename, "JPEG", quality=85, optimize=True)
        shop.photos.append(ShopPhoto(filename=filename, created_at=_now()))


def delete_photo_file(photo: ShopPhoto):
    (PHOTO_DIR / photo.filename).unlink(missing_ok=True)
