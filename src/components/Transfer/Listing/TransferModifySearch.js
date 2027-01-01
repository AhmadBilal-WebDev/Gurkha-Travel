'use client'

import React, { useEffect, useState } from 'react'
import moment from 'moment'
import { useSearchParams } from 'next/navigation'
import { HiOutlineUser } from 'react-icons/hi2'
import { LuArrowRight, LuPencil } from 'react-icons/lu'
import TransferSearch from '@/components/Home/Search/TransferSearch'
import TransferBookingSteps from '@/components/Transfer/TransferBookingSteps'
import PackageBookingSteps from '@/components/HolidayPackages/PackageBookingSteps'
import './TransferModifySearch.css'

function formatTripType(value) {
    const type = String(value || 'one-way').trim().toLowerCase()
    if (type === 'return') return 'Return'
    if (type === 'all-round') return 'All-round'
    return 'One-way'
}

function formatPassengerSummary(searchParams) {
    const adults = Number(searchParams.get('adults') || 0)
    const children = Number(searchParams.get('children') || 0)
    const infants = Number(searchParams.get('infants') || 0)
    const passengers = Number(searchParams.get('passengers') || 0)
    const parts = []

    if (adults > 0) parts.push(`${adults} adult${adults !== 1 ? 's' : ''}`)
    if (children > 0) parts.push(`${children} child${children !== 1 ? 'ren' : ''}`)
    if (infants > 0) parts.push(`${infants} infant${infants !== 1 ? 's' : ''}`)

    if (!parts.length) {
        const total = passengers || 1
        parts.push(`${total} adult${total !== 1 ? 's' : ''}`)
    }

    return `${parts.join(', ')} · ${formatTripType(searchParams.get('transferType'))}`
}

function formatDateTimeLabel(date, time) {
    if (!date) return 'Select date and time'
    const value = time
        ? moment(`${date} ${time}`, ['YYYY-MM-DD HH:mm:ss', 'YYYY-MM-DD HH:mm'])
        : moment(date)
    if (!value.isValid()) return 'Select date and time'
    return value.format(time ? 'ddd DD MMM · hh:mm A' : 'ddd DD MMM')
}

function getDateSummary(searchParams) {
    const pickup = formatDateTimeLabel(searchParams.get('pickupDate'), searchParams.get('pickupTime'))
    const tripType = String(searchParams.get('transferType') || 'one-way').toLowerCase()
    if ((tripType === 'return' || tripType === 'all-round') && searchParams.get('dropoffDate')) {
        const dropoff = formatDateTimeLabel(searchParams.get('dropoffDate'), searchParams.get('dropoffTime'))
        return `${pickup} – ${dropoff}`
    }
    return pickup
}

export default function TransferModifySearch({ mobileCompact = false }) {
    const searchParams = useSearchParams()
    const isPackageMode = searchParams.get('packageMode') === 'true'
    const [modifyOpen, setModifyOpen] = useState(false)
    const [isMobileLayout, setIsMobileLayout] = useState(false)

    const pickupLabel = searchParams.get('pickupLocation') || 'Select pick-up'
    const dropoffLabel = searchParams.get('dropoffLocation')
        || (String(searchParams.get('transferType') || '').toLowerCase() === 'all-round'
            ? 'All-round'
            : 'Select drop-off')
    const dateLabel = getDateSummary(searchParams)
    const passengersLabel = formatPassengerSummary(searchParams)

    const openModify = () => setModifyOpen(true)
    const closeModify = () => setModifyOpen(false)

    useEffect(() => {
        const updateLayout = () => setIsMobileLayout(window.innerWidth < 768)
        updateLayout()
        window.addEventListener('resize', updateLayout)
        return () => window.removeEventListener('resize', updateLayout)
    }, [])

    useEffect(() => {
        if (!mobileCompact || !modifyOpen || !isMobileLayout) return undefined

        const { body, documentElement: html } = document
        const prev = {
            bodyOverflow: body.style.overflow,
            htmlOverflow: html.style.overflow,
        }
        body.style.overflow = 'hidden'
        html.style.overflow = 'hidden'

        const onKeyDown = (event) => {
            if (event.key === 'Escape') setModifyOpen(false)
        }
        window.addEventListener('keydown', onKeyDown)

        return () => {
            body.style.overflow = prev.bodyOverflow
            html.style.overflow = prev.htmlOverflow
            window.removeEventListener('keydown', onKeyDown)
        }
    }, [mobileCompact, modifyOpen, isMobileLayout])

    const searchForm = (
        <TransferSearch isModify onSearch={closeModify} />
    )

    if (mobileCompact) {
        return (
            <div className="transfer-modify">
                <div className="transfer-mobile-compact">
                    <div className="transfer-mobile-compact__top">
                        <p className="transfer-mobile-compact__kicker">
                            <LuArrowRight aria-hidden="true" />
                            Transfer search
                        </p>
                        <button
                            type="button"
                            className="transfer-mobile-compact__modify"
                            onClick={openModify}
                            aria-expanded={modifyOpen}
                            aria-label="Modify search"
                        >
                            <LuPencil aria-hidden="true" />
                        </button>
                    </div>

                    <button type="button" className="transfer-mobile-compact__timeline" onClick={openModify}>
                        <span className="transfer-mobile-compact__stop">
                            <span className="transfer-mobile-compact__dot transfer-mobile-compact__dot--filled" aria-hidden="true" />
                            <span>
                                <span className="transfer-mobile-compact__label">Pick-up</span>
                                <span className="transfer-mobile-compact__value">{pickupLabel}</span>
                            </span>
                        </span>
                        <span className="transfer-mobile-compact__stop">
                            <span className="transfer-mobile-compact__dot" aria-hidden="true" />
                            <span>
                                <span className="transfer-mobile-compact__label">Drop-off</span>
                                <span className="transfer-mobile-compact__value">{dropoffLabel}</span>
                            </span>
                        </span>
                    </button>

                    <button
                        type="button"
                        className="transfer-mobile-compact__pax"
                        onClick={openModify}
                    >
                        <HiOutlineUser aria-hidden="true" />
                        {dateLabel} · {passengersLabel}
                    </button>
                </div>

                {isMobileLayout && modifyOpen && (
                    <div className="transfer-search-modal" role="dialog" aria-modal="true" aria-labelledby="transfer-modify-title">
                        <button
                            type="button"
                            className="transfer-search-modal__mask"
                            aria-label="Close modify search"
                            onClick={closeModify}
                        />
                        <div className="transfer-search-modal__sheet">
                            <div className="transfer-search-modal__header">
                                <h3 id="transfer-modify-title">Modify search</h3>
                                <button
                                    type="button"
                                    className="transfer-search-modal__close"
                                    onClick={closeModify}
                                    aria-label="Close modify search"
                                >
                                    ×
                                </button>
                            </div>
                            <div className="transfer-search-modal__form">
                                {searchForm}
                            </div>
                        </div>
                    </div>
                )}

                {isPackageMode ? <PackageBookingSteps current={4} /> : <TransferBookingSteps current={1} />}
            </div>
        )
    }

    return (
        <div className="transfer-modify">
            <TransferSearch isModify modifyBar />
            {isPackageMode ? <PackageBookingSteps current={4} /> : <TransferBookingSteps current={1} />}
        </div>
    )
}
