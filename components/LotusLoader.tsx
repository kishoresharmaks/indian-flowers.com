'use client';

import React from 'react';
import styles from './LotusLoader.module.css';

interface LotusLoaderProps {
  label?: string;
  fullScreen?: boolean;
}

export default function LotusLoader({
  label = 'Loading',
  fullScreen = true,
}: LotusLoaderProps) {
  return (
    <div
      className={`${styles.lotusLoader} ${fullScreen ? '' : styles.lotusLoaderRelative}`}
      role="status"
      aria-label={label}
    >
      <div className={styles.lotusOrbit}>
        <span className={`${styles.orbitDot} ${styles.dotRight}`} />
        <span className={`${styles.orbitDot} ${styles.dotLeft}`} />
      </div>

      <div className={styles.logoEmblemWrap}>
        <img
          src="/the-indian-flowers-emblem.webp?v=5"
          alt="Indian-Flowers.com"
          width={124}
          height={124}
          loading="eager"
          decoding="sync"
          className={styles.logoEmblem}
          onError={(e) => {
            const img = e.currentTarget;
            if (!img.dataset.fallbackApplied) {
              img.dataset.fallbackApplied = '1';
              img.src = '/the-indian-flowers-emblem.png?v=5';
            }
          }}
        />
      </div>

      <div className={styles.lotusShadow} />
      <p className={styles.lotusLabel}>
        {label}
        <span className={styles.loadingDots} />
      </p>
    </div>
  );
}
