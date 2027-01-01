'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { DatePickerInput } from '@mantine/dates'
import { notifications } from '@mantine/notifications'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import moment from 'moment'
import { FaCalendarAlt, FaRegListAlt } from 'react-icons/fa'
import { FiSearch } from 'react-icons/fi'
import { LuArrowRight, LuPencil } from 'react-icons/lu'
import { usePackageCategories } from '@/contexts/PackageCategoriesContext'
import MobileDateSheet from '@/components/Home/Search/MobileDateSheet'
import PackageBookingSteps from './PackageBookingSteps'
import '@/components/Home/Search/ModifySearch/HotelModify.css'
import './PackageModifySearch.css'

const formatCategoryText = (category) => {
    if (!category) return 'Packages'
    return String(category)
        .split('-')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')
}

const parseDateValue = (value) => {
    if (!value) return null
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : value
    }
    const parsed = moment(value, ['YYYY-MM-DD', moment.ISO_8601], true)
    if (parsed.isValid()) return parsed.toDate()
    const fallback = new Date(value)
    return Number.isNaN(fallback.getTime()) ? null : fallback
}

export default function PackageModifySearch({ mobileCompact = false }) {
    const router = useRouter()
    const params = useParams()
    const searchParams = useSearchParams()
    const { categories, loading } = usePackageCategories()
    const currentSlug = params?.slug || ''
    const urlDate = searchParams.get('date')

    const [category, setCategory] = useState(currentSlug)
    const [selectedDate, setSelectedDate] = useState(() => parseDateValue(urlDate))
    const [modifyOpen, setModifyOpen] = useState(false)
    const [mobileDateOpen, setMobileDateOpen] = useState(false)
    const [isMobile, setIsMobile] = useState(false)

    const minDate = useMemo(() => {
        const d = new Date()
        d.setHours(0, 0, 0, 0)
        return d
    }, [])

    useEffect(() => {
        setIsMobile(window.innerWidth <= 768)
        const onResize = () => setIsMobile(window.innerWidth <= 768)
        window.addEventListener('resize', onResize)
        return () => window.removeEventListener('resize', onResize)
    }, [])

    useEffect(() => {
        setCategory(currentSlug)
        setSelectedDate(parseDateValue(urlDate))
    }, [currentSlug, urlDate])

    useEffect(() => {
        if (!mobileCompact || !modifyOpen) return undefined

        const { body, documentElement: html } = document
        const prev = {
            bodyOverflow: body.style.overflow,
            htmlOverflow: html.style.overflow,
        }
        body.style.overflow = 'hidden'
        html.style.overflow = 'hidden'

        const onKeyDown = (event) => {
            if (event.key === 'Escape') closeModify()
        }
        window.addEventListener('keydown', onKeyDown)

        return () => {
            body.style.overflow = prev.bodyOverflow
            html.style.overflow = prev.htmlOverflow
            window.removeEventListener('keydown', onKeyDown)
        }
    }, [mobileCompact, modifyOpen])

    const categoryOptions = useMemo(() => {
        const list = Array.isArray(categories) ? [...categories] : []
        if (currentSlug && !list.some((item) => item.slug === currentSlug)) {
            list.unshift({ slug: currentSlug, name: formatCategoryText(currentSlug) })
        }
        return list
    }, [categories, currentSlug])

    const selectedCategoryName = categoryOptions.find((item) => item.slug === category)?.name
        || formatCategoryText(category)
        || 'Select category'
    const dateLabel = selectedDate ? moment(selectedDate).format('DD MMM YYYY') : 'Select date'
    const useMobileDate = isMobile || mobileCompact

    const handleDateChange = (value) => {
        setSelectedDate(parseDateValue(value))
    }

    const resetDraftFromUrl = () => {
        setCategory(currentSlug)
        setSelectedDate(parseDateValue(urlDate))
    }

    const closeModify = () => {
        resetDraftFromUrl()
        setModifyOpen(false)
        setMobileDateOpen(false)
    }

    const handleSubmit = (event) => {
        event?.preventDefault?.()
        event?.stopPropagation?.()

        if (!category) {
            notifications.show({
                title: 'Error',
                message: 'Category is required',
                autoClose: 2000,
                color: 'red',
            })
            return
        }
        if (!selectedDate) {
            notifications.show({
                title: 'Error',
                message: 'Date is required',
                autoClose: 2000,
                color: 'red',
            })
            return
        }

        const dateParam = moment(selectedDate).format('YYYY-MM-DD')
        const nextParams = category === currentSlug
            ? new URLSearchParams(searchParams.toString())
            : new URLSearchParams()

        nextParams.set('date', dateParam)
        nextParams.set('r', String(Date.now()))
        nextParams.delete('page')

        if (mobileCompact) setModifyOpen(false)
        router.push(`/${category}?${nextParams.toString()}`)
    }

    const searchForm = (
        <div className="hotel-modify-summary hotel-modify-summary--search">
            <div className="hotel-modify-summary__fields">
                <div className="hotel-modify-summary__field hotel-modify-summary__field--control package-modify-category">
                    <FaRegListAlt className="hotel-modify-summary__icon" aria-hidden="true" />
                    <div className="package-modify-category__control">
                        <label className="hotel-modify-summary__label" htmlFor={mobileCompact ? 'package-modify-category-mobile' : 'package-modify-category'}>
                            Category
                        </label>
                        <select
                            id={mobileCompact ? 'package-modify-category-mobile' : 'package-modify-category'}
                            className="package-modify-category__select"
                            value={category}
                            onChange={(event) => setCategory(event.target.value)}
                            disabled={loading && categoryOptions.length === 0}
                            aria-label="Package category"
                        >
                            <option value="">Select Package Category</option>
                            {categoryOptions.map((item) => (
                                <option key={item.slug} value={item.slug}>
                                    {item.name}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="hotel-modify-summary__dates">
                    <div className="hotel-modify-summary__field">
                        <FaCalendarAlt className="hotel-modify-summary__icon" aria-hidden="true" />
                        <div className="hotel-modify-summary__text">
                            <span className="hotel-modify-summary__label">Date</span>
                            <span className="hotel-modify-summary__value">{dateLabel}</span>
                        </div>
                    </div>
                    {useMobileDate ? (
                        <button
                            type="button"
                            className="hotel-modify-summary__dates-picker"
                            aria-label="Select package date"
                            onClick={() => setMobileDateOpen(true)}
                        />
                    ) : (
                        <div className="hotel-modify-summary__dates-picker">
                            <DatePickerInput
                                variant="unstyled"
                                minDate={minDate}
                                value={selectedDate}
                                onChange={handleDateChange}
                                dropdownType="popover"
                                aria-label="Select package date"
                                popoverProps={{
                                    withinPortal: true,
                                    position: 'bottom',
                                    middlewares: { flip: true, shift: true },
                                    classNames: { dropdown: 'hotel-modify-date-dropdown' },
                                }}
                            />
                        </div>
                    )}
                </div>
            </div>

            <button type="button" onClick={handleSubmit} className="hotel-modify-summary__btn">
                <FiSearch size={15} aria-hidden="true" />
                Search
            </button>
        </div>
    )

    const dateSheet = (
        <MobileDateSheet
            isOpen={useMobileDate && mobileDateOpen}
            onClose={() => setMobileDateOpen(false)}
            mode="single"
            value={selectedDate}
            minDate={minDate}
            startLabel="Date"
            subtitle="Select your package date"
            onApply={({ value }) => handleDateChange(value)}
        />
    )

    if (mobileCompact) {
        return (
            <div className="hotel-modify package-modify">
                <div className="hotel-mobile-compact">
                    <div className="hotel-mobile-compact__top">
                        <p className="hotel-mobile-compact__kicker">
                            <LuArrowRight aria-hidden="true" />
                            Package search
                        </p>
                        <button
                            type="button"
                            className="hotel-mobile-compact__modify"
                            onClick={() => setModifyOpen(true)}
                            aria-label="Modify search"
                        >
                            <LuPencil aria-hidden="true" />
                        </button>
                    </div>

                    <button
                        type="button"
                        className="hotel-mobile-compact__timeline"
                        onClick={() => setModifyOpen(true)}
                    >
                        <span className="hotel-mobile-compact__stop">
                            <span className="hotel-mobile-compact__dot hotel-mobile-compact__dot--filled" aria-hidden="true" />
                            <span>
                                <span className="hotel-mobile-compact__label">Category</span>
                                <span className="hotel-mobile-compact__value">{selectedCategoryName}</span>
                            </span>
                        </span>
                        <span className="hotel-mobile-compact__stop">
                            <span className="hotel-mobile-compact__dot" aria-hidden="true" />
                            <span>
                                <span className="hotel-mobile-compact__label">Date</span>
                                <span className="hotel-mobile-compact__value">{dateLabel}</span>
                            </span>
                        </span>
                    </button>
                </div>

                {modifyOpen && (
                    <div className="hotel-search-modal" role="dialog" aria-modal="true" aria-labelledby="package-modify-title">
                        <button
                            type="button"
                            className="hotel-search-modal__mask"
                            aria-label="Close modify search"
                            onClick={closeModify}
                        />
                        <div className="hotel-search-modal__sheet">
                            <div className="hotel-search-modal__header">
                                <h3 id="package-modify-title">Modify search</h3>
                                <button
                                    type="button"
                                    className="hotel-search-modal__close"
                                    onClick={closeModify}
                                    aria-label="Close modify search"
                                >
                                    ×
                                </button>
                            </div>
                            {searchForm}
                        </div>
                    </div>
                )}

                {dateSheet}
                <PackageBookingSteps current={1} />
            </div>
        )
    }

    return (
        <div className="hotel-modify package-modify">
            {searchForm}
            {dateSheet}
            <PackageBookingSteps current={1} />
        </div>
    )
}
