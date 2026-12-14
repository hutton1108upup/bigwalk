'use client';

import Image from 'next/image';
import { useRef } from 'react';

type ZoomableImageProps = {
  src: string;
  alt: string;
  width: number;
  height: number;
  sizes: string;
  caption?: string;
};

export function ZoomableImage({
  src,
  alt,
  width,
  height,
  sizes,
  caption,
}: ZoomableImageProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  function openZoom() {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }

  function closeZoom() {
    const dialog = dialogRef.current;
    if (dialog && dialog.open) {
      dialog.close();
    }
  }

  return (
    <>
      <button
        type="button"
        className="zoomable-image__trigger"
        onClick={openZoom}
        aria-label={`Enlarge image: ${alt}`}
      >
        <Image src={src} width={width} height={height} alt={alt} sizes={sizes} />
        <span className="zoomable-image__badge" aria-hidden="true">
          Tap to zoom
        </span>
      </button>
      <dialog
        ref={dialogRef}
        className="zoomable-image__dialog"
        aria-label={alt}
        onClick={(event) => {
          if (event.target === dialogRef.current) closeZoom();
        }}
      >
        <div className="zoomable-image__frame">
          <div className="zoomable-image__toolbar">
            <span>{caption ?? alt}</span>
            <button
              type="button"
              className="zoomable-image__close"
              onClick={closeZoom}
            >
              Close ✕
            </button>
          </div>
          <div className="zoomable-image__canvas">
            <img src={src} alt={alt} width={width} height={height} loading="lazy" />
          </div>
        </div>
      </dialog>
    </>
  );
}
