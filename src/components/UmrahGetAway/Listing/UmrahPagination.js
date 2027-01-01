'use client';
import React, { useEffect, useRef, useState } from 'react';

const LOAD_MORE_MARGIN = 200;

function isSentinelVisible(el) {
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  return rect.top < window.innerHeight + LOAD_MORE_MARGIN && rect.bottom > -LOAD_MORE_MARGIN;
}

export default function UmrahPagination({ hasMore, onLoadMore }) {
  const sentinelRef = useRef(null);
  const onLoadMoreRef = useRef(onLoadMore);
  const hasMoreRef = useRef(hasMore);
  const loadingLockRef = useRef(false);
  const [observeTick, setObserveTick] = useState(0);

  useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  }, [onLoadMore]);

  useEffect(() => {
    hasMoreRef.current = hasMore;
  }, [hasMore]);

  useEffect(() => {
    if (!hasMore) return undefined;

    const el = sentinelRef.current;
    if (!el) return undefined;

    const loadIfVisible = () => {
      if (!hasMoreRef.current || loadingLockRef.current) return;
      if (!isSentinelVisible(el)) return;

      loadingLockRef.current = true;
      onLoadMoreRef.current();

      requestAnimationFrame(() => {
        loadingLockRef.current = false;
        // Re-check after the next page paints. IntersectionObserver does not
        // fire again if the sentinel never left the viewport.
        setObserveTick((tick) => tick + 1);
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadIfVisible();
      },
      { rootMargin: `${LOAD_MORE_MARGIN}px` }
    );

    observer.observe(el);
    loadIfVisible();

    return () => observer.disconnect();
  }, [hasMore, observeTick]);

  if (!hasMore) return null;

  return (
    <div
      ref={sentinelRef}
      className="d-flex justify-content-center align-items-center w-100 mt-4 py-3"
    >
      <div className="spinner-border spinner-border-sm text-secondary" role="status">
        <span className="visually-hidden">Loading more...</span>
      </div>
    </div>
  );
}
