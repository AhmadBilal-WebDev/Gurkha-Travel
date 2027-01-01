'use client'

import React, { useEffect, useState } from 'react'
import moment from 'moment'
import { useSearchParams } from 'next/navigation'
import { HiOutlineUser } from 'react-icons/hi'
import { LuArrowRight, LuPencil } from 'react-icons/lu'
import { MdOutlineCalendarToday } from 'react-icons/md'
import { AirportList } from '@/util/AirportList'
import FlightSearch from '@/components/Home/Search/FlightSearch'
import FlightBookingSteps from './FlightBookingSteps'
import PackageBookingSteps from '@/components/HolidayPackages/PackageBookingSteps'
import './FlightModifySearch.css'

function getPlaceLabel(code) {
    const airportCode = String(code || '').trim().toUpperCase()
    if (!airportCode) return 'Select'
    const airport = AirportList.find((item) => item.airportCode === airportCode)
    const city = airport?.cityName || airportCode
    const displayCode = airport?.airportCode || airportCode
    return `${city} (${displayCode})`
}

function getCabinLabel(cabinType) {
    const value = String(cabinType || 'Y').trim().toUpperCase()
    if (value === 'S') return 'Premium Economy'
    if (value === 'C') return 'Business'
    if (value === 'F') return 'First'
    if (value === 'Y') return 'Economy'
    return 'Economy'
}

function getTravellerSummary(searchParams) {
    const adults = Number(searchParams.get('adult')) || 0
    const children = Number(searchParams.get('child')) || 0
    const infants = Number(searchParams.get('infant')) || 0
    const total = adults + children + infants
    const cabin = getCabinLabel(searchParams.get('CabinType'))

    if (total <= 0) return `1 adult · ${cabin}`
    if (adults === total) {
        return `${adults} adult${adults !== 1 ? 's' : ''} · ${cabin}`
    }

    const parts = []
    if (adults) parts.push(`${adults} adult${adults !== 1 ? 's' : ''}`)
    if (children) parts.push(`${children} child${children !== 1 ? 'ren' : ''}`)
    if (infants) parts.push(`${infants} infant${infants !== 1 ? 's' : ''}`)
    return `${parts.join(', ')} · ${cabin}`
}

function getDateSummary(searchParams) {
    const tripType = searchParams.get('AirTripType')
    if (tripType === 'MultiCity') {
        const firstDate = searchParams.get('flight1_date')
        let legs = 0
        while (searchParams.get(`flight${legs + 1}_from`)) legs += 1
        if (firstDate) {
            return `${moment(firstDate).format('ddd DD MMM YYYY')}${legs > 1 ? ` · ${legs} flights` : ''}`
        }
        return legs > 1 ? `${legs} flights` : 'Select date'
    }

    const departure = searchParams.get('DepartureDate')
    if (!departure) return 'Select date'
    const start = moment(departure).format('ddd DD MMM YYYY')
    if (tripType === 'Return' && searchParams.get('ReturnDate')) {
        return `${start} – ${moment(searchParams.get('ReturnDate')).format('ddd DD MMM YYYY')}`
    }
    return start
}

function getRouteCodes(searchParams) {
    const tripType = searchParams.get('AirTripType')
    if (tripType === 'MultiCity') {
        let lastTo = ''
        let index = 1
        while (searchParams.get(`flight${index}_from`)) {
            lastTo = searchParams.get(`flight${index}_to`) || lastTo
            index += 1
        }
        return {
            from: searchParams.get('flight1_from') || '',
            to: lastTo,
            dateLabel: 'Departure',
        }
    }

    return {
        from: searchParams.get('DepartureCode') || '',
        to: searchParams.get('ArrivalCode') || '',
        dateLabel: tripType === 'Return' ? 'Depart – Return' : 'Departure',
    }
}

