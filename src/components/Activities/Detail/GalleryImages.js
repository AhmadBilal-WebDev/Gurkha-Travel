'use client'
import React, { useState, useEffect } from 'react'
import { Modal } from '@mantine/core';
import Image from "next/image";
import Lightbox from "yet-another-react-lightbox";
import { useRouter, useSearchParams } from "next/navigation";
import { HiOutlinePhotograph } from "react-icons/hi";
import { MdArrowBack } from "react-icons/md";
import styles from "./GalleryImages.module.css";

const getImageSrc = (image) => {
  if (!image) return '/images/placeholder.jpg';
  if (typeof image === 'string') return image;
  return image.url || image.src || '/images/placeholder.jpg';
};

export default function GalleryImages({ imageList }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [modalOpen, setModalOpen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [basicExampleOpen, setBasicExampleOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const images = Array.isArray(imageList) ? imageList.filter(Boolean) : [];
  const thumbImages = images.slice(1, 5);
  const lastThumbIndex = thumbImages.length - 1;
  const mobileLastThumbIndex = Math.min(1, lastThumbIndex);

  const handlemodalopenclose = () => {
    setModalOpen(!modalOpen)
  };

  useEffect(() => {
    const updateLayout = () => {
      setIsMobile(window.innerWidth < 992);
    };
    updateLayout();
    window.addEventListener('resize', updateLayout);
    return () => window.removeEventListener('resize', updateLayout);
  }, []);

  const openLightboxAt = (index) => {
    setCurrentIndex(index);
    setBasicExampleOpen(true);
  };

  const goBackToResults = () => {
    try {
      const referrer = document.referrer;
      if (referrer) {
        const referrerUrl = new URL(referrer);
        if (
          referrerUrl.origin === window.location.origin &&
          referrerUrl.pathname === '/activities'
        ) {
          router.back();
          return;
        }
      }
    } catch {
      // Fall through to listing if referrer cannot be read.
    }

    const params = new URLSearchParams();
    const date = searchParams.get('from') || searchParams.get('date');
    if (date) params.set('date', date);
    router.push(params.toString() ? `/activities?${params.toString()}` : '/activities');
  };

  const photoLabel = `All ${images.length} photo${images.length !== 1 ? 's' : ''}`;

  const allPhotosBtn = images.length > 0 ? (
    <button type="button" onClick={handlemodalopenclose} className={styles.viewAllBtn}>
      <HiOutlinePhotograph size={16} aria-hidden="true" />
      {photoLabel}
    </button>
  ) : null;

  return (
    <div className={styles.gallerySection}>
      <button type="button" className={styles.backToResults} onClick={goBackToResults}>
        <MdArrowBack size={16} aria-hidden="true" />
        Back to results
      </button>

      {images.length > 0 && (
        <div className={styles.gallery}>
          <div className={styles.mainWrap}>
            <Image
              onClick={() => openLightboxAt(0)}
              height={420}
              className={styles.image}
              alt="Activity image"
              width={720}
              src={getImageSrc(images[0])}
            />
            {thumbImages.length === 0 && allPhotosBtn}
          </div>

          {thumbImages.length > 0 && (
            <div className={styles.thumbGrid}>
              {thumbImages.map((item, index) => (
                <div key={index} className={styles.thumbWrap}>
                  <Image
                    onClick={() => openLightboxAt(index + 1)}
                    height={200}
                    width={320}
                    alt={`Activity image ${index + 2}`}
                    className={styles.image}
                    src={getImageSrc(item)}
                  />
                  {index === lastThumbIndex && (
                    <button
                      type="button"
                      onClick={handlemodalopenclose}
                      className={`${styles.viewAllBtn}${index === mobileLastThumbIndex ? '' : ` ${styles.desktopOnly}`}`}
                    >
                      <HiOutlinePhotograph size={16} aria-hidden="true" />
                      {photoLabel}
                    </button>
                  )}
                  {index === mobileLastThumbIndex && index !== lastThumbIndex && (
                    <button
                      type="button"
                      onClick={handlemodalopenclose}
                      className={`${styles.viewAllBtn} ${styles.mobileOnly}`}
                    >
                      <HiOutlinePhotograph size={16} aria-hidden="true" />
                      {photoLabel}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal
        overlayProps={{ backgroundOpacity: 0.55, blur: 3 }}
        opened={modalOpen}
        onClose={handlemodalopenclose}
        size={isMobile ? '100%' : '75%'}
        title="Activity Images"
      >
        <div className={styles.modalGrid}>
          {images.map((image, index) => (
            <div key={index} className={styles.modalItem}>
              <Image
                height={200}
                width={300}
                onClick={() => openLightboxAt(index)}
                className={styles.image}
                src={getImageSrc(image)}
                alt={`Activity image ${index + 1}`}
              />
            </div>
          ))}
        </div>
      </Modal>

      <Lightbox
        open={basicExampleOpen}
        close={() => setBasicExampleOpen(false)}
        slides={images.map((img) => ({ src: getImageSrc(img) }))}
        index={currentIndex}
      />
    </div>
  )
}
