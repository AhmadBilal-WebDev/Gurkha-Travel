'use client'
import React, { useMemo } from 'react'
import { Modal } from "@mantine/core";
import Image from "next/image";
import moment from 'moment';
import { GoPerson } from 'react-icons/go';
import { PiSuitcaseRolling } from 'react-icons/pi';
import { GiGearStickPattern } from 'react-icons/gi';
import { FaCar, FaCheck } from 'react-icons/fa';
import { MdCalendarMonth, MdOutlineRoute } from 'react-icons/md';
import { IoShieldCheckmarkOutline } from 'react-icons/io5';
import { GoArrowRight } from 'react-icons/go';
import PriceDisplay from '@/components/Currency/PriceDisplay';
import { formatTransferServiceValue } from '@/util/formatTransferServiceValue';
import styles from './VehicleDetail.module.css';

const capitalizeLabel = (value) => {
    const text = String(value || '').trim();
    if (!text) return '';
    return text.charAt(0).toUpperCase() + text.slice(1);
};

const formatTripType = (tripType) => {
    const value = String(tripType || '').trim().toLowerCase();
    if (value === 'return') return 'Return';
    if (value === 'all-round' || value === 'all-around') return 'All-round';
    if (value === 'one-way' || value === 'oneway') return 'One-Way';
    return capitalizeLabel(String(tripType || '').replace(/[_-]/g, ' '));
};

const formatDuration = (minutesValue) => {
    const mins = Number(minutesValue);
    if (!Number.isFinite(mins) || mins < 0) return '';
    const hours = Math.floor(mins / 60);
    const minutes = mins % 60;
    if (hours && minutes) return `${hours} hr ${minutes} min`;
    if (hours) return `${hours} hr`;
    return `${minutes} min`;
};

const formatJourneyDateTime = (date, time) => {
    if (!date && !time) return '';
    const dateLabel = date && moment(date).isValid() ? moment(date).format('ddd DD MMM YYYY') : '';
    const timeLabel = time ? moment(time, ['HH:mm:ss', 'HH:mm', moment.ISO_8601]).format('hh:mm A') : '';
    return [dateLabel, timeLabel].filter(Boolean).join(' · ');
};

const getPolicies = (detail) => {
    if (Array.isArray(detail?.cancellation_policies)) return detail.cancellation_policies;
    if (Array.isArray(detail?.cancellation_policy?.cancellation_policies)) {
        return detail.cancellation_policy.cancellation_policies;
    }
    if (detail?.cancellation_policies && typeof detail.cancellation_policies === 'object') {
        return [detail.cancellation_policies];
    }
    return [];
};

const isTransferTimeService = (service) =>
    service?.id === 'TRFTIME' || /transfer\s*time/i.test(service?.name || '');

