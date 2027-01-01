'use client'
import React, { useCallback, useEffect, useState } from 'react'
import GuestForm from '@/components/Package/Checkout/GuestForm'
import { usePackageStore } from '@/components/Store/PackageStore'
import moment from 'moment'
import PriceDisplay from '@/components/Currency/PriceDisplay';
import { IoCheckmarkCircle, IoCloseCircle, IoInformation, IoTimeOutline } from 'react-icons/io5'
import Link from 'next/link'
import styles from './PackageCheckout.module.css'
import './checkout.css'

export const dynamic = 'force-dynamic'

function formatRoomLabel(type) {
    if (!type || type === 'without_beds') return 'Without beds'
    const label = String(type).replace(/_/g, ' ')
    return label.charAt(0).toUpperCase() + label.slice(1)
}

export default function Page() {
    const { selectedPackage } = usePackageStore()
    const [packageDetail, setPackageDetail] = useState({})
    const [servicesTotal, setServicesTotal] = useState(0)
    const [selectedServices, setsetSelectedServices] = useState([])
    const [roomList, setRoomList] = useState([])
    const [expandedRooms, setExpandedRooms] = useState([])
    const [checkoutStep, setCheckoutStep] = useState('details')

    useEffect(() => {
        setPackageDetail(selectedPackage)
        setRoomList(selectedPackage?.selected_rooms || [])
    }, [selectedPackage])

    useEffect(() => {
        if (!roomList.length) return
        const expanded = []
        roomList.forEach((room) => {
            const numRooms = Number(room.rooms) || 1
            const roomUnits = Array.isArray(room.room_units) ? room.room_units : null
            const useExactUnits = roomUnits && roomUnits.length === numRooms
            let remAdults = Number(room.adults) || 0
            let remChildren = Number(room.children) || 0
            let remInfants = Number(room.infants) || 0
            let remAdultsWB = Number(room.adults_without_bed) || 0
            let remChildrenWB = Number(room.children_without_bed) || 0
            let remInfantsWB = Number(room.infants_without_bed) || 0
            for (let i = 0; i < numRooms; i++) {
                let adultsInRoom
                let childrenInRoom
                let infantsInRoom
                if (useExactUnits) {
                    // Same per-room occupancy as selection page
                    adultsInRoom = Number(roomUnits[i]?.adult) || 0
                    childrenInRoom = Number(roomUnits[i]?.child) || 0
                    infantsInRoom = Number(roomUnits[i]?.infant) || 0
                } else {
                    const remaining = numRooms - i
                    adultsInRoom = i === numRooms - 1 ? remAdults : Math.ceil(remAdults / remaining)
                    childrenInRoom = i === numRooms - 1 ? remChildren : Math.ceil(remChildren / remaining)
                    infantsInRoom = i === numRooms - 1 ? remInfants : Math.ceil(remInfants / remaining)
                    remAdults -= adultsInRoom
                    remChildren -= childrenInRoom
                    remInfants -= infantsInRoom
                }
                const adultsWB = Math.min(remAdultsWB, 1)
                remAdultsWB -= adultsWB
                const maxChildWB = adultsWB > 0 ? 1 : 2
                const childrenWB = Math.min(remChildrenWB, maxChildWB)
                remChildrenWB -= childrenWB
                const infantsWB = Math.min(remInfantsWB, 1)
                remInfantsWB -= infantsWB
                expanded.push({
                    ...room,
                    roomIndex: i + 1,
                    adultsInRoom,
                    childrenInRoom,
                    infantsInRoom,
                    adultsWB,
                    childrenWB,
                    infantsWB,
                })
            }
        })
        setExpandedRooms(expanded)
    }, [roomList])

    const handleStepChange = useCallback((step) => {
        setCheckoutStep(step)
    }, [])

    const handleServiceToggle = (service) => {
        const isSelected = selectedServices.find((r) => r.id === service.id)
        if (isSelected) {
            const updatedServices = selectedServices.filter((r) => r.id !== service.id)
            const Total = updatedServices.reduce((acc, curr) => acc + Number(curr.total), 0)
            setServicesTotal(Total)
            setsetSelectedServices(updatedServices)
        } else {
            const updatedServices = [
                ...selectedServices,
                {
                    id: service.id,
                    name: service.name,
                    price_per_person: service.price,
                    quantity: 1,
                    total: service.price,
                },
            ]
            const Total = updatedServices.reduce((acc, curr) => acc + Number(curr.total), 0)
            setServicesTotal(Total)
            setsetSelectedServices(updatedServices)
        }
    }

    const withoutBedTotal = expandedRooms
        .filter((r) => r.adultsInRoom > 0 || r.childrenInRoom > 0 || r.infantsInRoom > 0)
        .reduce(
            (acc, room) =>
                acc +
                room.adultsWB * Number(room.adult_without_bed_price || 0) +
                room.childrenWB * Number(room.child_without_bed_price || 0) +
                room.infantsWB * Number(room.infant_without_bed_price || 0),
            0
        )
    const maxPax = Number(packageDetail?.max_pax) || 0

    const handleQuantityChange = (id, type) => {
        const updatedServices = selectedServices.map((service) => {
            if (service.id === id) {
                if (type === 'plus') {
                    if (maxPax > 0 && service.quantity >= maxPax) return service
                    const newQty = service.quantity + 1
                    return { ...service, quantity: newQty, total: newQty * Number(service.price_per_person) }
                } else if (type === 'minus' && service.quantity > 1) {
                    const newQty = service.quantity - 1
                    return { ...service, quantity: newQty, total: newQty * Number(service.price_per_person) }
                }
            }
            return service
        })
        const Total = updatedServices.reduce((acc, curr) => acc + Number(curr.total), 0)
        setServicesTotal(Total)
        setsetSelectedServices(updatedServices)
    }

    const totalGuests = roomList.reduce(
        (acc, room) =>
            acc + Number(room.adults || 0) + Number(room.children || 0) + Number(room.infants || 0),
        0
    )
    const totalRoomsCount = roomList.reduce((acc, room) => acc + Number(room.rooms || 0), 0)
    const grandTotal = Number(packageDetail?.total_amount || 0) + servicesTotal

    const nights =
        packageDetail?.start_date && packageDetail?.end_date
            ? moment(packageDetail.end_date).diff(moment(packageDetail.start_date), 'days')
            : null

    const dateRange =
        packageDetail?.start_date && packageDetail?.end_date
            ? `${moment(packageDetail.start_date).format('D MMM')} – ${moment(packageDetail.end_date).format('D MMM YYYY')}`
            : ''

    const editHref =
        packageDetail?.category?.slug && packageDetail?.slug
            ? `/${packageDetail.category.slug}/${packageDetail.slug}/selection`
            : '#'

    const guestPartsForRoom = (room) => {
        const parts = []
        if (room.adultsInRoom > 0) parts.push(`${room.adultsInRoom} adult${room.adultsInRoom > 1 ? 's' : ''}`)
        if (room.childrenInRoom > 0)
            parts.push(`${room.childrenInRoom} child${room.childrenInRoom > 1 ? 'ren' : ''}`)
        if (room.infantsInRoom > 0)
            parts.push(`${room.infantsInRoom} infant${room.infantsInRoom > 1 ? 's' : ''}`)
        return parts.join(', ')
    }

    const renderCancellationPolicy = () => {
        const cancellationPolicy = packageDetail?.cancellation_policy
        if (!cancellationPolicy) return null

        const { cancel_policy, cancellation_policies } = cancellationPolicy

        if (cancel_policy === 'non-refundable') {
            return (
                <div className="policy-alert danger d-flex gap-2">
                    <IoCloseCircle size={22} className="mt-1 flex-shrink-0" />
                    <div>
                        <h6>Non-Refundable</h6>
                        <p className="mb-0 small">This booking cannot be cancelled or refunded under any circumstances.</p>
                    </div>
                </div>
            )
        }

        if (cancel_policy === 'refundable' && cancellation_policies?.length > 0) {
            const sortedPolicies = [...cancellation_policies].sort(
                (a, b) => b.time_duration - a.time_duration
            )

            return (
                <div>
                    <div className="policy-alert success d-flex gap-2 mb-2">
                        <IoCheckmarkCircle size={22} className="mt-1 flex-shrink-0" />
                        <div>
                            <h6>Refundable Booking</h6>
                            <p className="mb-0 small">You can cancel according to the policy below.</p>
                        </div>
                    </div>
                    {sortedPolicies.map((policy, index) => {
                        const displayValue = policy.display_duration ?? policy.time_duration
                        const displayUnit = policy.display_unit || policy.duration_type
                        const timeText =
                            displayValue != null && displayValue !== '' && displayUnit
                                ? `${displayValue} ${displayUnit}`
                                : policy.time_duration >= 24
                                    ? `${policy.time_duration / 24} day${policy.time_duration / 24 > 1 ? 's' : ''}`
                                    : `${policy.time_duration} hour${policy.time_duration > 1 ? 's' : ''}`
                        const isPercentage = policy.type === 'percentage'
                        return (
                            <div key={index} className="small mb-2 d-flex gap-2">
                                <IoTimeOutline size={16} className="mt-1 flex-shrink-0" />
                                <div>
                                    <strong>{timeText} before departure</strong>
                                    <div className="text-muted">
                                        {isPercentage
                                            ? `${policy.value}% cancellation charge applies.`
                                            : (
                                                <>
                                                    Cancellation fee:{' '}
                                                    <PriceDisplay
                                                        price={policy.value}
                                                        currency={packageDetail?.currency_code}
                                                    />
                                                </>
                                            )}
                                    </div>
                                </div>
                            </div>
                        )
                    })}
                    <div className="policy-alert d-flex gap-2" style={{ background: '#fff9e6', color: '#7a5c00' }}>
                        <IoInformation size={18} className="mt-1 flex-shrink-0" />
                        <p className="small mb-0">
                            <strong>Important:</strong> Cancellation must be made before the stated time.
                        </p>
                    </div>
                </div>
            )
        }

        return (
            <div className="policy-alert success d-flex gap-2">
                <IoCheckmarkCircle size={22} className="mt-1 flex-shrink-0" />
                <div>
                    <h6>Free Cancellation</h6>
                    <p className="mb-0 small">This booking can be cancelled free of charge.</p>
                </div>
            </div>
        )
    }

    const summaryCard = (
        <aside className={styles.card}>
            <p className={styles.cardEyebrow}>Your umrah journey</p>
            <h2 className={styles.cardTitle}>{packageDetail?.title || 'Package booking'}</h2>
            <p className={styles.cardMeta}>
                {[
                    packageDetail?.star_rating ? `${packageDetail.star_rating}-star package` : null,
                    packageDetail?.departure_airport || packageDetail?.departure
                        ? `Departure: ${packageDetail?.departure_airport || packageDetail?.departure}`
                        : null,
                ]
                    .filter(Boolean)
                    .join(' · ') || 'Package details'}
            </p>

            <div className={styles.chips}>
                {dateRange && <span className={styles.chip}>{dateRange}</span>}
                {nights != null && nights >= 0 && (
                    <span className={styles.chip}>
                        {nights} night{nights !== 1 ? 's' : ''}
                    </span>
                )}
            </div>

            <hr className={styles.divider} />

            <div className={styles.sectionHead}>
                <h3 className={styles.sectionLabel}>Rooms & guests</h3>
                <Link href={editHref} className={styles.editLink}>
                    Edit
                </Link>
            </div>

            {expandedRooms
                .filter((room) => room.adultsInRoom > 0 || room.childrenInRoom > 0 || room.infantsInRoom > 0)
                .map((room, index) => {
                    const adultPrice = Number(room.sale_per_person || 0)
                    const childPrice = Number(room.child_sale_per_person || 0)
                    const infantPrice = Number(room.infant_sale_per_person || 0)
                    const roomTotal =
                        adultPrice * room.adultsInRoom +
                        childPrice * room.childrenInRoom +
                        infantPrice * room.infantsInRoom
                    const priceHints = []
                    if (room.adultsInRoom > 0) {
                        priceHints.push(
                            `${room.adultsInRoom} × adult`
                        )
                    }
                    if (room.childrenInRoom > 0) {
                        priceHints.push(
                            `${room.childrenInRoom} × child`
                        )
                    }
                    if (room.infantsInRoom > 0) {
                        priceHints.push(
                            `${room.infantsInRoom} × infant`
                        )
                    }
                    return (
                        <div className={styles.roomRow} key={`${room._id || room.type}-${index}`}>
                            <div>
                                <p className={styles.roomName}>
                                    Room {room.roomIndex} · {formatRoomLabel(room.type)}
                                </p>
                                <p className={styles.roomGuests}>{guestPartsForRoom(room)}</p>
                                {priceHints.length > 0 && (
                                    <span className={styles.roomPriceHint}>
                                        {priceHints.join(' · ')}
                                    </span>
                                )}
                            </div>
                            <div className={styles.roomPrice}>
                                <PriceDisplay price={roomTotal} currency={packageDetail?.currency_code} />
                            </div>
                        </div>
                    )
                })}

            {withoutBedTotal > 0 && (
                <div className={styles.roomRow}>
                    <div>
                        <p className={styles.roomName}>Without bed</p>
                    </div>
                    <div className={styles.roomPrice}>
                        <PriceDisplay price={withoutBedTotal} currency={packageDetail?.currency_code} />
                    </div>
                </div>
            )}

            {selectedServices.length > 0 && (
                <>
                    <hr className={styles.divider} />
                    {selectedServices.map((service) => (
                        <div className={styles.roomRow} key={service.id}>
                            <div>
                                <p className={styles.roomName}>
                                    {service.name} × {service.quantity}
                                </p>
                            </div>
                            <div className={styles.roomPrice}>
                                <PriceDisplay
                                    price={service.total}
                                    currency={packageDetail?.currency_code}
                                />
                            </div>
                        </div>
                    ))}
                </>
            )}

            <hr className={styles.divider} />
            <div className={styles.totalRow}>
                <span className={styles.totalLabel}>Package total</span>
                <span className={styles.totalValue}>
                    <PriceDisplay price={grandTotal} currency={packageDetail?.currency_code} />
                </span>
            </div>
            <p className={styles.totalHint}>
                {totalRoomsCount} room{totalRoomsCount !== 1 ? 's' : ''} · {totalGuests} traveller
                {totalGuests !== 1 ? 's' : ''}
            </p>
            <p className={styles.totalHint}>VAT and tax included</p>
        </aside>
    )

    return (
        <div className={styles.page}>
            <div className={styles.shell}>
                {checkoutStep === 'details' && (
                    <>
                        <p className={styles.eyebrow}>One step closer</p>
                        <h1 className={styles.title}>Let&apos;s get to know your group.</h1>
                        <p className={styles.subtitle}>
                            Add your contact and traveller details. You&apos;ll review everything
                            before payment.
                        </p>
                    </>
                )}

                <div
                    className={`${styles.layout} ${
                        checkoutStep === 'review' ? styles.layoutPayment : ''
                    }`}
                >
                    <div className={styles.main}>
                        {checkoutStep === 'details' && (
                            <div className="d-lg-none">{summaryCard}</div>
                        )}
                        <GuestForm
                            packageDetail={packageDetail}
                            servicesTotal={servicesTotal}
                            selectedServices={selectedServices}
                            expandedRooms={expandedRooms}
                            withoutBedTotal={withoutBedTotal}
                            onStepChange={handleStepChange}
                        />
                    </div>

                    {checkoutStep === 'details' && (
                        <div className={styles.aside}>
                            <div className="d-none d-lg-block">{summaryCard}</div>

                            {packageDetail?.additional_services?.length > 0 && (
                                <div className={styles.card}>
                                    <h3 className={styles.sectionLabel}>Additional services</h3>
                                    <p className={styles.cardMeta}>Optional add-ons for your journey.</p>
                                    {packageDetail.additional_services.map((service, index) => {
                                        const selected = selectedServices.find(
                                            (s) => s.id === service.id
                                        )
                                        return (
                                            <div
                                                key={service.id || index}
                                                className={styles.serviceRow}
                                            >
                                                <div>
                                                    <label className="d-flex align-items-center gap-2 mb-0">
                                                        <input
                                                            type="checkbox"
                                                            checked={Boolean(selected)}
                                                            onChange={() =>
                                                                handleServiceToggle(service)
                                                            }
                                                        />
                                                        <span className={styles.roomName}>
                                                            {service?.name}
                                                        </span>
                                                    </label>
                                                    <span className={styles.roomPriceHint}>
                                                        <PriceDisplay
                                                            price={service.price}
                                                            currency={packageDetail?.currency_code}
                                                        />{' '}
                                                        per unit
                                                    </span>
                                                </div>
                                                {selected && (
                                                    <div className={styles.qtyStepper}>
                                                        <button
                                                            type="button"
                                                            className={styles.qtyBtn}
                                                            onClick={() =>
                                                                handleQuantityChange(
                                                                    service.id,
                                                                    'minus'
                                                                )
                                                            }
                                                        >
                                                            −
                                                        </button>
                                                        <span className={styles.qtyValue}>
                                                            {selected.quantity}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            className={styles.qtyBtn}
                                                            disabled={
                                                                maxPax > 0 &&
                                                                selected.quantity >= maxPax
                                                            }
                                                            onClick={() =>
                                                                handleQuantityChange(
                                                                    service.id,
                                                                    'plus'
                                                                )
                                                            }
                                                        >
                                                            +
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        )
                                    })}
                                </div>
                            )}

                            {packageDetail?.cancellation_policy && (
                                <div className={styles.card}>
                                    <h3 className={styles.sectionLabel}>Cancellation policy</h3>
                                    <div className="mt-2">{renderCancellationPolicy()}</div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
