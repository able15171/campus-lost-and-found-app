/**
 * Compresses a browser image Data URL (JPEG/PNG/WebP) to a compact JPEG Data URL
 * guaranteed to fit comfortably inside the Firestore itemPhotos document limit.
 */
export async function compressImageDataUrl(
  rawDataUrl: string,
  maxChars = 280_000
): Promise<string> {
  if (
    rawDataUrl.length <= maxChars &&
    /^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(rawDataUrl)
  ) {
    return rawDataUrl;
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const dimensions = [840, 680, 520, 400];
      const qualities = [0.8, 0.68, 0.56, 0.44];

      for (const maxDim of dimensions) {
        const scale =
          img.width > maxDim || img.height > maxDim
            ? maxDim / Math.max(img.width, img.height)
            : 1;
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process image in browser.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        for (const q of qualities) {
          const candidate = canvas.toDataURL('image/jpeg', q);
          if (candidate.length <= maxChars) {
            resolve(candidate);
            return;
          }
        }
      }

      reject(new Error('Image is too large even after compression. Please pick a smaller photo.'));
    };
    img.onerror = () => reject(new Error('Failed to decode selected image.'));
    img.src = rawDataUrl;
  });
}

export function readFileAsCompressedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      reject(new Error('Please select a JPEG, PNG, or WebP photograph.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Unable to read selected image.'));
        return;
      }
      compressImageDataUrl(reader.result).then(resolve).catch(reject);
    };
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.readAsDataURL(file);
  });
}
