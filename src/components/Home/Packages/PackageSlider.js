"use client";
import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation, Pagination } from "swiper/modules";
import "swiper/css/pagination";
import Image from "next/image";
import Link from "next/link";
import moment from "moment";
import { BsWhatsapp } from "react-icons/bs";
import { FaArrowLeft, FaArrowRight, FaStar, FaStarHalfAlt, FaRegStar } from "react-icons/fa";
import { RiHotelLine, RiPlaneFill } from "react-icons/ri";
import { GiPassport } from "react-icons/gi";
import { IoCarOutline, IoWarning } from "react-icons/io5";
import PriceDisplay from "@/components/Currency/PriceDisplay";
import s from "./PackageSlider.module.css";

export default function PackageSlider({ packages }) {
    const [packagesList, setPackagesList] = useState(packages);
    const [canGoPrev, setCanGoPrev] = useState(false);
    const [canGoNext, setCanGoNext] = useState(false);
    const swiperRef = useRef(null);
    const navId = useId().replace(/:/g, "");
    const prevClass = `custom-prevh-${navId}`;
    const nextClass = `custom-nexth-${navId}`;

    useEffect(() => {
        setPackagesList(packages);
    }, [packages]);

    const syncNavState = useCallback((swiper) => {
        if (!swiper) return;
        // No overflow / all slides fit on screen → disable both arrows
        if (swiper.isLocked || (!swiper.allowSlideNext && !swiper.allowSlidePrev)) {
            setCanGoPrev(false);
            setCanGoNext(false);
            return;
        }
        // Loop mode: both directions stay available while unlocked
        if (swiper.params?.loop) {
            setCanGoPrev(true);
            setCanGoNext(true);
            return;
        }
        setCanGoPrev(!swiper.isBeginning);
        setCanGoNext(!swiper.isEnd);
    }, []);

    useEffect(() => {
        const swiper = swiperRef.current;
        if (!swiper) return;
        // Recalculate after package list / category change
        requestAnimationFrame(() => {
            swiper.update();
            syncNavState(swiper);
        });
    }, [packagesList, syncNavState]);

    const getLowestPrice = (priceDetails) => {
        if (!priceDetails || priceDetails.length === 0) return null;
        const filteredPrices = priceDetails.filter(p => p.type?.toLowerCase() !== "without_beds");
        if (filteredPrices.length === 0) return null;
        const sortedPrices = filteredPrices.sort((a, b) => Number(a.sale_per_person) - Number(b.sale_per_person));
        const lowestPrice = sortedPrices[0];
        return lowestPrice.sale_per_person;
    };

    const renderStars = (rating) => {
        const r = Number(rating) || 0;
        const full = Math.floor(r);
        const half = r - full >= 0.5;
        return Array.from({ length: 5 }).map((_, i) => {
            if (i < full) return <FaStar key={i} />;
            if (i === full && half) return <FaStarHalfAlt key={i} />;
            return <FaRegStar key={i} />;
        });
    };

    if (!packagesList?.length) return null;

    const canLoop = packagesList.length > 3;

    return (
        <div className={s.sliderWrap}>
            {/* Navigation */}
            <div className={s.controls}>
                <button
                    type="button"
                    className={`${s.navBtn} ${prevClass}`}
                    aria-label="Previous"
                    disabled={!canGoPrev}
                    aria-disabled={!canGoPrev}
                >
                    <FaArrowLeft />
                </button>
                <button
                    type="button"
                    className={`${s.navBtn} ${nextClass}`}
                    aria-label="Next"
                    disabled={!canGoNext}
                    aria-disabled={!canGoNext}
                >
                    <FaArrowRight />
                </button>
            </div>

            <Swiper
                className={s.packageSwiper}
                modules={[Pagination, Navigation]}
                spaceBetween={24}
                slidesPerView={1}
                slidesPerGroup={1}
                loop={canLoop}
                watchOverflow
                observer
                observeParents
                navigation={{ nextEl: `.${nextClass}`, prevEl: `.${prevClass}` }}
                pagination={{ clickable: true }}
                breakpoints={{
                    320: { slidesPerView: 1, slidesPerGroup: 1 },
                    640: { slidesPerView: 2, slidesPerGroup: 2 },
                    992: { slidesPerView: 3, slidesPerGroup: 3 },
                }}
                onSwiper={(swiper) => {
                    swiperRef.current = swiper;
                    syncNavState(swiper);
                }}
                onSlideChange={syncNavState}
                onResize={syncNavState}
                onBreakpoint={syncNavState}
                onLock={syncNavState}
                onUnlock={syncNavState}
            >
                {packagesList.map((item, index) => {
                    const nights = moment(item.end_date).diff(moment(item.start_date), "days");
                    const lowestPrice = getLowestPrice(item?.price_Details);
                    const roomTypes = item?.price_Details?.filter(p => p.type?.toLowerCase() !== "without_beds") ?? [];
                    const flight = item?.flights.length > 0 ? item?.flights[0]?.stops[0] : {};
                    return (
                        <SwiperSlide key={index}>
                            <div className={`${s.card}`}>

                                {/* ── Image ── */}
                                <div className={s.imgWrap}>
                                    <Image
                                        fill
                                        src={item.featured_image}
                                        alt={item.title}
                                        className={s.cardImg}
                                        quality={50}
                                        sizes="(max-width: 640px) 100vw, (max-width: 992px) 50vw, 33vw"
                                    />
                                    <div className={s.imgGradient} />
                                    <span className={s.limitedBadge}>Limited Seats</span>

                                    {/* City chips at bottom of image */}
                                    {item.hotels?.length > 0 && (
                                        <div className={s.imgFooter}>
                                            {item.hotels.map((h, hi) => {
                                                const n = moment(h.hotel.booked_to).diff(moment(h.hotel.booked_from), "days");
                                                return (
                                                    <span key={hi} className={s.cityChip}>
                                                        {n}N · {h.hotel.city}
                                                    </span>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>

                                {/* ── Body ── */}
                                <div className={s.body}>

                                    {/* Stars */}
                                    <div className={s.stars}>
                                        {renderStars(item?.star_rating)}
                                    </div>

                                    {/* Title */}
                                    <h5 className={s.title}>{item.title}</h5>

                                    <hr className={s.divider} />

                                    {/* Price */}
                                    {lowestPrice && (
                                        <div className={s.priceRow}>
                                            <span className={s.priceFrom}>From</span>
                                            <span className={s.priceValue}>
                                                <PriceDisplay price={lowestPrice} currency={item?.currency_code} />
                                            </span>
                                            <span className={s.pricePer}>/ person</span>
                                        </div>
                                    )}

                                    {/* Dates */}
                                    <div className={s.dateRow}>
                                        {moment(item.start_date).format("D MMM")} &ndash; {moment(item.end_date).format("D MMM YYYY")}
                                        &nbsp;&bull;&nbsp;
                                        {nights} Night{nights !== 1 ? "s" : ""}
                                    </div>
                                    {item?.flights?.length > 0 && (
                                        <div className={s.departureRow} title={`Departure: ${flight?.departure_from}`}>
                                            Departure: {flight?.departure_from}
                                        </div>
                                    )}
                                    {/* Room-type pills */}
                                    {roomTypes.length > 0 && (
                                        <div className={s.roomTypes}>
                                            {roomTypes.map((price, pi) => (
                                                <span key={pi} className={s.roomPill}>
                                                    {price.type}
                                                    <span className={s.roomPillPrice}>
                                                        <PriceDisplay price={price.sale_per_person} currency={item?.currency_code} />
                                                    </span>
                                                </span>
                                            ))}
                                        </div>
                                    )}

                                    {/* Inclusions */}
                                    <div className={s.inclusions}>
                                        <div className={s.inclusion}><GiPassport size={27} /> Visa</div>
                                        <div className={s.inclusion}><RiPlaneFill size={27} /> Flight</div>
                                        <div className={s.inclusion}><IoCarOutline size={27} /> Transfer</div>
                                        <div className={s.inclusion}><RiHotelLine size={27} /> Hotel</div>
                                    </div>

                                    {/* Seats warning */}
                                    {item?.pax && (
                                        <div className={s.seatsWarn}>
                                            <IoWarning /> Only {item.pax} seats left at this price!
                                        </div>
                                    )}
                                </div>

                                {/* ── CTA Footer ── */}
                                <div className={s.footer}>
                                    <a
                                        href={`https://wa.me/+447309803307?text=I'm%20interested%20in%20the%20package:%20${encodeURIComponent(item.title)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={s.btnWa}
                                    >
                                        <BsWhatsapp /> WhatsApp
                                    </a>
                                    <Link href={`/${item?.category?.slug}/${item.slug}`} className={s.btnView}>
                                        View Package <FaArrowRight style={{ fontSize: "0.7rem" }} />
                                    </Link>
                                </div>
                            </div>
                        </SwiperSlide>
                    );
                })}
            </Swiper>
        </div>
    );
}