export default function VehicleDetail({
    showModal,
    handleCloseModal,
    selectedTransferDetail,
    handleBookNow,
    type,
    isPackageMode,
    isEditMode,
    isSelecting = false,
}) {
    const serviceInfo = Array.isArray(selectedTransferDetail?.service_information)
        ? selectedTransferDetail.service_information
        : [];
    const unitFare = Number(selectedTransferDetail?.fare || selectedTransferDetail?.price || 0);
    const tripType =
        selectedTransferDetail?.searchParams?.transferType ||
        selectedTransferDetail?.search_criteria?.transfer_type ||
        selectedTransferDetail?.trip_type ||
        'one-way';
    const category =
        selectedTransferDetail?.vehicle_details?.category ||
        selectedTransferDetail?.vehiclecategory?.name ||
        '';
    const transferCode = selectedTransferDetail?.transfer_type_code || '';
    const categoryLabel = [category, transferCode]
        .map((value) => capitalizeLabel(value))
        .filter(Boolean)
        .join(' · ');
    const cancelPolicy = String(
        selectedTransferDetail?.cancel_policy ||
        selectedTransferDetail?.cancellation_policy?.cancel_policy ||
        ''
    ).trim().toLowerCase();
    const isRefundable = cancelPolicy === 'refundable';
    const policies = getPolicies(selectedTransferDetail);
    const locations = Array.isArray(selectedTransferDetail?.locations)
        ? selectedTransferDetail.locations
        : [];
    const passengerCapacity = selectedTransferDetail?.vehicle_details?.passenger_capacity;
    const luggageCapacity = selectedTransferDetail?.vehicle_details?.luggage_capacity;
    const transmission = String(selectedTransferDetail?.vehicle_details?.transmission_type || '').trim();
    const description = String(selectedTransferDetail?.vehicle_details?.vehicle_description || '').trim();
    const transferTimeService = serviceInfo.find(isTransferTimeService);
    const transferTimeLabel = transferTimeService
        ? formatDuration(transferTimeService.value)
        : '';
    const waitingMinutes = Number(selectedTransferDetail?.supplier_transfer_time_info?.value);
    const hasWaitingTime = Number.isFinite(waitingMinutes) && waitingMinutes > 0;
    const searchInfo = selectedTransferDetail?.searchParams || {};
    const searchCriteria = selectedTransferDetail?.search_criteria || {};
    const showFooter = type !== 'checkout';

    const freeUntil = useMemo(() => {
        if (!isRefundable || !policies.length) return null;
        const sorted = [...policies]
            .filter((policy) => policy?.from || policy?.dateFrom)
            .sort((a, b) => moment(a.from || a.dateFrom).valueOf() - moment(b.from || b.dateFrom).valueOf());
        const value = sorted[0]?.from || sorted[0]?.dateFrom;
        return value && moment(value).isValid() ? moment(value) : null;
    }, [isRefundable, policies]);

    const includedItems = useMemo(() => {
        const items = serviceInfo.map((service, index) => {
            const formatted = isTransferTimeService(service)
                ? formatDuration(service?.value) || formatTransferServiceValue(service)
                : formatTransferServiceValue(service);
            const detail = [formatted !== '—' ? formatted : '', service?.description]
                .filter(Boolean)
                .join(' · ');
            return {
                key: service?.id || `service-${index}`,
                text: detail ? `${service?.name}: ${detail}` : service?.name,
            };
        }).filter((item) => item.text);

        if (hasWaitingTime) {
            items.push({
                key: 'waiting-time',
                text: `${waitingMinutes} minutes waiting time included`,
            });
        }

        return items;
    }, [serviceInfo, hasWaitingTime, waitingMinutes]);

    const renderPrice = () => {
        if (
            selectedTransferDetail?.convertedCurrency &&
            selectedTransferDetail?.convertedPrice != null &&
            selectedTransferDetail?.convertedPrice !== ''
        ) {
            return (
                <>
                    {selectedTransferDetail.convertedCurrency}{' '}
                    {selectedTransferDetail.convertedPrice}
                </>
            );
        }

        return (
            <PriceDisplay
                price={unitFare}
                currency={selectedTransferDetail?.currency}
            />
        );
    };

    const journeyCount = locations.length || (searchInfo.pickupLocation || searchCriteria.pickup_location ? 1 : 0);

    return (
        <Modal
            opened={showModal}
            size="xl"
            onClose={handleCloseModal}
            withCloseButton
            title={null}
            padding={0}
            radius={20}
            centered
            overlayProps={{
                backgroundOpacity: 0.55,
                blur: 4,
            }}
            styles={{
                header: {
                    position: 'absolute',
                    top: 0,
                    right: 0,
                    zIndex: 20,
                    background: 'transparent',
                    padding: '12px 14px',
                    minHeight: 0,
                },
                close: {
                    background: 'rgba(255,255,255,0.94)',
                    color: '#111827',
                    borderRadius: '999px',
                    width: 32,
                    height: 32,
                },
                body: {
                    padding: 0,
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    flex: 1,
                    minHeight: 0,
                    maxHeight: '90vh',
                },
                content: {
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    maxHeight: '90vh',
                    maxWidth: 920,
                },
            }}
            classNames={{
                body: styles.modalBody,
            }}
        >
            <div className={styles.shell}>
                <div className={styles.hero}>
                    {selectedTransferDetail?.vehicle_image ? (
                        <Image
                            src={selectedTransferDetail.vehicle_image}
                            height={480}
                            width={920}
                            className={styles.heroImage}
                            alt={selectedTransferDetail?.vehicle_details?.name || 'Transfer vehicle'}
                            style={{ objectFit: 'contain', objectPosition: 'center' }}
                        />
                    ) : (
                        <div className={styles.heroPlaceholder}>
                            <FaCar />
                        </div>
                    )}
                    <div className={styles.heroOverlay}>
                        <div className={styles.heroContent}>
                            <div className={styles.heroLeft}>
                                {categoryLabel ? (
                                    <span className={styles.categoryBadge}>{categoryLabel}</span>
                                ) : null}
                                <h2 className={styles.vehicleName}>
                                    {selectedTransferDetail?.vehicle_details?.name || 'Transfer'}
                                </h2>
                                <div className={styles.heroChips}>
                                    {passengerCapacity != null && passengerCapacity !== '' ? (
                                        <span className={styles.heroChip}>
                                            <GoPerson />
                                            Up to {passengerCapacity} passengers
                                        </span>
                                    ) : null}
                                    {luggageCapacity != null && luggageCapacity !== '' ? (
                                        <span className={styles.heroChip}>
                                            <PiSuitcaseRolling />
                                            {luggageCapacity} bags
                                        </span>
                                    ) : null}
                                    {transmission ? (
                                        <span className={styles.heroChip}>
                                            <GiGearStickPattern />
                                            {capitalizeLabel(transmission)}
                                        </span>
                                    ) : null}
                                    {tripType ? (
                                        <span className={styles.heroChip}>
                                            <MdOutlineRoute />
                                            {formatTripType(tripType)}
                                        </span>
                                    ) : null}
                                </div>
                            </div>
                            <div className={styles.heroPrice}>
                                <p className={styles.priceFrom}>From</p>
                                <p className={styles.priceValue}>{renderPrice()}</p>
                                <p className={styles.priceHint}>per vehicle</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className={styles.scrollArea}>
                    <div className={styles.content}>
                        {description ? (
                            <p className={styles.description}>{description}</p>
                        ) : null}

                        <div className={styles.section}>
                            <div className={styles.sectionHead}>
                                <h3 className={styles.sectionTitle}>
                                    <MdOutlineRoute className={styles.sectionIcon} />
                                    Your journey
                                </h3>
                                {journeyCount > 0 ? (
                                    <span className={styles.sectionMeta}>
                                        {journeyCount} journey{journeyCount !== 1 ? 's' : ''}
                                    </span>
                                ) : null}
                            </div>

                            {locations.length > 0 ? (
                                locations.map((location, idx) => {
                                    const pickupTitle = location.pickup_title || location.pickup || searchInfo.pickupLocation || searchCriteria.pickup_location || '';
                                    const dropoffTitle = location.dropoff_title || location.dropoff || searchInfo.dropoffLocation || searchCriteria.dropoff_location || '';
                                    const pickupAddress =
                                        location.pickup_address && location.pickup_address !== pickupTitle
                                            ? location.pickup_address
                                            : '';
                                    const dropoffAddress =
                                        location.dropoff_address && location.dropoff_address !== dropoffTitle
                                            ? location.dropoff_address
                                            : '';
                                    const journeyDate = formatJourneyDateTime(
                                        location.actual_pickup_date ||
                                            searchInfo.pickupDate ||
                                            searchCriteria.pickup_date,
                                        location.actual_pickup_time ||
                                            searchInfo.pickupTime ||
                                            searchCriteria.pickup_time
                                    );
                                    const returnDate =
                                        idx === 0 && String(tripType).toLowerCase() === 'return'
                                            ? formatJourneyDateTime(
                                                searchInfo.dropoffDate || searchCriteria.dropoff_date,
                                                searchInfo.dropoffTime || searchCriteria.dropoff_time
                                            )
                                            : '';

                                    return (
                                        <div className={styles.journeyWrap} key={location.id || idx}>
                                            <div className={styles.journeyIndex}>{idx + 1}</div>
                                            <div className={styles.journeyCard}>
                                            <div className={styles.journeyBody}>
                                                <div className={styles.journeyRoute}>
                                                    <div className={styles.journeyPoint}>
                                                        <span className={`${styles.journeyDot} ${styles.pickupDot}`} />
                                                        <div>
                                                            <p className={styles.journeyLabel}>Pick-up</p>
                                                            <p className={styles.journeyTitle}>{pickupTitle || '—'}</p>
                                                            {pickupAddress ? (
                                                                <p className={styles.journeyAddress}>{pickupAddress}</p>
                                                            ) : null}
                                                        </div>
                                                    </div>

                                                    {transferTimeLabel ? (
                                                        <div className={styles.journeyMid}>
                                                            <span className={styles.journeyMidIcon}>
                                                                <FaCar />
                                                            </span>
                                                            <span>{transferTimeLabel}</span>
                                                        </div>
                                                    ) : (
                                                        <div className={styles.journeyMidLine} aria-hidden="true" />
                                                    )}

                                                    <div className={`${styles.journeyPoint} ${styles.journeyPointEnd}`}>
                                                        <span className={`${styles.journeyDot} ${styles.dropoffDot}`} />
                                                        <div>
                                                            <p className={styles.journeyLabel}>Drop-off</p>
                                                            <p className={styles.journeyTitle}>{dropoffTitle || '—'}</p>
                                                            {dropoffAddress ? (
                                                                <p className={styles.journeyAddress}>{dropoffAddress}</p>
                                                            ) : null}
                                                        </div>
                                                    </div>
                                                </div>

                                                {journeyDate ? (
                                                    <p className={styles.journeyDate}>
                                                        <MdCalendarMonth />
                                                        {journeyDate}
                                                    </p>
                                                ) : null}
                                                {returnDate ? (
                                                    <p className={styles.journeyDate}>
                                                        <MdCalendarMonth />
                                                        Return · {returnDate}
                                                    </p>
                                                ) : null}
                                            </div>
                                            </div>
                                        </div>
                                    );
                                })
                            ) : journeyCount > 0 ? (
                                <div className={styles.journeyWrap}>
                                    <div className={styles.journeyIndex}>1</div>
                                    <div className={styles.journeyCard}>
                                    <div className={styles.journeyBody}>
                                        <div className={styles.journeyRoute}>
                                            <div className={styles.journeyPoint}>
                                                <span className={`${styles.journeyDot} ${styles.pickupDot}`} />
                                                <div>
                                                    <p className={styles.journeyLabel}>Pick-up</p>
                                                    <p className={styles.journeyTitle}>
                                                        {searchInfo.pickupLocation || searchCriteria.pickup_location || '—'}
                                                    </p>
                                                </div>
                                            </div>
                                            {transferTimeLabel ? (
                                                <div className={styles.journeyMid}>
                                                    <span className={styles.journeyMidIcon}>
                                                        <FaCar />
                                                    </span>
                                                    <span>{transferTimeLabel}</span>
                                                </div>
                                            ) : (
                                                <div className={styles.journeyMidLine} aria-hidden="true" />
                                            )}
                                            <div className={`${styles.journeyPoint} ${styles.journeyPointEnd}`}>
                                                <span className={`${styles.journeyDot} ${styles.dropoffDot}`} />
                                                <div>
                                                    <p className={styles.journeyLabel}>Drop-off</p>
                                                    <p className={styles.journeyTitle}>
                                                        {searchInfo.dropoffLocation || searchCriteria.dropoff_location || '—'}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    </div>
                                </div>
                            ) : (
                                <p className={styles.emptyRoute}>No specific route information available.</p>
                            )}
                        </div>

                        {includedItems.length > 0 ? (
                            <div className={styles.section}>
                                <h3 className={styles.sectionTitle}>
                                    <FaCheck className={styles.sectionIcon} />
                                    Included with this transfer
                                </h3>
                                <div className={styles.includedGrid}>
                                    {includedItems.map((item) => (
                                        <div className={styles.includedItem} key={item.key}>
                                            <FaCheck className={styles.includedCheck} />
                                            <span>{item.text}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : null}

                        {cancelPolicy ? (
                            <div
                                className={`${styles.policyBox} ${
                                    isRefundable ? styles.policyFree : styles.policyDanger
                                }`}
                            >
                                <div className={styles.policyHead}>
                                    <IoShieldCheckmarkOutline />
                                    <strong>
                                        {isRefundable ? 'Free cancellation' : 'Non-refundable'}
                                    </strong>
                                </div>
                                {isRefundable ? (
                                    <div className={styles.policyText}>
                                        {freeUntil ? (
                                            <p>
                                                Free cancellation until {freeUntil.format('DD MMM YYYY')}.
                                            </p>
                                        ) : (
                                            <p>This transfer is refundable according to the policy below.</p>
                                        )}
                                        {policies.map((policy, idx) => {
                                            const fromDate = policy?.from || policy?.dateFrom;
                                            return (
                                                <p key={idx}>
                                                    {fromDate ? (
                                                        <>
                                                            From {moment(fromDate).format('DD MMM YYYY')}
                                                            {policy?.amount != null ? ', ' : '.'}
                                                        </>
                                                    ) : null}
                                                    {policy?.amount != null ? (
                                                        <>
                                                            {fromDate ? '' : 'A '}
                                                            cancellation fee of{' '}
                                                            <PriceDisplay
                                                                price={Number(policy.amount || 0)}
                                                                currency={policy.currency || selectedTransferDetail?.currency}
                                                            />
                                                            {' '}is charged.
                                                        </>
                                                    ) : null}
                                                </p>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <p className={styles.policyText}>
                                        This transfer is non-refundable. No refund will be issued in case of cancellation.
                                    </p>
                                )}
                            </div>
                        ) : null}
                    </div>
                </div>

                {showFooter ? (
                    <div className={styles.footer}>
                        <div className={styles.totalBlock}>
                            <p className={styles.totalLabel}>Total · VAT and tax included</p>
                            <p className={styles.totalValue}>{renderPrice()}</p>
                        </div>
                        <div className={styles.footerActions}>
                            <button
                                type="button"
                                className={styles.closeBtn}
                                onClick={handleCloseModal}
                            >
                                Close
                            </button>
                            <button
                                type="button"
                                className={styles.bookBtn}
                                onClick={() => handleBookNow?.()}
                                disabled={isSelecting}
                            >
                                {isSelecting
                                    ? 'Please wait...'
                                    : isPackageMode || isEditMode
                                        ? 'Select Transfer'
                                        : 'Book now'}
                                {!isSelecting ? <GoArrowRight aria-hidden="true" /> : null}
                            </button>
                        </div>
                    </div>
                ) : null}
            </div>
        </Modal>
    )
}
