'use client'
import Image from 'next/image'
import React, { useState } from 'react'
import { useTransferStore } from '@/components/Store/TransferStore';
import PriceDisplay from '@/components/Currency/PriceDisplay';
import CheckoutTransfer from '@/components/Transfer/Checkout/CheckoutTransfer.js';
import moment from 'moment';
import VehicleDetail from '@/components/Transfer/Listing/VehicleDetail';
import { formatTransferServiceValue } from '@/util/formatTransferServiceValue';
import styles from './checkout.module.css';
import TransferBookingSteps from '@/components/Transfer/TransferBookingSteps';
import { IoInformationCircleOutline } from 'react-icons/io5';
import { GoPerson } from 'react-icons/go';
import { PiSuitcaseRolling } from 'react-icons/pi';
import { LuBadgeCheck, LuCircleCheck, LuClock3, LuHeadphones, LuMapPin, LuShieldCheck, LuTag } from 'react-icons/lu';
import { MdCalendarMonth, MdOutlinePlace } from 'react-icons/md';

export const dynamic = 'force-dynamic';

const formatTripType = (tripType) => {
    const value = String(tripType || '').trim().toLowerCase();
    if (value === 'return') return 'Return';
    if (value === 'all-round' || value === 'all-around') return 'All-round';
    if (value === 'one-way' || value === 'oneway') return 'One-way';
    return String(tripType || '').replace(/[_-]/g, ' ');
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

const isTransferTimeService = (service) =>
    service?.id === 'TRFTIME' || /transfer\s*time/i.test(service?.name || '');

const isCapacityService = (service) => {
    const label = `${service?.id || ''} ${service?.name || ''}`.toLowerCase();
    return /passenger|pax|luggage|suitcase|bags?|capacity/.test(label);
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

export default function Page() {
    const { selectedtransfer } = useTransferStore();
    const [showModal, setShowModal] = useState(false);
    const [selectedExtras, setSelectedExtras] = useState([]);

    if (!selectedtransfer || !selectedtransfer.searchParams) {
        return (
            <div className={styles.page}>
                <TransferBookingSteps current={2} band />
                <div className={`container ${styles.container}`}>
                    <div className={styles.emptyState}>
                        <h2 className={styles.pageTitle}>No transfer selected</h2>
                        <p className={styles.pageSubtitle}>Please select a transfer from the search page.</p>
                    </div>
                </div>
            </div>
        );
    }

    const serviceInfo = Array.isArray(selectedtransfer?.service_information)
        ? selectedtransfer.service_information
        : [];

    const baseTotal = Number(selectedtransfer?.fare || 0);
    const extrasTotal = selectedExtras.reduce(
        (sum, extra) => sum + Number(extra?.amount || 0) * Number(extra?.units || 1),
        0
    );
    const grandTotal = baseTotal + extrasTotal;
    const tripType = selectedtransfer?.searchParams?.transferType || '';
    const tripLabel = formatTripType(tripType);
    const searchInfo = selectedtransfer?.searchParams || {};
    const passengerCapacity = selectedtransfer?.vehicle_details?.passenger_capacity;
    const luggageCapacity = selectedtransfer?.vehicle_details?.luggage_capacity;
    const transferTimeService = serviceInfo.find(isTransferTimeService);
    const transferTimeLabel = transferTimeService
        ? formatDuration(transferTimeService.value) || formatTransferServiceValue(transferTimeService)
        : '';
    const otherServices = serviceInfo.filter(
        (service) => !isTransferTimeService(service) && !isCapacityService(service)
    );
    const cancelPolicy = String(
        selectedtransfer?.cancel_policy ||
        selectedtransfer?.cancellation_policy?.cancel_policy ||
        ''
    ).trim().toLowerCase();
    const policies = getPolicies(selectedtransfer);
    const firstPolicy = [...policies]
        .filter((policy) => policy?.from || policy?.dateFrom)
        .sort((a, b) => moment(a.from || a.dateFrom).valueOf() - moment(b.from || b.dateFrom).valueOf())[0];
    const pickupDateTime = [
        searchInfo.pickupDate && moment(searchInfo.pickupDate).isValid()
            ? moment(searchInfo.pickupDate).format('ddd DD MMM YYYY')
            : '',
        searchInfo.pickupTime
            ? moment(searchInfo.pickupTime, ['HH:mm:ss', 'HH:mm']).format('hh:mm A')
            : '',
    ].filter(Boolean).join(' · ');
    const returnDateTime = tripType === 'return'
        ? [
            searchInfo.dropoffDate && moment(searchInfo.dropoffDate).isValid()
                ? moment(searchInfo.dropoffDate).format('ddd DD MMM YYYY')
                : '',
            searchInfo.dropoffTime
                ? moment(searchInfo.dropoffTime, ['HH:mm:ss', 'HH:mm']).format('hh:mm A')
                : '',
        ].filter(Boolean).join(' · ')
        : '';

    return (
        <div className={styles.page}>
            <TransferBookingSteps current={2} band />
            <div className={`container ${styles.container}`}>
                <div className={styles.layout}>
                    <div className={styles.mainCol}>
                        <div className={styles.passengerHead}>
                            <h1 className={styles.pageTitle}>Passenger details</h1>
                            <p className={styles.pageSubtitle}>
                                Your driver will use these to find you and keep you updated.
                            </p>
                            <div className={styles.passportNotice} role="note">
                                <IoInformationCircleOutline className={styles.passportNoticeIcon} aria-hidden="true" />
                                <p className={styles.passportNoticeText}>
                                    Enter names <strong>exactly as they appear on the passport</strong>. Name changes may not be possible later.
                                </p>
                            </div>
                        </div>
                        <CheckoutTransfer
                            transferDetail={selectedtransfer}
                            selectedExtras={selectedExtras}
                            onSelectedExtrasChange={setSelectedExtras}
                        />
                    </div>

                    <aside className={styles.sideCol}>
                        <div className={styles.summaryCard}>
                            {selectedtransfer?.vehicle_image ? (
                                <div className={styles.summaryMedia}>
                                    <Image
                                        src={selectedtransfer.vehicle_image}
                                        height={300}
                                        width={300}
                                        className={styles.vehicleImage}
                                        alt={selectedtransfer?.vehicle_details?.name || 'Transfer vehicle'}
                                    />
                                </div>
                            ) : null}

                            <div className={styles.summaryBody}>
                                <p className={styles.summaryEyebrow}>Your transfer</p>
                                <h2 className={styles.summaryTitle}>
                                    {selectedtransfer?.vehicle_details?.name || 'Transfer'}
                                </h2>
                                {selectedtransfer?.vehicle_details?.vehicle_description ? (
                                    <p className={styles.vehicleDesc}>
                                        {selectedtransfer.vehicle_details.vehicle_description}
                                    </p>
                                ) : null}

                                <ul className={styles.summaryMeta}>
                                    {searchInfo.pickupLocation ? (
                                        <li className={styles.summaryMetaItem}>
                                            <LuMapPin className={styles.summaryMetaIcon} aria-hidden="true" />
                                            <span>{searchInfo.pickupLocation}</span>
                                        </li>
                                    ) : null}
                                    {tripType !== 'all-round' && searchInfo.dropoffLocation ? (
                                        <li className={styles.summaryMetaItem}>
                                            <MdOutlinePlace className={styles.summaryMetaIcon} aria-hidden="true" />
                                            <span>{searchInfo.dropoffLocation}</span>
                                        </li>
                                    ) : null}
                                    {pickupDateTime ? (
                                        <li className={styles.summaryMetaItem}>
                                            <MdCalendarMonth className={styles.summaryMetaIcon} aria-hidden="true" />
                                            <span>{pickupDateTime}</span>
                                        </li>
                                    ) : null}
                                    {returnDateTime ? (
                                        <li className={styles.summaryMetaItem}>
                                            <MdCalendarMonth className={styles.summaryMetaIcon} aria-hidden="true" />
                                            <span>Return · {returnDateTime}</span>
                                        </li>
                                    ) : null}
                                    {transferTimeLabel ? (
                                        <li className={styles.summaryMetaItem}>
                                            <LuClock3 className={styles.summaryMetaIcon} aria-hidden="true" />
                                            <span>Transfer time · about {transferTimeLabel}</span>
                                        </li>
                                    ) : null}
                                    {passengerCapacity != null && passengerCapacity !== '' ? (
                                        <li className={styles.summaryMetaItem}>
                                            <GoPerson className={styles.summaryMetaIcon} aria-hidden="true" />
                                            <span>Min 1 · max {passengerCapacity} passengers</span>
                                        </li>
                                    ) : searchInfo.passengers ? (
                                        <li className={styles.summaryMetaItem}>
                                            <GoPerson className={styles.summaryMetaIcon} aria-hidden="true" />
                                            <span>
                                                {searchInfo.passengers} passenger{Number(searchInfo.passengers) !== 1 ? 's' : ''}
                                            </span>
                                        </li>
                                    ) : null}
                                    {luggageCapacity != null && luggageCapacity !== '' ? (
                                        <li className={styles.summaryMetaItem}>
                                            <PiSuitcaseRolling className={styles.summaryMetaIcon} aria-hidden="true" />
                                            <span>{luggageCapacity} suitcase{Number(luggageCapacity) !== 1 ? 's' : ''} allowed</span>
                                        </li>
                                    ) : null}
                                    {otherServices.map((service, index) => (
                                        <li key={service?.id || index} className={styles.summaryMetaItem}>
                                            <LuCircleCheck className={styles.summaryMetaIcon} aria-hidden="true" />
                                            <span>
                                                {service?.name}
                                                {formatTransferServiceValue(service) !== '—'
                                                    ? ` · ${formatTransferServiceValue(service)}`
                                                    : ''}
                                            </span>
                                        </li>
                                    ))}
                                    {selectedtransfer?.cancel_policy ? (
                                        <li className={styles.summaryMetaItem}>
                                            <LuShieldCheck className={styles.summaryMetaIcon} aria-hidden="true" />
                                            <span>
                                                {cancelPolicy === 'refundable' ? (
                                                    firstPolicy ? (
                                                        <>
                                                            Free cancellation until {moment(firstPolicy.from || firstPolicy.dateFrom).format('DD MMM YYYY')}.
                                                            {' '}From {moment(firstPolicy.from || firstPolicy.dateFrom).format('DD MMM YYYY')}, a fee of{' '}
                                                            <PriceDisplay
                                                                price={Number(firstPolicy.amount)}
                                                                currency={selectedtransfer?.currency}
                                                            />
                                                            {' '}applies.
                                                            {policies.length > 1 ? ` ${policies.length - 1} more cancellation rule${policies.length - 1 > 1 ? 's' : ''} apply.` : ''}
                                                        </>
                                                    ) : (
                                                        'Refundable cancellation policy applies.'
                                                    )
                                                ) : (
                                                    <>This transfer is non-refundable. No refund will be issued in case of cancellation.</>
                                                )}
                                            </span>
                                        </li>
                                    ) : null}
                                </ul>

                                <button
                                    type="button"
                                    className={styles.detailsLink}
                                    onClick={() => setShowModal(true)}
                                >
                                    View Details
                                </button>
                                <VehicleDetail
                                    selectedTransferDetail={selectedtransfer}
                                    showModal={showModal}
                                    handleCloseModal={() => setShowModal(false)}
                                    type="checkout"
                                />

                                <div className={styles.priceBreak}>
                                    <div className={styles.priceRow}>
                                        <span>{tripLabel ? `${tripLabel} transfer` : 'Transfer'}</span>
                                        <strong>
                                            <PriceDisplay price={baseTotal} currency={selectedtransfer?.currency} />
                                        </strong>
                                    </div>
                                    {selectedExtras.map((extra) => (
                                        <div key={extra.code || extra.name} className={styles.priceRow}>
                                            <span>
                                                {extra.name || extra.type}
                                                {Number(extra.units) > 1 ? ` × ${extra.units}` : ''}
                                            </span>
                                            <strong>
                                                <PriceDisplay
                                                    price={Number(extra.amount || 0) * Number(extra.units || 1)}
                                                    currency={selectedtransfer?.currency}
                                                />
                                            </strong>
                                        </div>
                                    ))}
                                </div>

                                <div className={styles.payRow}>
                                    <div>
                                        <p className={styles.payLabel}>Total to pay</p>
                                        <p className={styles.payNote}>Taxes and fees included</p>
                                    </div>
                                    <p className={styles.payAmount}>
                                        <PriceDisplay price={grandTotal} currency={selectedtransfer?.currency} />
                                    </p>
                                </div>

                                <p className={styles.supportNote}>
                                    <LuShieldCheck aria-hidden="true" />
                                    Free 24/7 support on this booking
                                </p>
                            </div>
                        </div>

                        <div className={styles.trustCard}>
                            <div className={styles.trustHeader}>
                                <LuBadgeCheck className={styles.trustHeaderIcon} aria-hidden="true" />
                                <h2 className={styles.trustTitle}>Why book with us</h2>
                            </div>
                            <ul className={styles.trustList}>
                                {[
                                    {
                                        icon: <LuTag />,
                                        title: 'Best price guarantee',
                                        desc: 'Found it cheaper? We match it.',
                                    },
                                    {
                                        icon: <LuCircleCheck />,
                                        title: 'Verified partners',
                                        desc: 'Licensed and insured suppliers only.',
                                    },
                                    {
                                        icon: <LuHeadphones />,
                                        title: '24/7 support',
                                        desc: 'Real people before, during and after.',
                                    },
                                    {
                                        icon: <LuShieldCheck />,
                                        title: 'No hidden fees',
                                        desc: 'The price you see is the price you pay.',
                                    },
                                ].map((item) => (
                                    <li key={item.title} className={styles.trustItem}>
                                        <span className={styles.trustIcon} aria-hidden="true">{item.icon}</span>
                                        <div>
                                            <p className={styles.trustItemTitle}>{item.title}</p>
                                            <p className={styles.trustItemText}>{item.desc}</p>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                            <div className={styles.trustHelp}>
                                <LuHeadphones className={styles.trustHelpIcon} aria-hidden="true" />
                                <div>
                                    <p className={styles.trustHelpTitle}>Need help?</p>
                                    <p className={styles.trustHelpText}>
                                        Call <a href="tel:01217772522">0121 777 2522</a>
                                        {' or '}
                                        WhatsApp{' '}
                                        <a href="https://wa.me/447309803307" target="_blank" rel="noopener noreferrer">
                                            07309 803307
                                        </a>
                                    </p>
                                </div>
                            </div>
                        </div>
                    </aside>
                </div>
            </div>
        </div>
    )
}
