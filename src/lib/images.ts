import imageCompression from 'browser-image-compression';

export interface CompressedImage {
  blob: Blob;
  width: number;
  height: number;
}

function measureImage(blob: Blob): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth || 0, height: img.naturalHeight || 0 });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ width: 0, height: 0 });
    };
    img.src = url;
  });
}

export async function compressPhoto(file: File | Blob): Promise<CompressedImage> {
  const inputFile =
    file instanceof File
      ? file
      : new File([file], 'photo.jpg', { type: file.type || 'image/jpeg' });

  try {
    const compressed = await imageCompression(inputFile, {
      maxWidthOrHeight: 1600,
      initialQuality: 0.8,
      fileType: 'image/jpeg',
      useWebWorker: true,
    });
    const dims = await measureImage(compressed);
    return { blob: compressed, width: dims.width, height: dims.height };
  } catch {
    const dims = await measureImage(inputFile);
    return { blob: inputFile, width: dims.width, height: dims.height };
  }
}
