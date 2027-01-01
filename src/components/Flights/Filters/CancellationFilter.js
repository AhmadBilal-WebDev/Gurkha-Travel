'use client';

import React, { useMemo } from 'react';
import { Tooltip } from '@mantine/core';
import { IoInformationCircleOutline } from 'react-icons/io5';
import { useFlightList } from '../FlightListingContext';
import { getFlightPolicySummary } from '../Checkout/flightHelpers';
import FilterOptionRow from './FilterOptionRow';
import './FlightFilters.css';

const POLICY_FILTER_INFO =
    'For reference only, relevant details may be subject to change. Please refer to the checkout page for the most accurate information.';

export default function CancellationFilter() {
    const {
        allFlights = [],
        selectedRefundPolicy = [],
        setSelectedRefundPolicy,
        selectedChangePolicy = [],
        setSelectedChangePolicy,
        setCurrentPage,
    } = useFlightList();

    const counts = useMemo(() => {
        const next = {
            refundable: 0,
            freeRefund: 0,
            changeable: 0,
            freeChange: 0,
            notAllowed: 0,
        };
        allFlights.forEach((flight) => {
            const policy = getFlightPolicySummary(flight);
            if (policy.refundAllowed) next.refundable += 1;
            if (policy.refundFree) next.freeRefund += 1;
            if (policy.changeAllowed) next.changeable += 1;
            if (policy.changeFree) next.freeChange += 1;
            if (!policy.changeAllowed) next.notAllowed += 1;
        });
        return next;
    }, [allFlights]);

    const toggleValue = (setter, value) => {
        setter((prev = []) =>
            prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
        );
        setCurrentPage(1);
    };

    return (
        <div className="flight-filter">
            <p className="flight-filter-section__label d-flex align-items-center gap-1">
                Cancellation &amp; changes
                <Tooltip
                    label={POLICY_FILTER_INFO}
                    withArrow
                    multiline
                    w={260}
                    position="top"
                    events={{ hover: true, focus: true, touch: true }}
                >
                    <span
                        role="button"
                        tabIndex={0}
                        aria-label="Cancellation and changes filter information"
                        className="d-inline-flex align-items-center text-muted"
                        style={{ cursor: 'pointer', lineHeight: 1 }}
                    >
                        <IoInformationCircleOutline size={16} />
                    </span>
                </Tooltip>
            </p>

            <p className="flight-filter-section__hint">Refund before departure</p>
            <div className="flight-filter-checkbox-group">
                <FilterOptionRow
                    label="Refundable"
                    count={counts.refundable}
                    checked={selectedRefundPolicy.includes('refundable')}
                    onChange={() => toggleValue(setSelectedRefundPolicy, 'refundable')}
                />
                <FilterOptionRow
                    label="Free cancellation"
                    count={counts.freeRefund}
                    checked={selectedRefundPolicy.includes('free')}
                    onChange={() => toggleValue(setSelectedRefundPolicy, 'free')}
                />
            </div>

            <p className="flight-filter-section__hint mt-3">Date change before departure</p>
            <div className="flight-filter-checkbox-group">
                <FilterOptionRow
                    label="Changes allowed"
                    count={counts.changeable}
                    checked={selectedChangePolicy.includes('changeable')}
                    onChange={() => toggleValue(setSelectedChangePolicy, 'changeable')}
                />
                <FilterOptionRow
                    label="Free date change"
                    count={counts.freeChange}
                    checked={selectedChangePolicy.includes('free')}
                    onChange={() => toggleValue(setSelectedChangePolicy, 'free')}
                />
                <FilterOptionRow
                    label="Changes not allowed"
                    count={counts.notAllowed}
                    checked={selectedChangePolicy.includes('not_allowed')}
                    onChange={() => toggleValue(setSelectedChangePolicy, 'not_allowed')}
                />
            </div>
        </div>
    );
}