export default function FlightModifySearch({
    showModifySearch,
    setShowModifySearch,
}) {
    const searchParams = useSearchParams()
    const isPackageMode = searchParams.get('packageMode') === 'true'
    const [isMobileLayout, setIsMobileLayout] = useState(false)
    const { from, to } = getRouteCodes(searchParams)
    const fromLabel = getPlaceLabel(from)
    const toLabel = getPlaceLabel(to)
    const datesLabel = getDateSummary(searchParams)
    const travellersLabel = getTravellerSummary(searchParams)

    const closeModify = () => setShowModifySearch(false)

    useEffect(() => {
        const updateLayout = () => setIsMobileLayout(window.innerWidth < 768)
        updateLayout()
        window.addEventListener('resize', updateLayout)
        return () => window.removeEventListener('resize', updateLayout)
    }, [])

    useEffect(() => {
        if (!isMobileLayout || !showModifySearch) return undefined

        const { body, documentElement: html } = document
        const prev = {
            bodyOverflow: body.style.overflow,
            htmlOverflow: html.style.overflow,
        }
        body.style.overflow = 'hidden'
        html.style.overflow = 'hidden'

        const onKeyDown = (event) => {
            if (event.key === 'Escape') setShowModifySearch(false)
        }
        window.addEventListener('keydown', onKeyDown)

        return () => {
            body.style.overflow = prev.bodyOverflow
            html.style.overflow = prev.htmlOverflow
            window.removeEventListener('keydown', onKeyDown)
        }
    }, [isMobileLayout, showModifySearch, setShowModifySearch])

    return (
        <div className="flight-modify">
            <div className="flight-modify-desktop d-none d-md-block">
                <FlightSearch variant="modify" />
            </div>

            <div className="flight-mobile-compact d-md-none">
                <div className="flight-mobile-compact__top">
                    <p className="flight-mobile-compact__kicker">
                        <LuArrowRight aria-hidden="true" />
                        Flight search
                    </p>
                    <button
                        type="button"
                        className="flight-mobile-compact__modify"
                        onClick={() => setShowModifySearch(true)}
                        aria-expanded={showModifySearch}
                        aria-label="Modify search"
                    >
                        <LuPencil aria-hidden="true" />
                    </button>
                </div>

                <button type="button" className="flight-mobile-compact__timeline" onClick={() => setShowModifySearch(true)}>
                    <span className="flight-mobile-compact__stop">
                        <span className="flight-mobile-compact__dot flight-mobile-compact__dot--filled" aria-hidden="true" />
                        <span>
                            <span className="flight-mobile-compact__label">From</span>
                            <span className="flight-mobile-compact__value">{fromLabel}</span>
                        </span>
                    </span>
                    <span className="flight-mobile-compact__stop">
                        <span className="flight-mobile-compact__dot" aria-hidden="true" />
                        <span>
                            <span className="flight-mobile-compact__label">To</span>
                            <span className="flight-mobile-compact__value">{toLabel}</span>
                        </span>
                    </span>
                </button>

                <button
                    type="button"
                    className="flight-mobile-compact__pax"
                    onClick={() => setShowModifySearch(true)}
                >
                    <HiOutlineUser aria-hidden="true" />
                    {datesLabel} · {travellersLabel}
                </button>
            </div>

            {isMobileLayout && showModifySearch && (
                <div className="flight-search-modal" role="dialog" aria-modal="true" aria-labelledby="flight-modify-title">
                    <button
                        type="button"
                        className="flight-search-modal__mask"
                        aria-label="Close modify search"
                        onClick={closeModify}
                    />
                    <div className="flight-search-modal__sheet">
                        <div className="flight-search-modal__header">
                            <h3 id="flight-modify-title">Modify search</h3>
                            <button
                                type="button"
                                className="flight-search-modal__close"
                                onClick={closeModify}
                                aria-label="Close modify search"
                            >
                                ×
                            </button>
                        </div>
                        <div className="flight-search-modal__form">
                            <FlightSearch
                                variant="home"
                                onSearch={closeModify}
                            />
                        </div>
                    </div>
                </div>
            )}

            {isPackageMode ? <PackageBookingSteps current={3} /> : <FlightBookingSteps current={1} />}
        </div>
    )
}
