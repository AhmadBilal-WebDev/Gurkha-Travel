'use client'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useHotelStore } from '@/components/Store/HotelStore';
import moment from 'moment';
import CheckoutForm from '@/components/Hotels/HotelCheckout/CheckoutForm';
import PriceDisplay from '@/components/Currency/PriceDisplay';
import { Tooltip } from '@mantine/core';
import { MdInfoOutline } from 'react-icons/md';
import { LuBadgeCheck, LuBedDouble, LuCalendarDays, LuCircleCheck, LuHeadphones, LuShieldCheck, LuTag, LuUsers, LuUtensils } from 'react-icons/lu';
import { useCurrency } from '@/util/currency';
import { ConvertPrice } from '@/components/Currency/ConvertPrice';
import Image from 'next/image';
import styles from './checkout.module.css';
import HotelBookingSteps from '@/components/Home/Search/ModifySearch/HotelBookingSteps';
export const dynamic = 'force-dynamic';

export default function Page() {
  const { availabilityData } = useHotelStore();
  const [modalPolicy, setModalPolicy] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const { currency, rates } = useCurrency();
  const hasBooking = Boolean(availabilityData?.hotel_name);
  const totalNights = Math.max(
    moment(availabilityData?.check_out).diff(moment(availabilityData?.check_in), 'days') || 0,
    1
  );

  function getCancellationSummary(policyArr, Defaultcurrency) {
    if (!Array.isArray(policyArr) || policyArr.length === 0) {
      return { message: 'Non-refundable', type: 'non-refundable' };
    }

    // Sort policies by date (earliest first)
    const sortedPolicies = [...policyArr].sort((a, b) =>
      moment.utc(a.from).valueOf() - moment.utc(b.from).valueOf()
    );

    const now = moment.utc();

    // Check if all policy dates are in the future
    const allDatesInFuture = sortedPolicies.every(policy =>
      moment.utc(policy.from).isAfter(now)
    );

    // Get the nearest date (first policy)
    const nearestPolicy = sortedPolicies[0];
    const nearestDate = moment.utc(nearestPolicy.from);

    if (allDatesInFuture) {
      // All dates are in future, means free cancellation until nearest date
      return {
        message: `Free cancellation before ${nearestDate.format('DD MMMM YYYY')}`,
        type: 'free',
        policy: nearestPolicy
      };
    }

    // Find the first policy that hasn't passed yet
    const activePolicy = sortedPolicies.find(policy =>
      moment.utc(policy.from).isAfter(now)
    );

    if (!activePolicy) {
      // All policies have passed, show the last one
      const lastPolicy = sortedPolicies[sortedPolicies.length - 1];
      const ConvertedAmount = ConvertPrice(lastPolicy?.amount, Defaultcurrency, currency, rates);
      return {
        message: `Cancellation fee: ${ConvertedAmount.newcurrency} ${ConvertedAmount.newprice}`,
        type: 'fee',
        policy: lastPolicy
      };
    }

    // Currently active policy = last policy whose 'from' date has already passed
    const passedPolicies = sortedPolicies.filter(policy =>
      !moment.utc(policy.from).isAfter(now)
    );
    const currentPolicy = passedPolicies[passedPolicies.length - 1];

    const ConvertedAmount = ConvertPrice(currentPolicy?.amount, Defaultcurrency, currency, rates);
    return {
      message: `Cancellation fee: ${ConvertedAmount.newcurrency} ${ConvertedAmount.newprice}`,
      type: 'fee',
      policy: currentPolicy
    };
  }

  function handleViewPolicy(policyArr, currency) {
    setModalPolicy({ policies: policyArr, currency });
    setShowModal(true);
  }

  function guestSummary(rate) {
    const adults = Number(rate?.adults) || 0;
    const children = Number(rate?.children) || 0;
    const rooms = Number(rate?.rooms) || 0;
    const parts = [];
    if (adults > 0) parts.push(`${adults} adult${adults > 1 ? 's' : ''}`);
    if (children > 0) parts.push(`${children} child${children > 1 ? 'ren' : ''}`);
    if (rooms > 0) parts.push(`${rooms} room${rooms > 1 ? 's' : ''}`);
    return parts.join(' · ');
  }

  const selectedRates = (availabilityData?.rooms || []).flatMap((room) =>
    (room?.rates || []).map((rate) => ({ roomName: room?.name, rate }))
  );

  useEffect(() => {
    if (!showModal) return undefined;

    const { body, documentElement: html } = document;
    const scrollbarWidth = window.innerWidth - html.clientWidth;
    const prev = {
      bodyOverflow: body.style.overflow,
      bodyPaddingRight: body.style.paddingRight,
      htmlOverflow: html.style.overflow,
    };

    body.style.overflow = 'hidden';
    html.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }

    return () => {
      body.style.overflow = prev.bodyOverflow;
      body.style.paddingRight = prev.bodyPaddingRight;
      html.style.overflow = prev.htmlOverflow;
    };
  }, [showModal]);

  function CancellationModal() {
    if (!showModal || !modalPolicy) return null;

    const sortedPolicies = [...modalPolicy.policies].sort((a, b) =>
      moment.utc(a.from).valueOf() - moment.utc(b.from).valueOf()
    );

    return (
      <div
        className={styles.modalOverlay}
        onClick={() => setShowModal(false)}
      >
        <div className={styles.modalCard} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="hotel-cancel-policy-title">
          <div className={styles.modalHeader}>
            <div>
              <p className={styles.modalEyebrow}>Your stay</p>
              <h2 id="hotel-cancel-policy-title" className={styles.modalTitle}>Cancellation policy</h2>
            </div>
            <button
              type="button"
              className={styles.modalClose}
              onClick={() => setShowModal(false)}
              aria-label="Close cancellation policy"
            >
              ×
            </button>
          </div>
          <div className={styles.modalBody}>
            <div className={`${styles.policyBlock} ${styles.policyBlockFree}`}>
              <div className={styles.policyBlockTop}>
                <div>
                  <div className={styles.policyWhen}>Before</div>
                  <div className={styles.policyDate}>{moment.utc(sortedPolicies[0].from).format('MMM DD')}</div>
                </div>
                <div className={styles.policyAmount}>Full refund</div>
              </div>
              <p className={styles.policyCopy}>
                Cancel your reservation before {moment.utc(sortedPolicies[0].from).format('MMM DD [at] hh:mm A')}, and you&apos;ll get a full refund. Times are based on the property&apos;s local time.
              </p>
            </div>

            {sortedPolicies.map((policy, idx) => {
              const dateObj = moment.utc(policy.from);
              return (
                <div key={idx} className={`${styles.policyBlock} ${styles.policyBlockFee}`}>
                  <div className={styles.policyBlockTop}>
                    <div>
                      <div className={styles.policyWhen}>From</div>
                      <div className={styles.policyDate}>{dateObj.format('MMM DD')}</div>
                    </div>
                    <div className={styles.policyAmount}>
                      <PriceDisplay price={policy.amount} currency={modalPolicy.currency} />
                    </div>
                  </div>
                  <p className={styles.policyCopy}>
                    From {dateObj.format('MMM DD [at] hh:mm A')}, a cancellation fee of <PriceDisplay price={policy.amount} currency={modalPolicy.currency} /> will be charged.
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <CancellationModal />
      <HotelBookingSteps current={3} band />
      <div className={styles.inner}>


        {!hasBooking ? (
          <div className={`${styles.card} ${styles.emptyCard}`}>
            <h2 className={styles.emptyTitle}>No hotel selected</h2>
            <p className={styles.emptyText}>Choose a room from hotel details to continue checkout.</p>
            <Link href="/hotels" className={styles.emptyBtn}>Browse hotels</Link>
          </div>
        ) : (
          <div className={styles.layout}>
            <div className={styles.formCol}>
              <header className={styles.header}>
                <div className={styles.headerCopy}>
                  <h1 className={styles.headerTitle}>Guest details</h1>
                  <p className={styles.headerSubtitle}>Only the lead guest&apos;s name is needed. They must be 18 or over and show ID at check-in.</p>
                  <div className={styles.passportNote} role="note">
                    <MdInfoOutline className={styles.passportNoteIcon} aria-hidden="true" />
                    <p className={styles.passportNoteText}>
                      Enter names <strong>exactly as they appear on the passport</strong>. Name changes may not be possible later.
                    </p>
                  </div>
                </div>
              </header>
              <CheckoutForm data={availabilityData} currency={currency} rates={rates} />
            </div>

            <aside className={styles.summaryCol}>
              <div className={styles.stayCard}>
                {availabilityData?.main_images?.[0]?.url ? (
                  <div className={styles.stayMedia}>
                    <Image
                      src={availabilityData.main_images[0].url}
                      alt={availabilityData?.hotel_name || 'Hotel'}
                      fill
                      sizes="(max-width: 992px) 100vw, 380px"
                      className={styles.stayImage}
                    />
                  </div>
                ) : null}

                <div className={styles.stayBody}>
                  <p className={styles.stayEyebrow}>Your stay</p>
                  <h2 className={styles.stayHotelName}>{availabilityData?.hotel_name}</h2>

                  <ul className={styles.stayMeta}>
                    {availabilityData?.check_in && availabilityData?.check_out ? (
                      <li className={styles.stayMetaItem}>
                        <LuCalendarDays className={styles.stayMetaIcon} aria-hidden="true" />
                        <span>
                          {moment(availabilityData.check_in).format('ddd DD MMM')}
                          {' → '}
                          {moment(availabilityData.check_out).format('ddd DD MMM')}
                          {' · '}
                          {totalNights} night{totalNights > 1 ? 's' : ''}
                        </span>
                      </li>
                    ) : null}

                    {selectedRates.map(({ roomName, rate }, index) => {
                      const cancellation = getCancellationSummary(rate?.cancellation_policies, availabilityData?.currency);
                      const guests = guestSummary(rate);
                      return (
                        <React.Fragment key={`${roomName || 'room'}-${index}`}>
                          {roomName ? (
                            <li className={styles.stayMetaItem}>
                              <LuBedDouble className={styles.stayMetaIcon} aria-hidden="true" />
                              <span>{roomName}</span>
                            </li>
                          ) : null}
                          {rate?.board_name ? (
                            <li className={styles.stayMetaItem}>
                              <LuUtensils className={styles.stayMetaIcon} aria-hidden="true" />
                              <span>{rate.board_name}</span>
                            </li>
                          ) : null}
                          {guests ? (
                            <li className={styles.stayMetaItem}>
                              <LuUsers className={styles.stayMetaIcon} aria-hidden="true" />
                              <span>{guests}</span>
                            </li>
                          ) : null}
                          {rate?.on_request ? (
                            <li className={styles.stayMetaItem}>
                              <MdInfoOutline className={styles.stayMetaIcon} aria-hidden="true" />
                              <span className={styles.onRequest}>
                                On Request
                                <Tooltip label="This room is not instantly confirmed and requires availability confirmation from the hotel.">
                                  <MdInfoOutline size={16} className="cursor-pointer" />
                                </Tooltip>
                              </span>
                            </li>
                          ) : null}
                          <li className={styles.stayMetaItem}>
                            <MdInfoOutline className={styles.stayMetaIcon} aria-hidden="true" />
                            <span className={styles.stayPolicyText}>{cancellation.message}</span>
                            {rate?.cancellation_policies && rate.cancellation_policies.length > 0 ? (
                              <button
                                type="button"
                                className={styles.policyInfo}
                                onClick={() => handleViewPolicy(rate.cancellation_policies, availabilityData?.currency)}
                                aria-label="View cancellation policy"
                              >
                                <MdInfoOutline size={16} />
                              </button>
                            ) : null}
                          </li>
                        </React.Fragment>
                      );
                    })}
                  </ul>

                  <div className={styles.priceBreak}>
                    {selectedRates.map(({ roomName, rate }, index) => (
                      <div key={`price-${roomName || 'room'}-${index}`} className={styles.priceRow}>
                        <span>
                          {selectedRates.length > 1 && roomName ? roomName : 'Room'}
                          {' · '}
                          {totalNights} night{totalNights > 1 ? 's' : ''}
                          {Number(rate?.rooms) > 1 ? ` · ${rate.rooms} rooms` : ''}
                        </span>
                        <strong>
                          <PriceDisplay price={rate?.price} currency={availabilityData?.currency} />
                        </strong>
                      </div>
                    ))}
                    <div className={styles.priceRow}>
                      <span>Taxes and fees</span>
                      <strong>Included</strong>
                    </div>
                  </div>

                  <div className={styles.payRow}>
                    <div>
                      <p className={styles.payLabel}>Total to pay</p>
                      <p className={styles.payNote}>Taxes and fees included</p>
                    </div>
                    <p className={styles.payAmount}>
                      <PriceDisplay price={availabilityData?.total_net} currency={availabilityData?.currency} />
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
                      WhatsApp <a href="https://wa.me/447309803307" target="_blank" rel="noopener noreferrer">07309 803307</a>
                    </p>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}
