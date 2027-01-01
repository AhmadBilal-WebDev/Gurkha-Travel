import React from "react";
import styles from "./HotelDetailLoader.module.css";

function Bone({ className = "", style }) {
  return <div className={`${styles.bone} ${className}`} style={style} aria-hidden="true" />;
}

export default function HotelDetailLoader() {
  return (
    <div className={styles.wrapper} role="status" aria-live="polite" aria-busy="true">
      <div className={styles.statusBar}>
        <span className={styles.spinner} aria-hidden="true" />
        <div>
          <p className={styles.statusTitle}>Loading hotel details</p>
          <p className={styles.statusText}>Photos, stay dates, rooms and prices are being prepared.</p>
        </div>
      </div>

      <div className={styles.gallery} aria-hidden="true">
        <Bone className={styles.galleryMain} />
        <div className={styles.galleryGrid}>
          {Array.from({ length: 4 }).map((_, index) => (
            <Bone key={index} className={styles.galleryThumb} />
          ))}
        </div>
      </div>

      <div className={styles.hotelIntro} aria-hidden="true">
        <Bone className={styles.kicker} />
        <Bone className={styles.title} />
        <Bone className={styles.address} />
        <div className={styles.headerChips}>
          <Bone className={styles.headerChip} />
          <Bone className={styles.headerChip} />
          <Bone className={styles.headerChip} />
        </div>
      </div>

      <div className={styles.infoCard} aria-hidden="true">
        <Bone className={styles.sectionTitle} />
        <Bone className={`${styles.line} ${styles.lineWide}`} />
        <Bone className={`${styles.line} ${styles.lineMid}`} />
        <Bone className={`${styles.line} ${styles.lineShort}`} />

        <Bone className={styles.sectionTitle} />
        <div className={styles.chips}>
          {Array.from({ length: 6 }).map((_, index) => (
            <Bone key={index} className={styles.chip} />
          ))}
        </div>
      </div>

      <div className={styles.roomsCard} aria-hidden="true">
        <div className={styles.roomsHeader}>
          <Bone className={styles.roomsTitle} />
        </div>

        <div className={styles.pills}>
          <Bone className={styles.pill} />
          <Bone className={styles.pill} />
          <Bone className={styles.pill} />
        </div>

        <div className={styles.roomsLayout}>
          <div>
            {[0, 1].map((roomIndex) => (
              <div key={roomIndex} className={styles.roomCard}>
                <Bone className={styles.roomImage} />
                <div>
                  <Bone className={styles.roomName} />
                  <Bone className={styles.roomMeta} />
                  <div className={styles.rateRow}>
                    <Bone className={styles.rateText} />
                    <Bone className={styles.ratePrice} />
                  </div>
                  <div className={styles.rateRow}>
                    <Bone className={styles.rateText} />
                    <Bone className={styles.ratePrice} />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className={styles.summaryCard}>
            <Bone className={styles.summaryTitle} />
            <Bone className={styles.summaryLine} />
            <Bone className={styles.summaryLine} />
            <Bone className={styles.summaryLine} style={{ width: "70%" }} />
            <Bone className={styles.summaryButton} />
          </div>
        </div>
      </div>

      <div className={styles.mapCard} aria-hidden="true">
        <Bone className={styles.map} />
      </div>

      <span className={styles.srOnly}>Loading hotel details</span>
    </div>
  );
}
