export const MAX_IMAGE_SIDE = 2000;
const JPEG_QUALITY = 0.85;
const IMAGE_NAME = /\.(jpe?g|png|webp|heic|heif)$/i;

/** Draw onto a canvas no larger than MAX_IMAGE_SIDE and save as JPEG. */
export async function toJpeg(
  source: CanvasImageSource,
  width: number,
  height: number,
  name: string,
): Promise<File | null> {
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");
  if (!context) return null;
  // Transparent areas should look like white paper, not black
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY),
  );
  return blob ? new File([blob], name, { type: "image/jpeg" }) : null;
}

/**
 * Shrink photos before upload. This also drops location and camera details.
 * Anything the browser cannot decode (often HEIC) is sent as it is for the server to read.
 */
export async function prepareImage(file: File): Promise<File> {
  const isImage = file.type.startsWith("image/") || IMAGE_NAME.test(file.name);
  if (!isImage || typeof createImageBitmap !== "function") return file;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  try {
    const name = `${file.name.replace(/\.[^.]+$/, "")}.jpg`;
    return (await toJpeg(bitmap, bitmap.width, bitmap.height, name)) ?? file;
  } finally {
    bitmap.close();
  }
}
