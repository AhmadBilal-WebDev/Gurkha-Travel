import React from 'react'
import { FaPlaneDeparture, FaRegStar, FaStar, FaStarHalfAlt, FaUser } from "react-icons/fa";
import Image from "next/image";
import { FaArrowRight, FaArrowRightLong } from "react-icons/fa6";
import Link from "next/link";
import moment from 'moment';
import PriceDisplay from '../Currency/PriceDisplay';
import { IoCallOutline } from "react-icons/io5";
import styles from './PackageCard.module.css';

export default function PackageCard({ packageList }) {
    const renderStars = (rating) => {
        const r = Number(rating) || 0;
        const full = Math.floor(r);
        const half = r - full >= 0.5;
        return Array.from({ length: 5 }).map((_, i) => {
            if (i < full) return <FaStar size={14} key={i} />;
            if (i === full && half) return <FaStarHalfAlt size={14} key={i} />;
            return <FaRegStar size={14} key={i} />;
        });
    };

    return (
        <div>
            {packageList.map((item, index) => {
                const validPrices = item?.price_Details?.filter(p => p.type !== "without_beds");

                const minPrice = validPrices?.reduce(
                    (min, p) => (Number(p.sale_per_person) < min ? Number(p.sale_per_person) : min),
                    validPrices?.[0]?.sale_per_person
                );
                const nights = moment(item.end_date).diff(moment(item.start_date), "days");
                const packageHref = `/${item.category.slug}/${item.slug}`;

                return (
                    <div className="mb-4" key={index}>
                        <article className={styles.card}>
                            <div className={styles.media}>
                                <Link href={packageHref} className={styles.mediaLink}>
                                    <Image
                                        src={item?.featured_image}
                                        fill
                                        sizes="(max-width: 768px) 100vw, 220px"
                                        className={styles.mediaImage}
                                        alt={item.title}
                                    />
                                </Link>
                                <span className={styles.nightsBadge}>
                                    {nights} Night{Number(nights) > 1 ? "s" : ""}
                                </span>
                            </div>

                            <div className={styles.body}>
                                <Link className={styles.titleLink} href={packageHref}>
                                    <h3 className={styles.title}>{item.title}</h3>
                                </Link>

                                {item.description_text && (
                                    <p className={styles.description}>{item.description_text}</p>
                                )}

                                <div className={styles.metaList}>
                                    {(item?.flights && item?.flights.length > 0) && (
                                        <p className={styles.metaItem}>
                                            <FaPlaneDeparture size={14} />
                                            <span>Departure: {item?.flights[0]?.stops[0]?.departure_from}</span>
                                        </p>
                                    )}
                                    <p className={styles.metaItem}>
                                        <FaUser size={13} />
                                        <span>Pax: {item?.pax}</span>
                                    </p>
                                </div>

                                <div className={styles.metaRow}>
                                    <span className={styles.stars} aria-label={`${item?.star_rating || 0} star rating`}>
                                        {renderStars(item?.star_rating)}
                                    </span>
                                    <span className={styles.dates}>
                                        {moment(item.start_date).format('DD-MM-YYYY')}
                                        <FaArrowRightLong />
                                        {moment(item.end_date).format('DD-MM-YYYY')}
                                    </span>
                                </div>
                            </div>

                            <div className={styles.aside}>
                                <div className={styles.priceBlock}>
                                    <span className={styles.priceFrom}>From</span>
                                    <p className={styles.price}>
                                        <PriceDisplay price={Number(minPrice)} currency={item?.currency_code} />
                                        <span className={styles.priceUnit}>PP</span>
                                    </p>
                                    <span className={styles.vatNote}>Inclusive of VAT and Taxes</span>
                                </div>

                                <div className={styles.actions}>
                                    <Link href="tel:01217772522" className={styles.callBtn}>
                                        <IoCallOutline size={16} />
                                        Call Now
                                    </Link>
                                    <Link href={packageHref} className={styles.bookBtn}>
                                        Book Now
                                        <FaArrowRight size={13} />
                                    </Link>
                                </div>
                            </div>
                        </article>
                    </div>
                )
            })}
        </div>
    )
}
