"""
ZYVORA Secure Image Validation & Processing Pipeline (Python + Pillow).

Reads raw uploaded image bytes from stdin, validates format (JPG/JPEG/PNG/WEBP),
blocks decompression bombs and disguised non-image payloads, strips metadata by
re-encoding pixel buffers, resizes oversized dimensions, and saves with a unique
UUID filename inside the configured upload directory.
"""

import io
import json
import os
import sys
import uuid
from pathlib import Path
from PIL import Image, ImageOps, UnidentifiedImageError

MAX_BYTES = 5 * 1024 * 1024  # 5 MB hard cap
MAX_DIMENSION = 1600
Image.MAX_IMAGE_PIXELS = 25_000_000  # Guard against pixel-flood decompression bombs

ALLOWED_FORMATS = {
    "JPEG": ("jpg", "image/jpeg"),
    "PNG": ("png", "image/png"),
    "WEBP": ("webp", "image/webp"),
}


def process_image(raw_bytes: bytes, output_dir: Path) -> dict:
    if not raw_bytes:
        return {"ok": False, "error": "Empty file payload."}

    if len(raw_bytes) > MAX_BYTES:
        return {"ok": False, "error": "File exceeds maximum allowed size of 5 MB."}

    # 1. Verify true image structure before decoding
    try:
        probe = Image.open(io.BytesIO(raw_bytes))
        probe.verify()
        detected_format = (probe.format or "").upper()
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError):
        return {"ok": False, "error": "Invalid or potentially unsafe image file."}

    if detected_format not in ALLOWED_FORMATS:
        return {
            "ok": False,
            "error": "Unsupported image format. Only JPG, JPEG, PNG, and WEBP are allowed.",
        }

    ext, mime_type = ALLOWED_FORMATS[detected_format]

    # 2. Decode pixels, normalize EXIF orientation, strip metadata, and resize if needed
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img = ImageOps.exif_transpose(img)

            if detected_format == "JPEG" and img.mode in ("RGBA", "LA", "P"):
                img = img.convert("RGB")
            elif detected_format in ("PNG", "WEBP") and img.mode == "P":
                img = img.convert("RGBA")

            if img.width > MAX_DIMENSION or img.height > MAX_DIMENSION:
                img.thumbnail((MAX_DIMENSION, MAX_DIMENSION), Image.Resampling.LANCZOS)

            width, height = img.size

            # Re-encode into clean buffer (strips embedded EXIF/XMP/script payloads)
            out_buffer = io.BytesIO()
            save_kwargs = {"optimize": True}
            if detected_format in ("JPEG", "WEBP"):
                save_kwargs["quality"] = 88

            img.save(out_buffer, format=detected_format, **save_kwargs)
            clean_bytes = out_buffer.getvalue()
    except (Image.DecompressionBombError, OSError, ValueError):
        return {"ok": False, "error": "Failed to safely process image pixels."}

    # 3. Generate unique collision-free filename and enforce safe output directory boundary
    output_dir.mkdir(parents=True, exist_ok=True)
    resolved_dir = output_dir.resolve()
    filename = f"zyv_{uuid.uuid4().hex}.{ext}"
    target_path = (resolved_dir / filename).resolve()

    if target_path.parent != resolved_dir:
        return {"ok": False, "error": "Unsafe target storage path."}

    target_path.write_bytes(clean_bytes)

    return {
        "ok": True,
        "filename": filename,
        "mimeType": mime_type,
        "format": detected_format,
        "width": width,
        "height": height,
        "sizeBytes": len(clean_bytes),
    }


def main() -> int:
    upload_dir_arg = sys.argv[1] if len(sys.argv) > 1 else os.path.join("storage", "uploads")
    raw_bytes = sys.stdin.buffer.read(MAX_BYTES + 1)
    result = process_image(raw_bytes, Path(upload_dir_arg))
    print(json.dumps(result))
    return 0 if result.get("ok") else 1


if __name__ == "__main__":
    raise SystemExit(main())
