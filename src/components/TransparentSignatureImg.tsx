import React, { useEffect, useRef, useState } from 'react';

interface TransparentSignatureImgProps {
  src: string;
  alt: string;
  className?: string;
  onError?: () => void;
}

export const TransparentSignatureImg: React.FC<TransparentSignatureImgProps> = ({
  src,
  alt,
  className,
  onError,
}) => {
  const [processedSrc, setProcessedSrc] = useState<string>(src);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    let cancelled = false;
    setProcessedSrc(src);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement('canvas');
        const maxDim = 600;
        const scale = Math.min(
          1,
          maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)
        );
        canvas.width = Math.max(1, Math.round((img.naturalWidth || 100) * scale));
        canvas.height = Math.max(1, Math.round((img.naturalHeight || 100) * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imageData.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          if (r > 235 && g > 235 && b > 235) {
            d[i + 3] = 0;
          } else if (r > 210 && g > 210 && b > 210) {
            const avg = (r + g + b) / 3;
            const factor = Math.max(0, Math.min(1, (245 - avg) / 35));
            d[i + 3] = Math.round(d[i + 3] * factor);
          }
        }
        ctx.putImageData(imageData, 0, 0);

        if (!cancelled) {
          setProcessedSrc(canvas.toDataURL('image/png'));
        }
      } catch {
        // Fallback to original src if external host blocks canvas pixel reading
      }
    };
    img.onerror = () => {
      if (!cancelled) onErrorRef.current?.();
    };
    img.src = src;

    return () => {
      cancelled = true;
    };
  }, [src]);

  return (
    <img
      src={processedSrc}
      alt={alt}
      onError={onError}
      referrerPolicy="no-referrer"
      className={className}
    />
  );
};
