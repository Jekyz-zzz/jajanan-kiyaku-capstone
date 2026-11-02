/**
 * Utility for client-side image compression and validation.
 * Resizes images to max 1200px and converts to WebP/JPEG format
 * targeting ~150-350 KB per photo without overwhelming browser memory.
 */

export interface CompressionResult {
  dataUrl: string;
  sizeKb: number;
  originalSizeKb: number;
  width: number;
  height: number;
  format: string;
}

export const compressImageFile = async (
  file: File,
  maxWidth = 1200,
  maxHeight = 1200,
  quality = 0.82
): Promise<CompressionResult> => {
  // 1. Validate File Type
  const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
  if (!validTypes.includes(file.type.toLowerCase()) && !file.type.startsWith('image/')) {
    throw new Error('Format file tidak didukung. Harap gunakan format JPG, PNG, atau WebP.');
  }

  // 2. Validate Maximum Raw File Size (5 MB)
  const maxRawBytes = 5 * 1024 * 1024;
  if (file.size > maxRawBytes) {
    const rawMb = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(`Ukuran file terlalu besar (${rawMb} MB). Maksimal ukuran file adalah 5 MB.`);
  }

  const originalSizeKb = Math.round(file.size / 1024);

  // 3. Load File into Image
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      const img = new Image();

      img.onload = () => {
        try {
          let { width, height } = img;

          // Calculate aspect-ratio preserved dimensions
          if (width > maxWidth || height > maxHeight) {
            const widthRatio = maxWidth / width;
            const heightRatio = maxHeight / height;
            const ratio = Math.min(widthRatio, heightRatio);

            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }

          // Render on Canvas
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Gagal memproses gambar pada canvas browser.');
          }

          // Use high quality image smoothing
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, width, height);

          // Try exporting to WebP first, fallback to JPEG
          let format = 'image/webp';
          let dataUrl = canvas.toDataURL(format, quality);

          // Check if browser supported webp
          if (!dataUrl.startsWith('data:image/webp')) {
            format = 'image/jpeg';
            dataUrl = canvas.toDataURL(format, quality);
          }

          // Calculate compressed base64 size roughly
          const head = dataUrl.indexOf(',') + 1;
          const base64Length = dataUrl.length - head;
          const sizeBytes = Math.round((base64Length * 3) / 4);
          const sizeKb = Math.round(sizeBytes / 1024);

          resolve({
            dataUrl,
            sizeKb,
            originalSizeKb,
            width,
            height,
            format: format.split('/')[1].toUpperCase(),
          });
        } catch (err: any) {
          reject(new Error(err.message || 'Gagal mengompresi gambar.'));
        }
      };

      img.onerror = () => {
        reject(new Error('File gambar rusak atau tidak dapat dibaca.'));
      };

      img.src = e.target?.result as string;
    };

    reader.onerror = () => {
      reject(new Error('Gagal membaca file dari penyimpanan lokal.'));
    };

    reader.readAsDataURL(file);
  });
};
