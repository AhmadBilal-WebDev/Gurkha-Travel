'use client'
import React, { useState, useEffect } from 'react'
import { Modal, Grid, GridCol } from '@mantine/core';
import Image from "next/image";
import Lightbox from "yet-another-react-lightbox";

export default function PackageGalleryImages({ imageList }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [basicExampleOpen, setBasicExampleOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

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

  const openLightboxAt = (index) => {
    setCurrentIndex(index);
    setBasicExampleOpen(true);
  };

  if (!imageList?.length) return null;

  return (
    <div className="position-relative w-100 h-100">
      <Image
        onClick={() => openLightboxAt(0)}
        fill
        className="object-fit-cover rounded"
        alt="Package Image"
        src={imageList[0]}
        sizes="(max-width: 992px) 100vw, 48vw"
        style={{ cursor: 'pointer' }}
      />
      <button
        onClick={handlemodalopenclose}
        className="btn btn-light text-success position-absolute bottom-0 start-0 m-2 fw-bold"
        style={{ zIndex: 2 }}
      >
        View All Photos
      </button>
      <Lightbox
        open={basicExampleOpen}
        close={() => setBasicExampleOpen(false)}
        slides={imageList.map((img) => ({ src: img }))}
        index={currentIndex}
      />
      <Modal overlayProps={{ backgroundOpacity: 0.55, blur: 3, }} opened={modalOpen} onClose={handlemodalopenclose} size={isMobile ? '100%' : '75%'} title="Images">
        <Grid grow gutter="xs">
          <GridCol span={{ base: 12, md: 12, lg: 8 }}>
            <Grid grow gutter="xs">
              {imageList.map((image, index) => {
                let spanValue;
                if (index === 0) {
                  spanValue = { base: 12, md: 6 };
                } else if (index === 1 || index === 2) {
                  spanValue = { base: 6, md: 3 };
                } else {
                  spanValue = { base: 6, md: 4 };
                }

                return (
                  <GridCol key={index} span={spanValue}>
                    <Image
                      height={200}
                      width={300}
                      onClick={() => openLightboxAt(index)}
                      className="w-100 object-fit-cover rounded"
                      src={image}
                      quality={100}
                      alt={`Package image ${index + 1}`}
                    />
                  </GridCol>
                );
              })}
            </Grid>
          </GridCol>
        </Grid>
      </Modal>
    </div>
  )
}
