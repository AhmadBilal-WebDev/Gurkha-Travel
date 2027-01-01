'use client'
import React, { useState, useMemo, useEffect } from 'react'
import { BiCalendar } from "react-icons/bi";
import { MdVerifiedUser } from "react-icons/md";
import { IoCheckmarkCircle, IoCloseCircle, IoTimeOutline } from "react-icons/io5";
import { Modal } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import moment from 'moment';
import AdditionalServices from './AdditionalServices';
import PriceDisplay from '@/components/Currency/PriceDisplay';
import { useActivityStore } from '@/components/Store/ActivityStore';
import { useRouter } from 'next/navigation';
import ModalityOptions from './ModalityOptions';
import { hasActivityFreeCancellation } from '@/util/activityCancellation';
import styles from './Selection.module.css';

export default function Selection({
  PackageDetail,
  selectedDate,
  setSelectedDate,
  onSummaryChange,
  continueRef,
}) {
  const { setSelectedActivity } = useActivityStore();
  const router = useRouter();
  const [opened, { open, close }] = useDisclosure(false);
  const [servicesTotal, setServicesTotal] = useState(0);
  const [selectedServices, setSelectedServices] = useState([]);
  const [adultCount, setAdultCount] = useState(0);
  const [childCount, setChildCount] = useState(0);
  const [isNavigating, setIsNavigating] = useState(false);

  const modalities = PackageDetail?.modalities || [];
  const hasModalities = Array.isArray(modalities) && modalities.length > 0;

  // Calculate total people
  const totalPeople = adultCount + childCount;

  // Handle adult count change
  const handleAdultChange = (changeType) => {
    if (changeType === 'plus') {
      if (totalPeople < (PackageDetail?.max_people || 10)) {
        setAdultCount(adultCount + 1);
      }
    } else if (changeType === 'minus' && adultCount > 0) {
      setAdultCount(adultCount - 1);
    }
  };

  // Handle child count change
  const handleChildChange = (changeType) => {
    if (changeType === 'plus') {
      if (totalPeople < (PackageDetail?.max_people || 10)) {
        setChildCount(childCount + 1);
      }
    } else if (changeType === 'minus' && childCount > 0) {
      setChildCount(childCount - 1);
    }
  };

  // Calculate prices
  const adultPrice = adultCount * Number(PackageDetail?.sale_price || 0);
  const childPrice = childCount * Number(PackageDetail?.child_sale_price || 0);
  const participantsTotal = adultPrice + childPrice;

  // Calculate additional services total for per_person items
  const perPersonServicesTotal = useMemo(() => {
    return selectedServices
      .filter(service => service.type === 'per_person')
      .reduce((acc, service) => acc + (service.quantity * Number(service.price)), 0);
  }, [selectedServices, totalPeople]);

  const perBookingServicesTotal = useMemo(() => {
    return selectedServices
      .filter(service => service.type === 'per_booking')
      .reduce((acc, service) => acc + Number(service.total), 0);
  }, [selectedServices]);

  const grandTotal = participantsTotal + perPersonServicesTotal + perBookingServicesTotal;
  const summaryCurrency = PackageDetail?.original_currency_code || PackageDetail?.currency_code;

  const serviceSummaryLines = useMemo(() => {
    return selectedServices.map((service, index) => {
      const serviceTotal = service.type === 'per_person'
        ? service.quantity * Number(service.price)
        : Number(service.total);
      return {
        id: `service-${index}-${service.name}`,
        name: service.name,
        detail: service.type === 'per_person' && Number(service.quantity) > 0
          ? `(${service.quantity} ${Number(service.quantity) === 1 ? 'person' : 'people'})`
          : '',
        total: serviceTotal,
      };
    });
  }, [selectedServices]);

  // Check if minimum people requirement is met
  const minPeople = PackageDetail?.min_people || 1;
  const maxPeople = PackageDetail?.max_people || 5;
  const isValidPeopleCount = totalPeople >= minPeople && totalPeople <= maxPeople;

  // Format cancellation policy for display
  const renderCancellationPolicy = () => {
    const cancellationPolicy = PackageDetail?.cancellation_policy;
    
    if (!cancellationPolicy) {
      return (
        <div className="text-center text-muted py-3">
          No cancellation policy available.
        </div>
      );
    }

    const { cancel_policy, cancellation_policies } = cancellationPolicy;

    // Non-refundable
    if (cancel_policy === 'non-refundable') {
      return (
        <div className="alert alert-danger d-flex align-items-start gap-2">
          <IoCloseCircle size={24} className="mt-1" />
          <div>
            <h6 className="mb-1">Non-Refundable</h6>
            <p className="mb-0 small">
              This booking cannot be cancelled or refunded under any circumstances.
            </p>
          </div>
        </div>
      );
    }

    // Refundable with policies
    if (cancel_policy === 'refundable' && cancellation_policies && cancellation_policies.length > 0) {
      // Sort policies by time_duration (highest to lowest)
      const sortedPolicies = [...cancellation_policies].sort((a, b) => b.time_duration - a.time_duration);

      return (
        <div>
          <div className="alert alert-success d-flex align-items-start gap-2 mb-3">
            <IoCheckmarkCircle size={24} className="mt-1" />
            <div>
              <h6 className="mb-1">Refundable Booking</h6>
              <p className="mb-0 small">
                You can cancel this booking according to the policy below.
              </p>
            </div>
          </div>

          <h6 className="mb-3">Cancellation Timeline:</h6>
          
          <div className="timeline-container">
            {sortedPolicies.map((policy, index) => {
              const timeText = policy.time_duration >= 24 
                ? `${policy.time_duration / 24} day${policy.time_duration / 24 > 1 ? 's' : ''}` 
                : `${policy.time_duration} hour${policy.time_duration > 1 ? 's' : ''}`;
              
              let refundText = '';
              let refundAmount = '';
              let refundDescription = '';

              if (policy.type === 'percentage') {
                const refundPercentage = 100 - policy.value;
                refundText = `${policy.value}% Charge`;
                refundDescription = `${policy.value}% cancellation charge applies. You will receive ${refundPercentage}% of the total booking amount back.`;
              } else if (policy.type === 'fixed') {
                refundText = `Cancellation Fee`;
                refundAmount = policy.value;
                refundDescription = `A fixed cancellation fee will be charged.`;
              }

              return (
                <div 
                  key={index} 
                  className="border rounded p-3 mb-3"
                  style={{ 
                    backgroundColor: index === 0 ? '#f0fdf4' : '#f9fafb',
                    borderLeft: '4px solid',
                    borderLeftColor: index === 0 ? '#22c55e' : '#9ca3af'
                  }}
                >
                  <div className="d-flex align-items-start gap-2">
                    <IoTimeOutline 
                      size={20} 
                      className="mt-1" 
                      style={{ color: index === 0 ? '#22c55e' : '#6b7280' }}
                    />
                    <div className="flex-grow-1">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <h6 className="mb-0" style={{ color: index === 0 ? '#16a34a' : '#374151' }}>
                          {timeText} before activity
                        </h6>
                        <span 
                          className="badge"
                          style={{
                            backgroundColor: policy.type === 'percentage' ? '#dcfce7' : '#fee2e2',
                            color: policy.type === 'percentage' ? '#16a34a' : '#dc2626'
                          }}
                        >
                          {refundText}
                        </span>
                      </div>
                      
                      <p className="mb-2 small text-muted">
                        {refundDescription}
                      </p>

                      {policy.type === 'fixed' && (
                        <div className="mt-2">
                          <strong className="text-danger">
                            Cancellation Fee: <PriceDisplay price={refundAmount} currency={PackageDetail?.currency_code} />
                          </strong>
                        </div>
                      )}

                      {policy.type === 'percentage' && policy.value === 0 && (
                        <div className="mt-2 small text-success">
                          <strong>✓ Full refund - No cancellation charges</strong>
                        </div>
                      )}
                      {policy.type === 'percentage' && policy.value === 100 && (
                        <div className="mt-2 small text-danger">
                          <strong>⚠ No refund - 100% cancellation charge</strong>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="alert alert-warning mt-3 mb-0">
            <small>
              <strong>Important:</strong> Cancellation must be made before the stated time. 
              After this period, the booking is non-refundable.
            </small>
          </div>
        </div>
      );
    }

    // Default free cancellation
    return (
      <div className="alert alert-success d-flex align-items-start gap-2">
        <IoCheckmarkCircle size={24} className="mt-1" />
        <div>
          <h6 className="mb-1">Free Cancellation</h6>
          <p className="mb-0 small">
            This booking can be cancelled free of charge.
          </p>
        </div>
      </div>
    );
  };

  const buildBaseActivityData = () => ({
    'id': PackageDetail?.id,
    'title': PackageDetail?.title,
    'address': PackageDetail?.address,
    'included_items': PackageDetail?.included_items,
    'excluded_items': PackageDetail?.excluded_items,
    'banner_image': PackageDetail?.banner_image,
    'featured_image': PackageDetail?.featured_image,
    'duration': PackageDetail?.activity_duration,
    'provider': PackageDetail?.provider,
    'payment_methods': PackageDetail.payment_methods,
    'payment_mode': PackageDetail.payment_mode,
    'slug': PackageDetail?.slug,
    'travel_date': selectedDate ? moment(selectedDate).format('YYYY-MM-DD') : null,
    'meeting_and_pickup': PackageDetail.meeting_and_pickup,
    'rating_stars': PackageDetail?.rating_stars,
    'selected_services': selectedServices,
    'currency': PackageDetail?.original_currency_code || PackageDetail?.currency_code,
    'ppserson_services_total': perPersonServicesTotal,
    'pb_services_total': perBookingServicesTotal,
    'services_total': perPersonServicesTotal + perBookingServicesTotal,
    'city': PackageDetail?.city,
    'country': PackageDetail?.country,
    'cancellation_policy_text': PackageDetail?.cancellation_policy_text,
    'cancellation_policy': PackageDetail?.cancellation_policy,
    'questions': PackageDetail?.questions || [],
  });

  const HandleBookNow = () => {
    if (isNavigating) return;
    setIsNavigating(true);
    const activityData = {
      ...buildBaseActivityData(),
      'adults': adultCount,
      'children': childCount,
      'participants_total': participantsTotal,
      'grand_total': grandTotal,
      'price_per_adult': PackageDetail?.sale_price,
      'price_per_child': PackageDetail?.child_sale_price,
      'questions': PackageDetail?.questions || [],
    };
    setSelectedActivity(activityData);
    router.push(`/activities/${PackageDetail.slug}/checkout`);
  };

  useEffect(() => {
    if (hasModalities) return;

    const lines = [];
    if (adultCount > 0) {
      lines.push({
        id: 'adult',
        qty: adultCount,
        name: 'adult',
        unitPrice: Number(PackageDetail?.sale_price || 0),
        total: adultPrice,
      });
    }
    if (childCount > 0) {
      lines.push({
        id: 'child',
        qty: childCount,
        name: 'child',
        unitPrice: Number(PackageDetail?.child_sale_price || 0),
        total: childPrice,
      });
    }

    onSummaryChange?.({
      optionTitle: PackageDetail?.title || '',
      dateText: selectedDate ? moment(selectedDate).format('ddd DD MMM') : '',
      timeText: '',
      travellerCount: totalPeople,
      languageText: '',
      lines,
      serviceLines: serviceSummaryLines,
      total: grandTotal,
      currency: summaryCurrency,
      canContinue: Boolean(selectedDate && isValidPeopleCount && totalPeople > 0),
      isNavigating,
      emptyMessage: selectedDate
        ? 'Select tickets to see your booking summary.'
        : 'Select a date and tickets to see your booking summary.',
      freeCancellation: hasActivityFreeCancellation(PackageDetail),
    });

    if (continueRef) {
      continueRef.current = () => {
        if (!selectedDate || !isValidPeopleCount || totalPeople === 0) return;
        HandleBookNow();
      };
    }
  }, [
    hasModalities,
    adultCount,
    childCount,
    adultPrice,
    childPrice,
    totalPeople,
    grandTotal,
    selectedDate,
    isValidPeopleCount,
    serviceSummaryLines,
    summaryCurrency,
    PackageDetail,
    isNavigating,
    onSummaryChange,
    continueRef,
  ]);

  const HandleModalityProceed = (selection) => {
    const servicesTotalAmount = perPersonServicesTotal + perBookingServicesTotal;
    const activityData = {
      ...buildBaseActivityData(),
      'adults': selection.adults,
      'children': selection.children,
      'participants_total': selection.participants_total,
      'grand_total': selection.participants_total + servicesTotalAmount,
      'price_per_adult': selection.price_per_adult,
      'price_per_child': selection.price_per_child,
      'duration': selection.duration
        ? (() => {
            const value = selection.duration.value;
            if (!value && value !== 0) return PackageDetail?.activity_duration || '';
            const metric = selection.duration.metric;
            if (metric == null || metric === '' || String(metric).toLowerCase() === 'null') {
              return String(value);
            }
            const metricLower = String(metric).toLowerCase();
            if (metricLower.includes('day')) return `${value} day${Number(value) > 1 ? 's' : ''}`;
            if (metricLower.includes('hour')) return `${value} hour${Number(value) > 1 ? 's' : ''}`;
            if (metricLower.includes('min')) return `${value} min`;
            return `${value} ${metricLower}`;
          })()
        : PackageDetail?.activity_duration,
      'modality': {
        code: selection.modality?.code,
        name: selection.modality?.name,
        unique_identifier: selection.modality?.unique_identifier,
        rate_key: selection.rate_key,
        session: selection.session,
        language: selection.language,
        quantities: selection.quantities,
        selected_pax: selection.selected_pax || [],
        cancellation_policies: selection.cancellation_policies,
        duration: selection.duration,
        questions: selection.modality?.questions || [],
      },
      'questions': selection.modality?.questions || PackageDetail?.questions || [],
    };
    setSelectedActivity(activityData);
    router.push(`/activities/${PackageDetail.slug}/checkout`);
  };

  return (
    <div className={styles.selection}>
      <Modal
        opened={opened}
        onClose={close}
        title={<strong>Cancellation Policy</strong>}
        size="lg"
        centered
      >
        {renderCancellationPolicy()}
      </Modal>
      {hasModalities ? (
        <>
          {PackageDetail?.additional_services?.length > 0 && (
            <AdditionalServices
              Services={PackageDetail.additional_services}
              currency={PackageDetail?.original_currency_code || PackageDetail?.currency_code}
              selectedServices={selectedServices}
              setSelectedServices={setSelectedServices}
              setServicesTotal={setServicesTotal}
            />
          )}
          <div>
            <h3 className={styles.stepTitle}>2. Pick an option</h3>
            <p className={styles.note}>Choose a time, language and number of tickets.</p>
            <div className={styles.guarantee}>
              <MdVerifiedUser size={20} />
              Lowest Price Guarantee
            </div>
            <ModalityOptions
              modalities={modalities}
              currency={PackageDetail?.original_currency_code || PackageDetail?.currency_code}
              selectedDate={selectedDate}
              maxPeople={PackageDetail?.max_people || 12}
              minPeople={PackageDetail?.min_people || 1}
              cancellationPolicy={PackageDetail?.cancellation_policy}
              servicesExtraTotal={perPersonServicesTotal + perBookingServicesTotal}
              selectedServices={selectedServices}
              onProceed={HandleModalityProceed}
              onSummaryChange={onSummaryChange}
              continueRef={continueRef}
            />
          </div>
        </>
      ) : (
        <>
          <div>
            <h3 className={styles.stepTitle}>2. Tickets</h3>
            <p className={styles.note}>
              Participant Requirements: Minimum {minPeople} - Maximum {maxPeople} people
            </p>
            <div className={styles.guarantee}>
              <MdVerifiedUser size={20} />
              Lowest Price Guarantee
            </div>
            <div className={styles.ticketCard}>
              <div className={styles.ticketRow}>
                <div>
                  <p className={styles.ticketLabel}>Adult</p>
                  <p className={styles.ticketMeta}>
                    <PriceDisplay price={PackageDetail?.sale_price} currency={PackageDetail?.currency_code} />
                    {' '}per person
                  </p>
                </div>
                <div className={styles.qtyBox}>
                  <button
                    type="button"
                    onClick={() => handleAdultChange('minus')}
                    className={styles.qtyBtn}
                    disabled={adultCount === 0}
                  >−</button>
                  <span className={styles.qtyValue}>{adultCount}</span>
                  <button
                    type="button"
                    onClick={() => handleAdultChange('plus')}
                    className={styles.qtyBtn}
                    disabled={totalPeople >= maxPeople}
                  >+</button>
                </div>
              </div>

              {PackageDetail?.has_child_pricing === 1 && (
                <div className={styles.ticketRow}>
                  <div>
                    <p className={styles.ticketLabel}>Child</p>
                    <p className={styles.ticketMeta}>
                      <PriceDisplay price={PackageDetail?.child_sale_price} currency={PackageDetail?.currency_code} />
                      {' '}per person
                    </p>
                  </div>
                  <div className={styles.qtyBox}>
                    <button
                      type="button"
                      onClick={() => handleChildChange('minus')}
                      className={styles.qtyBtn}
                      disabled={childCount === 0}
                    >−</button>
                    <span className={styles.qtyValue}>{childCount}</span>
                    <button
                      type="button"
                      onClick={() => handleChildChange('plus')}
                      className={styles.qtyBtn}
                      disabled={totalPeople >= maxPeople}
                    >+</button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {PackageDetail?.additional_services && PackageDetail?.additional_services.length > 0 && (
            <AdditionalServices
              Services={PackageDetail?.additional_services || []}
              currency={PackageDetail?.currency_code}
              selectedServices={selectedServices}
              setSelectedServices={setSelectedServices}
              setServicesTotal={setServicesTotal}
            />
          )}

          <div className={styles.summaryCard}>
            {totalPeople > 0 && (
              <div>
                <h3 className={styles.summaryTitle}>Booking Summary</h3>
                <p className={styles.summaryHint}>Review your selected activity, date, and passenger details.</p>

                {adultCount > 0 && (
                  <div className={styles.summaryRow}>
                    <span>{adultCount} Adult{adultCount > 1 ? 's' : ''} × <PriceDisplay price={PackageDetail?.sale_price} currency={PackageDetail?.currency_code} /></span>
                    <span><PriceDisplay price={adultPrice} currency={PackageDetail?.currency_code} /></span>
                  </div>
                )}
                {childCount > 0 && (
                  <div className={styles.summaryRow}>
                    <span>{childCount} Child{childCount > 1 ? 'ren' : ''} × <PriceDisplay price={PackageDetail?.child_sale_price} currency={PackageDetail?.currency_code} /></span>
                    <span><PriceDisplay price={childPrice} currency={PackageDetail?.currency_code} /></span>
                  </div>
                )}

                {selectedServices.length > 0 && (
                  <>
                    <div className={styles.summaryHint}>Additional Services:</div>
                    {selectedServices.map((service, index) => {
                      const serviceTotal = service.type === 'per_person'
                        ? service.quantity * Number(service.price)
                        : Number(service.total);
                      return (
                        <div key={index} className={styles.summaryRow}>
                          <span>
                            {service.name}
                            {service.type === 'per_person' && Number(service.quantity) > 0 && (
                              ` (${service.quantity} ${Number(service.quantity) === 1 ? 'person' : 'people'})`
                            )}
                          </span>
                          <span><PriceDisplay price={serviceTotal} currency={PackageDetail?.currency_code} /></span>
                        </div>
                      );
                    })}
                  </>
                )}

                <div className={styles.summaryTotal}>
                  <span>Total Amount:</span>
                  <span><PriceDisplay price={grandTotal} currency={PackageDetail?.currency_code} /></span>
                </div>
                <p className={styles.taxNote}>Inclusive of VAT and Taxes</p>
              </div>
            )}
            {totalPeople > 0 && !isValidPeopleCount && (
              <div className="alert alert-warning small mb-3">
                {totalPeople < minPeople && `Please select at least ${minPeople} participant${minPeople > 1 ? 's' : ''}.`}
                {totalPeople > maxPeople && `Maximum ${maxPeople} participants allowed.`}
              </div>
            )}
            <button type="button" className={styles.policyLink} onClick={open}>
              <BiCalendar />
              Cancellation Policy
            </button>

            <button
              type="button"
              onClick={HandleBookNow}
              className={styles.checkoutBtn}
              disabled={isNavigating || !selectedDate || !isValidPeopleCount || totalPeople === 0}
            >
              Proceed to checkout
            </button>
          </div>
        </>
      )}
    </div>
  )
}
