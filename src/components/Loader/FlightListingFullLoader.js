import React from "react";
import cardStyles from "@/components/Flights/FlightCard.module.css";
import sortStyles from "@/components/Flights/Filters/SortOption.module.css";
import "@/components/Flights/Filters/FlightFilters.css";
import styles from "./FlightListingSkeletonLoader.module.css";

function Skel({ className = "", style }) {
    return <span className={`${styles.skel} ${className}`.trim()} style={style} aria-hidden="true" />;
}

function FilterRowSkeleton() {
    return (
        <div className={styles.filterRow}>
            <Skel className={styles.filterCheck} />
            <Skel className={styles.filterLabel} />
            <Skel className={styles.filterCount} />
        </div>
    );
}

function FilterSectionSkeleton({ rows = 3, titleWidth = "42%" }) {
    return (
        <div className="flight-filter-sidebar__section">
            <Skel className={styles.filterTitle} style={{ width: titleWidth }} />
            <div className={styles.filterRows}>
                {Array.from({ length: rows }).map((_, index) => (
                    <FilterRowSkeleton key={index} />
                ))}
            </div>
        </div>
    );
}

function TimeSlotSkeleton() {
    return (
        <div className="flight-filter-sidebar__section">
            <Skel className={styles.filterTitle} style={{ width: "58%" }} />
            <div className={styles.timeGrid}>
                {Array.from({ length: 4 }).map((_, index) => (
                    <div key={index} className={styles.timeCard}>
                        <Skel className={styles.timeIcon} />
                        <Skel className={styles.timeLabel} />
                        <Skel className={styles.timePrice} />
                    </div>
                ))}
            </div>
        </div>
    );
}

function SliderSkeleton({ titleWidth = "54%" }) {
    return (
        <div className="flight-filter-sidebar__section">
            <Skel className={styles.filterTitle} style={{ width: titleWidth }} />
            <Skel className={styles.sliderTrack} />
            <div className={styles.sliderEnds}>
                <Skel className={styles.sliderEnd} />
                <Skel className={styles.sliderEnd} />
            </div>
        </div>
    );
}

function FilterSidebarSkeleton() {
    return (
        <div className="col-lg-3 d-none d-lg-block">
            <div className="filter_box flight-filter-sidebar rounded-4">
                <div className="flight-filter-sidebar__header">
                    <Skel className={styles.filterIcon} />
                    <Skel className={styles.filterHeading} />
                </div>
                <FilterSectionSkeleton rows={3} titleWidth="28%" />
                <FilterSectionSkeleton rows={4} titleWidth="36%" />
                <FilterSectionSkeleton rows={2} titleWidth="34%" />
                <FilterSectionSkeleton rows={3} titleWidth="62%" />
                <TimeSlotSkeleton />
                <TimeSlotSkeleton />
                <SliderSkeleton titleWidth="52%" />
                <SliderSkeleton titleWidth="46%" />
                <div className="flight-filter-sidebar__footer">
                    <Skel className={styles.resetBtn} />
                </div>
            </div>
        </div>
    );
}

function FlightCardSkeleton() {
    return (
        <article className={`${cardStyles.fcCard} ${styles.cardSkeleton}`} aria-hidden="true">
            <div className={cardStyles.fcGrid}>
                <div className={cardStyles.fcLegs}>
                    <div className={cardStyles.fcLeg}>
                        <div className={cardStyles.fcAirline}>
                            <div className={cardStyles.fcLogoRow}>
                                <Skel className={styles.logo} />
                            </div>
                            <div className={cardStyles.fcAirlineCopy}>
                                <Skel className={styles.airlineName} />
                                <Skel className={styles.flightNo} />
                                <Skel className={styles.metaLine} />
                                <Skel className={styles.metaLine} />
                                <Skel className={styles.metaLineShort} />
                            </div>
                        </div>
                        <div className={cardStyles.fcJourney}>
                            <div className={cardStyles.fcTimeline}>
                                <div className={cardStyles.fcEndpoint}>
                                    <Skel className={styles.time} />
                                    <Skel className={styles.code} />
                                </div>
                                <div className={cardStyles.fcMid}>
                                    <Skel className={styles.duration} />
                                    <Skel className={styles.track} />
                                    <Skel className={styles.stops} />
                                </div>
                                <div className={`${cardStyles.fcEndpoint} ${cardStyles.fcEndpointRight}`}>
                                    <Skel className={`${styles.time} ${styles.alignEnd}`} />
                                    <Skel className={`${styles.code} ${styles.alignEnd}`} />
                                </div>
                            </div>
                            <div className={styles.routePill}>
                                <Skel className={styles.routeLine} />
                                <Skel className={styles.routeLineShort} />
                            </div>
                            <div className={styles.chips}>
                                <Skel className={styles.chip} />
                                <Skel className={styles.chip} />
                            </div>
                        </div>
                    </div>
                </div>
                <div className={cardStyles.fcPriceRail}>
                    <div className={cardStyles.fcPriceBlock}>
                        <Skel className={styles.priceLabel} />
                        <Skel className={styles.priceMain} />
                        <Skel className={styles.priceAvg} />
                        <Skel className={styles.fareBtn} />
                        <Skel className={styles.priceStops} />
                    </div>
                    <div className={cardStyles.fcActions}>
                        <Skel className={styles.selectBtn} />
                        <Skel className={styles.detailsBtn} />
                    </div>
                </div>
            </div>
        </article>
    );
}

export default function FlightListingFullLoader() {
    return (
        <div className={styles.wrapper} role="status" aria-busy="true" aria-label="Loading flights">
            <div className={styles.mobileTrigger}>
                <Skel className={styles.mobileFilterBtn} />
            </div>

            <div className="row g-3">
                <FilterSidebarSkeleton />
                <div className="col-lg-9 col-12">
                    <div className={sortStyles.header}>
                        <div className={sortStyles.copy}>
                            <Skel className={styles.sortTitle} />
                            <Skel className={styles.sortSubtitle} />
                        </div>
                        <div className={sortStyles.sorts}>
                            {Array.from({ length: 3 }).map((_, index) => (
                                <div key={index} className={styles.sortItem}>
                                    <Skel className={styles.sortLabel} />
                                    <Skel className={styles.sortPrice} />
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className={cardStyles.flightListWrap}>
                        <FlightCardSkeleton />
                        <FlightCardSkeleton />
                        <FlightCardSkeleton />
                        <FlightCardSkeleton />
                    </div>
                </div>
            </div>
        </div>
    );
}
