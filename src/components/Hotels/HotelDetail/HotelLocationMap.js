'use client';

import React, { useEffect, useRef, useState } from 'react';
import styles from '@/app/hotels/[...slug]/hotelDetail.module.css';

export default function HotelLocationMap({ latitude, longitude }) {
  const wrapRef = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return undefined;

    const updateSize = () => {
      const width = Math.round(wrap.clientWidth);
      const height = Math.round(wrap.clientHeight);
      if (width < 1 || height < 1) return;
      setSize((prev) => (
        prev.width === width && prev.height === height ? prev : { width, height }
      ));
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(wrap);
    window.addEventListener('resize', updateSize);
    window.addEventListener('orientationchange', updateSize);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateSize);
      window.removeEventListener('orientationchange', updateSize);
    };
  }, []);

  const hasCoords = latitude != null && longitude != null && latitude !== '' && longitude !== '';
  const mapSrc = hasCoords
    ? `https://maps.google.com/maps?q=${latitude},${longitude}&z=14&output=embed`
    : '';

  return (
    <div ref={wrapRef} className={styles.mapCard}>
      {size.width > 0 && mapSrc && (
        <iframe
          key={`${size.width}x${size.height}-${latitude}-${longitude}`}
          className={styles.mapFrame}
          title="Hotel location map"
          src={mapSrc}
          width={size.width}
          height={size.height}
          loading="eager"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
          style={{
            width: `${size.width}px`,
            height: `${size.height}px`,
            border: 0,
            display: 'block',
          }}
        />
      )}
    </div>
  );
}
