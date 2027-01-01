'use client'
import React, { useState, useEffect } from 'react'
import { Modal } from '@mantine/core';
import Image from "next/image";
import Lightbox from "yet-another-react-lightbox";
import { HiOutlinePhotograph } from "react-icons/hi";
import styles from "./GalleryImages.module.css";

export default function GalleryImages({ imageList }) {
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
      setIsMobile(window.innerWidth < 768);
    };
    updateLayout();
    window.addEventListener('resize', updateLayout);
    return () => window.removeEventListener('resize', updateLayout);
  }, []);

  const normalizeImageSrc = (raw) => {
    if (!raw) return '/images/hotelloadimg.jpg';
    if (raw.startsWith('data:') || raw.startsWith('/')) return raw;
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.startsWith('//')) {
      if (typeof window !== 'undefined') return window.location.protocol + raw;
      return 'https:' + raw;
    }
    return 'http://' + raw.replace(/^\/+/, '');
  };

  const openLightboxAt = (index) => {
    setCurrentIndex(index);
    setBasicExampleOpen(true);
  };

  const allPhotosBtn = images.length > 0 ? (
    <button type="button" onClick={handlemodalopenclose} className={styles.viewAllBtn}>
      <HiOutlinePhotograph size={16} aria-hidden="true" />
      All {images.length} photo{images.length !== 1 ? 's' : ''}
    </button>
  ) : null;

  return (
    <div>
      <div className={styles.gallery}>
        <div className={styles.mainWrap}>
          <Image
            onClick={() => openLightboxAt(0)}
            height={420}
            unoptimized
            className={styles.image}
            alt="Hotel Image"
            width={720}
            src={normalizeImageSrc(images[0]?.url)}
            onError={e => { e.currentTarget.src = '/images/hotelloadimg.jpg'; }}
          />
          {thumbImages.length === 0 && allPhotosBtn}
        </div>

        {thumbImages.length > 0 && (
          <div className={styles.thumbGrid}>
            {thumbImages.map((item, index) => (
              <div key={index} className={styles.thumbWrap}>
                <Image
                  onClick={() => openLightboxAt(index + 1)}
                  unoptimized
                  height={200}
                  width={320}
                  alt={`Hotel image ${index + 2}`}
                  className={styles.image}
                  src={normalizeImageSrc(item?.url)}
                  onError={e => { e.currentTarget.src = '/images/hotelloadimg.jpg'; }}
                />
                {index === lastThumbIndex && (
                  <button
                    type="button"
                    onClick={handlemodalopenclose}
                    className={`${styles.viewAllBtn}${index === mobileLastThumbIndex ? '' : ` ${styles.desktopOnly}`}`}
                  >
                    <HiOutlinePhotograph size={16} aria-hidden="true" />
                    All {images.length} photo{images.length !== 1 ? 's' : ''}
                  </button>
                )}
                {index === mobileLastThumbIndex && index !== lastThumbIndex && (
                  <button
                    type="button"
                    onClick={handlemodalopenclose}
                    className={`${styles.viewAllBtn} ${styles.mobileOnly}`}
                  >
                    <HiOutlinePhotograph size={16} aria-hidden="true" />
                    All {images.length} photo{images.length !== 1 ? 's' : ''}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        lockScroll
        trapFocus
        centered
        overlayProps={{ backgroundOpacity: 0.55, blur: 3 }}
        opened={modalOpen}
        onClose={handlemodalopenclose}
        size={isMobile ? '100%' : '75%'}
        title="Hotel Images"
      >
        <div className={styles.modalGrid}>
          {images.map((image, index) => (
            <div key={index} className={styles.modalItem}>
              <Image
                height={200}
                width={300}
                unoptimized
                onClick={() => openLightboxAt(index)}
                className={styles.image}
                src={normalizeImageSrc(image?.url)}
                alt={`Hotel image ${index + 1}`}
                onError={e => { e.currentTarget.src = '/images/hotelloadimg.jpg'; }}
              />
            </div>
          ))}
        </div>
      </Modal>

      <Lightbox
        open={basicExampleOpen}
        close={() => setBasicExampleOpen(false)}
        slides={images.map((img) => ({ src: normalizeImageSrc(img?.url) }))}
        index={currentIndex}
      />
    </div>
  )
}
