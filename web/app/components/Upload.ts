// Shrinks a phone photo to about 1280px JPEG, then uploads it straight to the bucket with a signed URL. Returns the file key.
export async function uploadPhoto(api: any, file: File): Promise<string> {
  const bmp = await createImageBitmap(file), k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const blob: Blob = await new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error("Could not read the photo"))), "image/jpeg", 0.8));
  const s = await api("/uploads/sign", "POST", { type: "image/jpeg", size: blob.size }); if (!s.ok) throw new Error(s.data.error || "Upload failed");
  const r = await fetch(s.data.url, { method: "PUT", headers: { "Content-Type": "image/jpeg" }, body: blob }); if (!r.ok) throw new Error("Upload failed. Check your internet and try again.");
  return s.data.key; }
