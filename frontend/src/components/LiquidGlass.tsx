import React, { useEffect, useId, useRef, useState } from 'react';
import {
  buildFilterSvg,
  computeDisplacementData,
  detectGlassMode,
  type DisplacementOptions,
} from '../utils/liquidGlassMath';

async function generateDisplacementBlobUrl(opts: DisplacementOptions): Promise<string> {
  const { data, width, height } = computeDisplacementData(opts);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2d context unavailable');
  ctx.putImageData(new ImageData(data, width, height), 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Failed to encode displacement map');
  return URL.createObjectURL(blob);
}

interface LiquidGlassProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  radius?: number;
  bevelDepth?: number;
  scale?: number;
  aberration?: number;
  frost?: number;
  tint?: number;
  tintRgb?: string;
  saturation?: number;
  brightness?: number;
  maxMapDpr?: number;
}

/**
 * Refractive Liquid Glass surface adapted from Aceternity UI (reused from myportfolio).
 * Uses Snell's-law SVG displacement on Chromium; falls back gracefully on Safari/Firefox.
 */
export const LiquidGlass: React.FC<LiquidGlassProps> = ({
  children,
  className = '',
  radius = 12,
  bevelDepth = 12,
  scale = 32,
  aberration = 2.5,
  frost = 0.5,
  tint = 0.55,
  tintRgb = '8 12 20',
  saturation = 1.65,
  brightness = 1.04,
  maxMapDpr = 1.5,
  style,
  ...rest
}) => {
  const reactId = useId().replace(/:/g, '');
  const rootRef = useRef<HTMLDivElement>(null);
  const blobRef = useRef<string | null>(null);
  const hasInitialSizeRef = useRef(false);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [filter, setFilter] = useState<{ id: string; svg: string } | null>(null);
  const [mode] = useState(() => detectGlassMode());

  useEffect(() => {
    const el = rootRef.current;
    if (!el || mode !== 'pending') return;

    let debounceTimer: number | undefined;
    const ro = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const box = entry.borderBoxSize?.[0];
      const nextW = Math.max(1, Math.round(box?.inlineSize ?? entry.contentRect.width));
      const nextH = Math.max(1, Math.round(box?.blockSize ?? entry.contentRect.height));
      if (nextW < 8 || nextH < 8) return;

      const commitSize = () => {
        setSize((prev) =>
          Math.abs(prev.w - nextW) >= 4 || Math.abs(prev.h - nextH) >= 4
            ? { w: nextW, h: nextH }
            : prev
        );
      };

      if (!hasInitialSizeRef.current) {
        hasInitialSizeRef.current = true;
        commitSize();
      } else {
        window.clearTimeout(debounceTimer);
        debounceTimer = window.setTimeout(commitSize, 90);
      }
    });

    ro.observe(el);
    return () => {
      window.clearTimeout(debounceTimer);
      ro.disconnect();
    };
  }, [mode]);

  useEffect(() => {
    if (mode !== 'pending' || size.w <= 8 || size.h <= 8) return;
    let cancelled = false;

    // ponytail: clamp DPR on large cards (>160k px) to keep PNG displacement synthesis fast
    const effectiveDpr =
      size.w * size.h > 160000 ? 0.5 : Math.min(window.devicePixelRatio || 1, maxMapDpr);

    (async () => {
      try {
        const mapUrl = await generateDisplacementBlobUrl({
          width: size.w,
          height: size.h,
          radius: Math.min(radius, size.w / 2, size.h / 2),
          bevelDepth: Math.min(bevelDepth, Math.min(size.w, size.h) / 2),
          dpr: effectiveDpr,
        });

        await new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = img.onerror = () => resolve();
          img.src = mapUrl;
        });

        if (cancelled) {
          URL.revokeObjectURL(mapUrl);
          return;
        }

        const prevBlob = blobRef.current;
        blobRef.current = mapUrl;
        if (prevBlob) {
          requestAnimationFrame(() => URL.revokeObjectURL(prevBlob));
        }

        const id = `lg-${reactId}-${size.w}x${size.h}-${Date.now().toString(36)}`;
        setFilter({
          id,
          svg: buildFilterSvg({ id, mapUrl, width: size.w, height: size.h, scale, aberration, frost }),
        });
      } catch {
        // Preserve frosted backdrop safely
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [mode, size.w, size.h, radius, bevelDepth, scale, aberration, frost, maxMapDpr, reactId]);

  useEffect(() => () => {
    if (blobRef.current) URL.revokeObjectURL(blobRef.current);
  }, []);

  const backdrop =
    mode === 'opaque'
      ? 'none'
      : mode === 'simple'
        ? 'blur(20px) saturate(1.4)'
        : filter
          ? `url(#${filter.id}) blur(1px) saturate(${saturation}) brightness(${brightness})`
          : 'blur(14px) saturate(1.5) brightness(1.04)';

  const modeClass =
    mode === 'simple'
      ? 'lg-surface lg-simple'
      : mode === 'opaque'
        ? 'lg-surface lg-opaque'
        : 'lg-surface';

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = rootRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--lg-mx', `${Math.round(e.clientX - rect.left)}px`);
      el.style.setProperty('--lg-my', `${Math.round(e.clientY - rect.top)}px`);
    }
    rest.onMouseMove?.(e);
  };

  return (
    <div
      ref={rootRef}
      data-refract={mode === 'pending' && filter ? 'true' : 'false'}
      className={`${modeClass} ${className}`.trim()}
      onMouseMove={handleMouseMove}
      style={{
        ['--lg-tint-bg' as string]: `rgb(${tintRgb} / ${tint})`,
        borderRadius: radius,
        backdropFilter: backdrop,
        WebkitBackdropFilter: backdrop,
        ...style,
      }}
      {...rest}
    >
      {filter && (
        <span
          key={filter.id}
          aria-hidden="true"
          className="lg-svg-host"
          dangerouslySetInnerHTML={{ __html: filter.svg }}
        />
      )}
      {children}
    </div>
  );
};
