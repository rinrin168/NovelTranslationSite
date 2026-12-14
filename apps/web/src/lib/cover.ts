// Cover pictures: their address, and preparing one in the browser before upload.

export const coverUrl = (novel: { id: string; coverUpdatedAt: Date | null }) =>
  novel.coverUpdatedAt ? `/api/novels/${novel.id}/cover?v=${novel.coverUpdatedAt.getTime()}` : null;

// What the file picker offers. Some extensions are listed because Windows doesn't always call them pictures.
export const COVER_TYPES = "image/*,.jpg,.jpeg,.jfif,.png,.webp,.gif,.bmp,.avif,.svg,.ico";

/** Open any picture the browser can show. The <img> route also handles SVG, which createImageBitmap does not. */
async function openPicture(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Crop to a book shape from the centre and shrink, so any photo uploads quickly. */
async function toJpeg(file: File): Promise<Blob> {
  const image = await openPicture(file);
  // An SVG without a size of its own reports 0.
  const sourceWidth = image.naturalWidth || 400;
  const sourceHeight = image.naturalHeight || 600;
  const width = Math.min(sourceWidth, (sourceHeight * 2) / 3);
  const height = width * 1.5;
  const canvas = document.createElement("canvas");
  canvas.width = 400;
  canvas.height = 600;
  const context = canvas.getContext("2d")!;
  // JPEG has no transparency, so see-through parts become white instead of black.
  context.fillStyle = "white";
  context.fillRect(0, 0, 400, 600);
  context.drawImage(image, (sourceWidth - width) / 2, (sourceHeight - height) / 2, width, height, 0, 0, 400, 600);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
  if (!blob) throw new Error("No picture");
  return blob;
}

/** Shrink a picture and send it. Returns a message to show, or null when saved. */
export async function uploadPicture(url: string, file: File): Promise<string | null> {
  const jpeg = await toJpeg(file).catch(() => null);
  if (!jpeg) return "That file couldn't be read. Save it as a JPG or PNG and choose that.";
  const res = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "image/jpeg" },
    body: jpeg,
  }).catch(() => null);
  return res?.ok ? null : "The picture wasn't saved. Check your connection and try again.";
}

export const uploadCover = (novelId: string, file: File) => uploadPicture(`/api/novels/${novelId}/cover`, file);
