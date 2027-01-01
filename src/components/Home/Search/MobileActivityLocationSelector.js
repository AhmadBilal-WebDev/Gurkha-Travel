'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FaCheck, FaMapMarkerAlt, FaSearch, FaTimes } from 'react-icons/fa';
import styles from './MobileHotelLocationSelector.module.css';

function LetterThumb({ label }) {
  const letter = (label || '?').charAt(0).toUpperCase();
  return (
    <div className={styles.locationIconWrapper} aria-hidden="true">
      <span style={{ fontWeight: 800, color: '#1a7a3c', fontSize: 18 }}>{letter}</span>
    </div>
  );
}

export default function MobileActivityLocationSelector({
  isOpen,
  onClose,
  searchQuery = '',
  onSearchChange,
  onClearSearch,
  selectedLocation = null,
  localDestinations = [],
  googlePredictions = [],
  isGoogleLoading = false,
  onSelectLocal,
  onSelectGoogle,
}) {
  const modalRef = useRef(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const scrollYRef = useRef(0);
  const [portalReady, setPortalReady] = useState(false);

  const isActivelyTyping =
    Boolean(searchQuery?.trim()) && searchQuery !== selectedLocation?.label;

  const keepModalOnScreen = useCallback(() => {
    const el = modalRef.current;
    if (!el) return;
    window.scrollTo(0, 0);
    el.scrollTop = 0;
    el.style.top = '';
    el.style.height = '';
    el.style.bottom = '';
    el.style.left = '';
    el.style.width = '';
  }, []);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    scrollYRef.current = window.scrollY;
    const { body, documentElement: html } = document;

    const prev = {
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
      bodyHeight: body.style.height,
      bodyTouchAction: body.style.touchAction,
      bodyBg: body.style.backgroundColor,
      htmlOverflow: html.style.overflow,
      htmlOverscroll: html.style.overscrollBehavior,
      htmlBg: html.style.backgroundColor,
      htmlHeight: html.style.height,
    };

    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${scrollYRef.current}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.height = '100%';
    body.style.touchAction = 'none';
    body.style.backgroundColor = '#ffffff';
    html.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    html.style.backgroundColor = '#ffffff';
    html.style.height = '100%';

    const preventBackgroundScroll = (e) => {
      const list = listRef.current;
      if (list && (e.target === list || list.contains(e.target))) return;
      e.preventDefault();
    };

    document.addEventListener('touchmove', preventBackgroundScroll, { passive: false });
    document.addEventListener('wheel', preventBackgroundScroll, { passive: false });

    const focusTimer = setTimeout(() => {
      keepModalOnScreen();
      inputRef.current?.focus({ preventScroll: true });
      keepModalOnScreen();
    }, 50);

    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('touchmove', preventBackgroundScroll);
      document.removeEventListener('wheel', preventBackgroundScroll);
      body.style.overflow = prev.bodyOverflow;
      body.style.position = prev.bodyPosition;
      body.style.top = prev.bodyTop;
      body.style.left = prev.bodyLeft;
      body.style.right = prev.bodyRight;
      body.style.width = prev.bodyWidth;
      body.style.height = prev.bodyHeight;
      body.style.touchAction = prev.bodyTouchAction;
      body.style.backgroundColor = prev.bodyBg;
      html.style.overflow = prev.htmlOverflow;
      html.style.overscrollBehavior = prev.htmlOverscroll;
      html.style.backgroundColor = prev.htmlBg;
      html.style.height = prev.htmlHeight;
      window.scrollTo(0, scrollYRef.current);
    };
  }, [isOpen, keepModalOnScreen]);

  useEffect(() => {
    if (!isOpen) return;
    keepModalOnScreen();
    const onViewportScroll = () => keepModalOnScreen();
    window.visualViewport?.addEventListener('scroll', onViewportScroll);
    window.visualViewport?.addEventListener('resize', onViewportScroll);
    return () => {
      window.visualViewport?.removeEventListener('scroll', onViewportScroll);
      window.visualViewport?.removeEventListener('resize', onViewportScroll);
    };
  }, [isOpen, keepModalOnScreen]);

  if (!isOpen || !portalReady) return null;

  const hasLocal = localDestinations.length > 0;
  const hasGoogle = isActivelyTyping && googlePredictions.length > 0;
  const showNoResults =
    isActivelyTyping && !isGoogleLoading && !hasGoogle && !hasLocal;

  const sectionTitle = selectedLocation && !isActivelyTyping
    ? 'Selected Location'
    : isActivelyTyping
      ? (isGoogleLoading ? 'Searching...' : 'Search Results')
      : 'Popular Destinations';

  const renderLocalRow = (destination, isSelected = false) => (
    <button
      key={`${destination.source || 'api'}-${destination.value}`}
      type="button"
      className={`${styles.locationOption}${isSelected ? ` ${styles.selectedLocation}` : ''}`}
      onClick={() => onSelectLocal?.(destination)}
    >
      {destination.photoUrl ? (
        <div className={styles.locationIconWrapper}>
          <img
            src={destination.photoUrl}
            alt=""
            style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 12 }}
          />
        </div>
      ) : (
        <LetterThumb label={destination.label} />
      )}
      <div className={styles.locationDetails}>
        <div className={styles.locationName}>{destination.label}</div>
        <div className={styles.locationCountry}>{destination.country}</div>
      </div>
      {isSelected ? <FaCheck className={styles.checkIcon} aria-hidden /> : null}
    </button>
  );

  return createPortal(
    <>
      <div className={styles.pageMask} aria-hidden="true" />
      <div className={styles.mobileLocationSelector} ref={modalRef}>
        <div className={styles.stickyTop}>
          <div className={styles.header}>
            <button
              type="button"
              className={styles.closeButton}
              onClick={onClose}
              aria-label="Close"
            >
              <FaTimes />
            </button>
            <h2 className={styles.title}>Select Location</h2>
          </div>

          <div className={styles.searchContainer}>
            <div className={styles.searchWrapper}>
              <FaSearch className={styles.searchIcon} />
              <input
                ref={inputRef}
                type="search"
                inputMode="search"
                className={styles.searchInput}
                placeholder="Search destinations, cities..."
                value={searchQuery}
                onChange={onSearchChange}
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
              />
              {searchQuery ? (
                <button
                  type="button"
                  className={styles.clearSearchButton}
                  onClick={onClearSearch}
                  aria-label="Clear search"
                >
                  <FaTimes />
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div className={styles.locationListContainer} ref={listRef}>
          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <FaMapMarkerAlt className={styles.sectionIcon} aria-hidden />
              {sectionTitle}
            </div>

            {selectedLocation && !isActivelyTyping ? (
              <>
                {renderLocalRow(selectedLocation, true)}
                {hasLocal ? (
                  <div className={styles.sectionHeader}>Other Destinations</div>
                ) : null}
              </>
            ) : null}

            {isActivelyTyping && hasLocal ? (
              <div className={styles.sectionHeader}>Our Destinations</div>
            ) : null}

            {localDestinations
              .filter((d) => !(selectedLocation && !isActivelyTyping && d.value === selectedLocation.value))
              .map((destination) => renderLocalRow(destination))}

            {hasGoogle ? (
              <>
                <div className={styles.sectionHeader}>More Locations</div>
                {googlePredictions.map((prediction) => {
                  const mainText =
                    prediction.structured_formatting?.main_text || prediction.description;
                  const secondaryText =
                    prediction.structured_formatting?.secondary_text || '';

                  return (
                    <button
                      key={prediction.place_id}
                      type="button"
                      className={styles.locationOption}
                      onClick={() => onSelectGoogle?.(prediction)}
                    >
                      <LetterThumb label={mainText} />
                      <div className={styles.locationDetails}>
                        <div className={styles.locationName}>{mainText}</div>
                        <div className={styles.locationCountry}>{secondaryText}</div>
                      </div>
                    </button>
                  );
                })}
              </>
            ) : null}

            {isActivelyTyping && !hasLocal && isGoogleLoading && !hasGoogle ? (
              <div className={styles.emptyState}>
                <p className={styles.emptyText}>Searching locations...</p>
              </div>
            ) : null}

            {showNoResults ? (
              <div className={styles.emptyState}>
                <FaMapMarkerAlt className={styles.emptyIcon} aria-hidden />
                <p className={styles.emptyText}>No locations found</p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </>,
    document.body
  );
}
