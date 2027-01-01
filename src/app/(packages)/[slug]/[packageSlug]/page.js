'use client';
import Link from 'next/link';
import React, { useState, useEffect, use, useMemo, useRef } from 'react';
import { BiPhone } from 'react-icons/bi';
import { FaBus, FaHotel, FaMapMarkedAlt, FaPlane, FaRegStar, FaStar, FaStarHalfAlt, FaWhatsapp } from 'react-icons/fa';
import { GiPassport } from 'react-icons/gi';
import { IoArrowBack } from 'react-icons/io5';
import moment from 'moment';
import Image from 'next/image';
import Lightbox from 'yet-another-react-lightbox';
import 'yet-another-react-lightbox/styles.css';
import PackageDetailFaqs from '@/components/Package/Detail/PackageDetailFaqs';
import PackageDetailIteniry from '@/components/Package/Detail/PackageDetailIteniry';
import PriceDisplay from '@/components/Currency/PriceDisplay';
import PackageHotelDetail from '@/components/Package/Detail/PackageHotelDetail';
import PackageFlightDetail from '@/components/Package/Detail/PackageFlightDetail';
import { usePackageStore } from '@/components/Store/PackageStore';
import PackageBookingSteps from '@/components/Package/PackageBookingSteps';
import styles from './PackageDetail.module.css';

const formatTripType = (type) => {
    const labels = {
        'one-way': 'One Way',
        return: 'Return',
        'all-round': 'All Round',
    };
    return labels[type] || type;
};

const formatRoomLabel = (type) => {
    if (!type) return '';
    if (type === 'without_beds') return 'Without Bed';
    const label = String(type).replace(/_/g, ' ');
    return label.charAt(0).toUpperCase() + label.slice(1);
};

const stripHtml = (html = '') =>
    String(html)
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

const htmlToList = (html, text) => {
    if (!html && !text) return [];
    const liMatches = String(html || '').match(/<li[^>]*>([\s\S]*?)<\/li>/gi);
    if (liMatches?.length) {
        return liMatches.map((li) => stripHtml(li)).filter(Boolean);
    }
    const plain = text || stripHtml(html);
    if (!plain) return [];
    const parts = plain
        .split(/\n+|•|·/)
        .map((p) => p.trim())
        .filter((p) => p.length > 2);
    return parts.length > 1 ? parts : [plain];
};

const getTransferLocations = (transfer) =>
    transfer?.locations || transfer?.items?.data?.locations || [];

const getTransferPickupTimes = (transfer) =>
    transfer?.items?.data?.pickup_times || transfer?.pickup_times || [];

const formatCancelWindow = (policy) => {
    const value = policy?.display_duration ?? policy?.time_duration;
    const unit = policy?.display_unit || policy?.duration_type;
    if (value == null || value === '' || !unit) return null;
    return `${value} ${unit}`;
};

const isGenericCancelText = (text = '') =>
    /^(refundable|non[-\s]?refundable|cancellation policy)$/i.test(String(text).trim());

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

export default function page({ params }) {
    const { packageSlug: slug } = use(params);
    const [PackageDetail, setPackageDetail] = useState({});
    const [PriceDetail, setPriceDetail] = useState([]);
    const [loading, setLoading] = useState(true);
    const [currentURL, setCurrentURL] = useState('');
    const [selectedRoomType, setSelectedRoomType] = useState(null);
    const [activeSection, setActiveSection] = useState('overview');
    const [galleryOpen, setGalleryOpen] = useState(false);
    const [cancelDetailsOpen, setCancelDetailsOpen] = useState(false);
    const [overviewExpanded, setOverviewExpanded] = useState(false);
    const [overviewCanExpand, setOverviewCanExpand] = useState(false);
    const { setSelectedPackage } = usePackageStore();
    const navObserverRef = useRef(null);
    const cancelDetailsRef = useRef(null);
    const overviewDescRef = useRef(null);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            setCurrentURL(window.location.href);
        }
    }, []);

    useEffect(() => {
        const fetchPackageData = async () => {
            try {
                setLoading(true);
                const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/packages/${slug}`, {
                    cache: 'no-store',
                    headers: { 'Content-Type': 'application/json' },
                });
                const response = await res.json();
                if (response.Success) {
                    const pkg = response?.Content?.package || {};
                    const prices = pkg?.price_Details || [];
                    setPackageDetail(pkg);
                    setPriceDetail(prices);
                    const rooms = prices.filter((p) => p.type !== 'without_beds');
                    const cheapest = [...rooms].sort(
                        (a, b) => Number(a.sale_per_person) - Number(b.sale_per_person)
                    )[0];
                    setSelectedRoomType(cheapest?.type || rooms[0]?.type || prices[0]?.type || null);
                }
            } catch (error) {
                console.error('Error fetching package:', error);
            } finally {
                setLoading(false);
            }
        };

        if (slug) fetchPackageData();
    }, [slug]);

    useEffect(() => {
        setOverviewExpanded(false);
    }, [slug, PackageDetail?.id]);

    useEffect(() => {
        const el = overviewDescRef.current;
        if (!el || loading) {
            setOverviewCanExpand(false);
            return undefined;
        }

        const checkOverflow = () => {
            if (overviewExpanded) {
                setOverviewCanExpand(true);
                return;
            }
            setOverviewCanExpand(el.scrollHeight > el.clientHeight + 2);
        };

        checkOverflow();
        window.addEventListener('resize', checkOverflow);
        return () => window.removeEventListener('resize', checkOverflow);
    }, [loading, overviewExpanded, PackageDetail?.description, PackageDetail?.description_text]);

    const roomPrices = useMemo(
        () => PriceDetail.filter((p) => p.type !== 'without_beds'),
        [PriceDetail]
    );

    const withoutBed = useMemo(
        () => PriceDetail.find((p) => p.type === 'without_beds'),
        [PriceDetail]
    );

    const selectedPrice = useMemo(
        () => PriceDetail.find((p) => p.type === selectedRoomType) || roomPrices[0],
        [PriceDetail, selectedRoomType, roomPrices]
    );

    const cities = useMemo(() => {
        const list = (PackageDetail?.hotels || [])
            .map((h) => h?.hotel?.city)
            .filter(Boolean);
        return [...new Set(list)];
    }, [PackageDetail?.hotels]);

    const nights = useMemo(() => {
        if (!PackageDetail?.start_date || !PackageDetail?.end_date) return null;
        return moment(PackageDetail.end_date).diff(moment(PackageDetail.start_date), 'days');
    }, [PackageDetail?.start_date, PackageDetail?.end_date]);

    const includedList = useMemo(
        () => htmlToList(PackageDetail?.included_items, PackageDetail?.included_items_text),
        [PackageDetail?.included_items, PackageDetail?.included_items_text]
    );

    const excludedList = useMemo(
        () => htmlToList(PackageDetail?.excluded_items, PackageDetail?.excluded_items_text),
        [PackageDetail?.excluded_items, PackageDetail?.excluded_items_text]
    );

    const transferJourneys = useMemo(() => {
        const transfers = PackageDetail?.transfers || [];
        const journeys = [];
        transfers.forEach((transfer) => {
            const locations = getTransferLocations(transfer);
            const times = getTransferPickupTimes(transfer);
            locations.forEach((loc, i) => {
                journeys.push({
                    transfer,
                    location: loc,
                    pickupTime: times[i]?.outbound || times[i]?.inbound || null,
                    index: journeys.length + 1,
                });
            });
        });
        return journeys;
    }, [PackageDetail?.transfers]);

    const navItems = useMemo(() => {
        const items = [{ id: 'overview', label: 'Overview' }];
        if (PackageDetail?.hotels?.length) items.push({ id: 'hotels', label: 'Hotels' });
        if (PackageDetail?.flights?.length) items.push({ id: 'flights', label: 'Flights' });
        if (transferJourneys.length) items.push({ id: 'transfers', label: 'Transfers' });
        if (PackageDetail?.itineraries?.length) items.push({ id: 'itinerary', label: 'Itinerary' });
        items.push({ id: 'details', label: 'Details' });
        if (PackageDetail?.faqs?.length) items.push({ id: 'faqs', label: 'FAQs' });
        return items;
    }, [PackageDetail, transferJourneys.length]);

    useEffect(() => {
        if (loading || !PackageDetail?.id) return undefined;

        const sectionIds = navItems.map((n) => n.id);
        const elements = sectionIds
            .map((id) => document.getElementById(id))
            .filter(Boolean);

        if (!elements.length) return undefined;

        if (navObserverRef.current) navObserverRef.current.disconnect();

        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        setActiveSection(entry.target.id);
                    }
                }
            },
            { rootMargin: '-12% 0px -65% 0px', threshold: 0 }
        );

        elements.forEach((el) => observer.observe(el));
        navObserverRef.current = observer;

        return () => observer.disconnect();
    }, [loading, PackageDetail?.id, navItems]);

    if (loading) {
        return (
            <div className={`package-Detail ${styles.pageWrapper}`}>
                <PackageBookingSteps current={2} band />
                <div className={styles.loadingWrap}>
                    <div className="spinner-border text-success" role="status">
                        <span className="visually-hidden">Loading...</span>
                    </div>
                </div>
            </div>
        );
    }

    if (!PackageDetail || Object.keys(PackageDetail).length === 0) {
        return (
            <div className={styles.emptyState}>
                <h2>Package not found</h2>
                <p>Please go back and choose another package.</p>
                <Link href="/umrah-packages" className={styles.btn} style={{ marginTop: 16 }}>
                    Browse packages
                </Link>
            </div>
        );
    }

    const waMsg = encodeURIComponent(`Hello! I want to inquire about this package: ${currentURL}`);
    const waLink = `https://wa.me/+447309803307?text=${waMsg}`;
    const heroImage =
        PackageDetail?.gallery_images?.[0] ||
        PackageDetail?.featured_image ||
        PackageDetail?.hotels?.[0]?.hotel?.featured_image;
    const gallerySlides = (
        PackageDetail?.gallery_images?.length
            ? PackageDetail.gallery_images
            : heroImage
              ? [heroImage]
              : []
    ).map((src) => ({ src }));

    const dateRange =
        PackageDetail?.start_date && PackageDetail?.end_date
            ? `${moment(PackageDetail.start_date).format('DD MMM')} – ${moment(PackageDetail.end_date).format('DD MMM YYYY')}`
            : '';

    const bookHref = `/${PackageDetail?.category?.slug}/${PackageDetail?.slug}/selection`;
    const listingDate = PackageDetail?.start_date
        ? moment(PackageDetail.start_date).format('YYYY-MM-DD')
        : '';
    const backHref = PackageDetail?.category?.slug
        ? `/${PackageDetail.category.slug}${listingDate ? `?date=${listingDate}` : ''}`
        : '/umrah-packages';
    const galleryImages = (
        PackageDetail?.gallery_images?.length
            ? PackageDetail.gallery_images
            : heroImage
              ? [heroImage]
              : []
    ).filter(Boolean);
    const starRating = Number(
        PackageDetail?.star_rating ||
        PackageDetail?.hotels?.[0]?.hotel?.star_rating ||
        0
    );
    const departureFrom =
        PackageDetail?.flights?.[0]?.stops?.[0]?.departure_from ||
        PackageDetail?.departure_from ||
        '';
    const destinationLabel = cities.length ? cities.join(' & ') : (PackageDetail?.category?.name || 'Package');

    const handleBook = () => {
        setSelectedPackage(PackageDetail);
    };

    const showCancellationDetails = (e) => {
        e?.preventDefault?.();
        setCancelDetailsOpen(true);
        setActiveSection('details');
        requestAnimationFrame(() => {
            const el = document.getElementById('cancellation-policy');
            el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            if (cancelDetailsRef.current) {
                cancelDetailsRef.current.open = true;
            }
        });
    };

    const cancelPolicy = PackageDetail?.cancellation_policy;
    const isRefundable = cancelPolicy?.cancel_policy === 'refundable';
    const cancelRules = cancelPolicy?.cancellation_policies || [];

    return (
        <div className={`package-Detail ${styles.pageWrapper}`}>
            <PackageBookingSteps current={2} band />

            <div className={styles.detailTop}>
                <div className={styles.shell}>
                    <Link href={backHref} className={styles.backLink}>
                        <IoArrowBack aria-hidden="true" />
                        Back to packages
                    </Link>

                    <div className={styles.heroCard}>
                        <div className={styles.heroInfo}>
                            <div className={styles.heroEyebrow}>
                                <span aria-hidden="true">✦</span>
                                Your journey begins here
                            </div>
                            {PackageDetail?.category?.name && (
                                <div className={styles.heroCategory}>{PackageDetail.category.name}</div>
                            )}
                            <h1 className={styles.heroTitle}>{PackageDetail?.title}</h1>
                            <p className={styles.heroPlace}>{destinationLabel}</p>
                            <div className={styles.heroPills}>
                                {nights != null && (
                                    <span className={styles.heroPill}>
                                        {nights}N {cities[0] || destinationLabel}
                                    </span>
                                )}
                            </div>
                            {starRating > 0 && (
                                <div className={styles.heroStars}>
                                    <span className={styles.heroStarIcons} aria-label={`${starRating} star rating`}>
                                        {renderStars(starRating)}
                                    </span>
                                    <span>{starRating}-star hotels</span>
                                </div>
                            )}
                            <div className={styles.heroMeta}>
                                <div>
                                    <span>Departure</span>
                                    <b>
                                        {PackageDetail?.start_date
                                            ? moment(PackageDetail.start_date).format('D MMM YYYY')
                                            : '—'}
                                    </b>
                                </div>
                                <div>
                                    <span>Return</span>
                                    <b>
                                        {PackageDetail?.end_date
                                            ? moment(PackageDetail.end_date).format('D MMM YYYY')
                                            : '—'}
                                    </b>
                                </div>
                                <div>
                                    <span>Duration</span>
                                    <b>{nights != null ? `${nights} night${nights === 1 ? '' : 's'}` : '—'}</b>
                                </div>
                                <div>
                                    <span>From</span>
                                    <b>{departureFrom || '—'}</b>
                                </div>
                            </div>
                        </div>

                        <div className={`${styles.heroGallery} ${galleryImages.length < 2 ? styles.heroGallerySingle : ''}`}>
                            {galleryImages[0] && (
                                <button
                                    type="button"
                                    className={styles.heroGalleryMain}
                                    onClick={() => setGalleryOpen(true)}
                                    aria-label="View package photos"
                                >
                                    <Image
                                        src={galleryImages[0]}
                                        alt={PackageDetail?.title || 'Package'}
                                        fill
                                        priority
                                        sizes="(max-width: 850px) 100vw, 36vw"
                                        className={styles.heroImg}
                                    />
                                </button>
                            )}
                            {galleryImages.length > 1 && (
                                <div className={styles.heroGallerySide}>
                                    {galleryImages.slice(1, 3).map((src, index) => (
                                        <button
                                            type="button"
                                            key={`${src}-${index}`}
                                            className={styles.heroGalleryThumb}
                                            onClick={() => setGalleryOpen(true)}
                                            aria-label="View package photos"
                                        >
                                            <Image
                                                src={src}
                                                alt={`${PackageDetail?.title || 'Package'} photo ${index + 2}`}
                                                fill
                                                sizes="(max-width: 850px) 50vw, 18vw"
                                                className={styles.heroImg}
                                            />
                                        </button>
                                    ))}
                                </div>
                            )}
                            {gallerySlides.length > 0 && (
                                <button
                                    type="button"
                                    className={styles.heroGalleryBtn}
                                    onClick={() => setGalleryOpen(true)}
                                >
                                    View package photo{gallerySlides.length > 1 ? 's' : ''}
                                    <span className={styles.heroGalleryCount}>{gallerySlides.length}</span>
                                </button>
                            )}
                        </div>
                    </div>

                    <div className={styles.introExtras}>
                    {roomPrices.length > 0 && (
                        <div className={styles.roomBlock}>
                            <div className={styles.roomHeadingRow}>
                                <div>
                                    <div className={styles.roomEyebrow}>Room options</div>
                                    <div className={styles.roomHeading}>Choose your room</div>
                                </div>
                                {selectedRoomType && (
                                    <span className={styles.roomSelectedTag}>
                                        {formatRoomLabel(selectedRoomType)} selected
                                    </span>
                                )}
                            </div>
                            <div className={styles.roomOptions} role="radiogroup" aria-label="Choose your room">
                                {roomPrices.map((item) => (
                                    <label key={item.type} className={styles.room}>
                                        <input
                                            type="radio"
                                            name="room"
                                            value={item.type}
                                            checked={selectedRoomType === item.type}
                                            onChange={() => setSelectedRoomType(item.type)}
                                        />
                                        <span className={styles.roomSpan}>
                                            <span className={styles.roomName}>{formatRoomLabel(item.type)}</span>
                                            <b>
                                                <PriceDisplay
                                                    price={item.sale_per_person}
                                                    currency={PackageDetail?.currency_code}
                                                />
                                            </b>
                                            <small>
                                                {item.max_pax
                                                    ? `${item.max_pax} sharing · per person`
                                                    : 'per person'}
                                            </small>
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* {selectedPrice && (
                        <div className={styles.priceBlock}>
                            <div>
                                <span className={styles.priceHint}>From</span>
                                <strong>
                                    <PriceDisplay
                                        price={selectedPrice.sale_per_person}
                                        currency={PackageDetail?.currency_code}
                                    />
                                </strong>
                            </div>
                            <span className={styles.priceHint}>
                                per person · {formatRoomLabel(selectedPrice.type).toLowerCase()} sharing
                            </span>
                        </div>
                    )} */}

                    {(selectedPrice?.child_sale_per_person ||
                        selectedPrice?.infant_sale_per_person ||
                        withoutBed) && (
                        <div className={styles.childPrices}>
                            {selectedPrice?.child_sale_per_person != null && (
                                <div>
                                    <span>Child</span>
                                    <span>
                                        <PriceDisplay
                                            price={selectedPrice.child_sale_per_person}
                                            currency={PackageDetail?.currency_code}
                                        />
                                    </span>
                                </div>
                            )}
                            {selectedPrice?.infant_sale_per_person != null && (
                                <div>
                                    <span>Infant</span>
                                    <span>
                                        <PriceDisplay
                                            price={selectedPrice.infant_sale_per_person}
                                            currency={PackageDetail?.currency_code}
                                        />
                                    </span>
                                </div>
                            )}
                            {withoutBed && (
                                <div>
                                    <span>Without bed</span>
                                    <span>
                                        <PriceDisplay
                                            price={withoutBed.sale_per_person}
                                            currency={PackageDetail?.currency_code}
                                        />
                                    </span>
                                </div>
                            )}
                        </div>
                    )}

                    <div className={styles.benefits}>
                        <div>
                            <span className={styles.benefitsIcon}><FaPlane size={16} /></span>
                            Flights
                        </div>
                        <div>
                            <span className={styles.benefitsIcon}><FaHotel size={16} /></span>
                            Hotels
                        </div>
                        <div>
                            <span className={styles.benefitsIcon}><FaBus size={16} /></span>
                            Transfers
                        </div>
                        <div>
                            <span className={styles.benefitsIcon}><GiPassport size={16} /></span>
                            Visa
                        </div>
                    </div>
                    </div>
                </div>
            </div>

            {/* STICKY NAV */}
            <nav className={styles.nav} aria-label="Package sections">
                <div className={styles.navInner}>
                    {navItems.map((item) => (
                        <a
                            key={item.id}
                            href={`#${item.id}`}
                            className={`${styles.navLink} ${
                                activeSection === item.id ? styles.navLinkActive : ''
                            }`}
                            aria-current={activeSection === item.id ? 'location' : undefined}
                        >
                            {item.label}
                        </a>
                    ))}
                </div>
            </nav>

            {/* MAIN LAYOUT */}
            <div className={styles.layout}>
                <div>
                    {/* Overview */}
                    <section id="overview" className={styles.section}>
                        <div className={styles.overviewHead}>
                            <span className={styles.overviewHeadIcon} aria-hidden="true">i</span>
                            <h2 className={styles.overviewTitle}>Overview</h2>
                        </div>

                        {(PackageDetail?.description_text || PackageDetail?.description) && (
                            <div className={styles.overviewDescWrap}>
                                <div
                                    ref={overviewDescRef}
                                    className={`${styles.muted} ${styles.descHtml} ${styles.overviewDesc}${
                                        overviewExpanded ? '' : ` ${styles.overviewDescClamped}`
                                    }`}
                                    dangerouslySetInnerHTML={{
                                        __html:
                                            PackageDetail?.description ||
                                            `<p>${PackageDetail?.description_text || ''}</p>`,
                                    }}
                                />
                                {overviewCanExpand && (
                                    <button
                                        type="button"
                                        className={styles.overviewSeeMore}
                                        onClick={() => setOverviewExpanded((open) => !open)}
                                    >
                                        {overviewExpanded ? 'See less' : 'See more'}
                                    </button>
                                )}
                            </div>
                        )}

                        {/* <div className={styles.facts}>
                            <div>
                                Departure
                                <b>
                                    {PackageDetail?.start_date
                                        ? moment(PackageDetail.start_date).format('DD MMM YYYY')
                                        : '—'}
                                </b>
                            </div>
                            <div>
                                Return
                                <b>
                                    {PackageDetail?.end_date
                                        ? moment(PackageDetail.end_date).format('DD MMM YYYY')
                                        : '—'}
                                </b>
                            </div>
                            <div>
                                Duration
                                <b>{nights != null ? `${nights} night${nights === 1 ? '' : 's'}` : '—'}</b>
                            </div>
                        </div> */}

                        <div className={styles.includeCards}>
                            <div className={styles.includeCard}>
                                <span className={styles.includeCardIcon}><FaPlane size={18} /></span>
                                <strong>Flights</strong>
                                <span className={PackageDetail?.flights?.length ? styles.includeYes : styles.includeNo}>
                                    {PackageDetail?.flights?.length ? 'Included' : 'Not included'}
                                </span>
                            </div>
                            <div className={styles.includeCard}>
                                <span className={styles.includeCardIcon}><FaHotel size={18} /></span>
                                <strong>Hotels</strong>
                                <span className={PackageDetail?.hotels?.length ? styles.includeYes : styles.includeNo}>
                                    {PackageDetail?.hotels?.length ? 'Included' : 'Not included'}
                                </span>
                            </div>
                            <div className={styles.includeCard}>
                                <span className={styles.includeCardIcon}><FaBus size={18} /></span>
                                <strong>Transfers</strong>
                                <span className={transferJourneys.length ? styles.includeYes : styles.includeNo}>
                                    {transferJourneys.length ? 'Included' : 'Not included'}
                                </span>
                            </div>
                            <div className={styles.includeCard}>
                                <span className={styles.includeCardIcon}><FaMapMarkedAlt size={18} /></span>
                                <strong>Tours</strong>
                                <span className={PackageDetail?.itineraries?.length ? styles.includeYes : styles.includeNo}>
                                    {PackageDetail?.itineraries?.length ? 'Included' : 'Not included'}
                                </span>
                            </div>
                        </div>

                        <div className={styles.includeSplit}>
                            <div className={`${styles.includePanel} ${styles.includePanelYes}`}>
                                <h3>
                                    <span aria-hidden="true">✓</span>
                                    What&apos;s included
                                </h3>
                                {includedList.length > 0 ? (
                                    <ul className={styles.includeList}>
                                        {includedList.map((item, i) => (
                                            <li key={i}>{item}</li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className={`${styles.small} ${styles.muted}`}>
                                        Inclusions will be confirmed with your booking.
                                    </p>
                                )}
                                {PackageDetail?.hotels?.length > 0 && (
                                    <p className={`${styles.small} ${styles.muted} ${styles.includeNote}`}>
                                        Hotel meal plans are shown with each stay.
                                    </p>
                                )}
                            </div>

                            <div className={`${styles.includePanel} ${styles.includePanelNo}`}>
                                <h3>
                                    <span aria-hidden="true">✕</span>
                                    Not included
                                </h3>
                                {excludedList.length > 0 ? (
                                    <ul className={`${styles.includeList} ${styles.excludeList}`}>
                                        {excludedList.map((item, i) => (
                                            <li key={i}>{item}</li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className={`${styles.small} ${styles.muted}`}>
                                        Exclusions will be confirmed with your booking.
                                    </p>
                                )}
                            </div>
                        </div>
                    </section>

                    {/* Hotels */}
                    <PackageHotelDetail PackageDetail={PackageDetail} styles={styles} />

                    {/* Flights */}
                    <PackageFlightDetail PackageDetail={PackageDetail} styles={styles} />

                    {/* Transfers */}
                    {transferJourneys.length > 0 && (
                        <section id="transfers" className={styles.section}>
                            <div className={styles.sectionHead}>
                                <div>
                                    <div className={styles.eyebrow}>04 · ON THE GROUND</div>
                                    <h2 className={styles.sectionTitle}>Your transfers.</h2>
                                </div>
                                {PackageDetail?.transfers?.[0]?.vehicle && (
                                    <span className={styles.tag}>
                                        {PackageDetail.transfers[0].vehicle}
                                    </span>
                                )}
                            </div>
                            <p className={`${styles.small} ${styles.muted}`} style={{ marginBottom: 16 }}>
                                {transferJourneys.length} journey
                                {transferJourneys.length > 1 ? 's' : ''} listed
                                {PackageDetail?.transfers?.[0]?.trip_type
                                    ? ` · ${formatTripType(PackageDetail.transfers[0].trip_type)}`
                                    : ''}
                                {PackageDetail?.transfers?.[0]?.items?.data?.vehicle_capacity
                                    ? ` · Capacity ${PackageDetail.transfers[0].items.data.vehicle_capacity}`
                                    : ''}
                            </p>

                            <div className={styles.card}>
                                {transferJourneys.map((journey) => {
                                    const loc = journey.location;
                                    const title = `${loc?.pickup_title || loc?.pickup_city || 'Pickup'} → ${
                                        loc?.dropoff_title || loc?.dropoff_city || 'Drop-off'
                                    }`;
                                    return (
                                        <article key={journey.index} className={styles.transfer}>
                                            <span className={styles.number}>{journey.index}</span>
                                            <div>
                                                <h3>{title}</h3>
                                                <p className={`${styles.small} ${styles.muted}`}>
                                                    {[loc?.pickup_city, loc?.dropoff_city]
                                                        .filter(Boolean)
                                                        .join(' → ') || 'Transfer journey'}
                                                    {journey.pickupTime
                                                        ? ` · ${moment(journey.pickupTime).format('DD MMM YYYY · HH:mm')}`
                                                        : ''}
                                                </p>
                                                <div className={styles.transferMetaRow}>
                                                    {journey.transfer?.vehicle && (
                                                        <span className={styles.tag}>
                                                            {journey.transfer.vehicle}
                                                        </span>
                                                    )}
                                                    {journey.transfer?.trip_type && (
                                                        <span className={styles.tag}>
                                                            {formatTripType(journey.transfer.trip_type)}
                                                        </span>
                                                    )}
                                                </div>
                                                <details
                                                    className={`${styles.detailsBlock} ${styles.transferDetails}`}
                                                >
                                                    <summary>Journey details</summary>
                                                    <div className={styles.detailsBody}>
                                                        <div className={styles.timeline}>
                                                            <p>
                                                                <b>
                                                                    {loc?.pickup_title ||
                                                                        loc?.pickup_city ||
                                                                        'Pickup'}
                                                                </b>
                                                                {loc?.pickup_address}
                                                                {loc?.pickup_city
                                                                    ? ` · ${loc.pickup_city}`
                                                                    : ''}
                                                            </p>
                                                            <p style={{ paddingBottom: 0 }}>
                                                                <b>
                                                                    {loc?.dropoff_title ||
                                                                        loc?.dropoff_city ||
                                                                        'Drop-off'}
                                                                </b>
                                                                {loc?.dropoff_address}
                                                                {loc?.dropoff_city
                                                                    ? ` · ${loc.dropoff_city}`
                                                                    : ''}
                                                            </p>
                                                        </div>
                                                        {journey.pickupTime && (
                                                            <p style={{ marginTop: 10 }}>
                                                                Scheduled pickup:{' '}
                                                                {moment(journey.pickupTime).format(
                                                                    'DD MMM YYYY · HH:mm'
                                                                )}
                                                            </p>
                                                        )}
                                                    </div>
                                                </details>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        </section>
                    )}

                    {/* Itinerary */}
                    {!!PackageDetail?.itineraries?.length && (
                        <section id="itinerary" className={styles.section}>
                            <div className={styles.sectionHead}>
                                <div>
                                    <div className={styles.eyebrow}>ITINERARY</div>
                                    <h2 className={styles.sectionTitle}>Day by day.</h2>
                                </div>
                            </div>
                            <PackageDetailIteniry itinrList={PackageDetail.itineraries} />
                        </section>
                    )}

                    {/* Details: visa + cancellation */}
                    <section id="details" className={styles.section}>
                        <div className={styles.sectionHead}>
                            <div>
                                <div className={styles.eyebrow}>05 · BEFORE YOU BOOK</div>
                                <h2 className={styles.sectionTitle}>The important details.</h2>
                            </div>
                        </div>

                        <div className={`${styles.card} ${styles.pad} ${styles.stack}`}>
                            <div>
                                {!!PackageDetail?.visas?.length && (
                                    <span className={styles.tag}>Visa included</span>
                                )}
                                <h3 style={{ marginTop: 12 }}>Visa information</h3>
                                {PackageDetail?.visas?.length ? (
                                    PackageDetail.visas.map((visa, i) => (
                                        <p
                                            key={visa.id || i}
                                            className={`${styles.small} ${styles.muted}`}
                                            style={{ marginTop: 7 }}
                                        >
                                            <strong>{visa.visa_type || 'Visa'}</strong>
                                            {visa?.visa_country?.name
                                                ? ` · ${visa.visa_country.name}`
                                                : ''}
                                            {visa.visa_description ? ` — ${visa.visa_description}` : ''}
                                        </p>
                                    ))
                                ) : (
                                    <p className={`${styles.small} ${styles.muted}`} style={{ marginTop: 7 }}>
                                        Confirm visa requirements with our team before booking.
                                    </p>
                                )}
                            </div>

                            {!!PackageDetail?.visas?.length && (
                                <details className={styles.detailsBlock}>
                                    <summary>Visa requirements & eligibility</summary>
                                    <div className={styles.detailsBody}>
                                        Eligibility, passport validity, processing times and documents
                                        should be confirmed with Al Hijaz Tours. Visa type shown:{' '}
                                        {PackageDetail.visas.map((v) => v.visa_type).filter(Boolean).join(', ')}.
                                    </div>
                                </details>
                            )}

                            {cancelPolicy && (
                                <details
                                    id="cancellation-policy"
                                    ref={cancelDetailsRef}
                                    className={`${styles.detailsBlock} ${styles.cancelDetails}`}
                                    open={cancelDetailsOpen}
                                    onToggle={(e) => setCancelDetailsOpen(e.currentTarget.open)}
                                >
                                    <summary>Cancellation policy</summary>
                                    <div className={styles.detailsBody}>
                                        {isRefundable ? (
                                            <>
                                                <p style={{ marginBottom: 12 }}>
                                                    This package is <strong>refundable</strong>. You may
                                                    cancel before departure.
                                                </p>
                                                {cancelRules.length > 0 && (
                                                    <ul className={styles.cancelRuleList}>
                                                        {cancelRules.map((policy, i) => {
                                                            const windowLabel = formatCancelWindow(policy);
                                                            const charge =
                                                                policy.type === 'percentage' ? (
                                                                    <>
                                                                        <strong>{policy.value}%</strong> of
                                                                        the package price will be charged as
                                                                        a cancellation fee
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        a fixed cancellation fee of{' '}
                                                                        <strong>
                                                                            <PriceDisplay
                                                                                price={policy.value}
                                                                                currency={
                                                                                    PackageDetail?.currency_code
                                                                                }
                                                                            />
                                                                        </strong>{' '}
                                                                        will apply
                                                                    </>
                                                                );
                                                            return (
                                                                <li key={i}>
                                                                    {windowLabel ? (
                                                                        <>
                                                                            If you cancel within{' '}
                                                                            <strong>{windowLabel}</strong> of
                                                                            departure, {charge}.
                                                                        </>
                                                                    ) : (
                                                                        <>If you cancel, {charge}.</>
                                                                    )}
                                                                </li>
                                                            );
                                                        })}
                                                    </ul>
                                                )}
                                            </>
                                        ) : (
                                            <>
                                                <p style={{ marginBottom: 10 }}>
                                                    This package is <strong>non-refundable</strong>.
                                                </p>
                                                <p>
                                                    Once booked, cancellations are not eligible for a
                                                    refund. Please make sure the dates and room type are
                                                    correct before you complete your booking.
                                                </p>
                                            </>
                                        )}
                                       
                                    </div>
                                </details>
                            )}
                        </div>
                    </section>

                    {/* Support */}
                    <div className={styles.support}>
                        <div className={styles.eyebrow}>A little help, when you need it</div>
                        <h2 className={styles.supportTitle}>Let&apos;s plan your journey.</h2>
                        <p>Speak with the team about your room, travel plans or package details.</p>
                        <div className={styles.actions}>
                            <a target="_blank" rel="noreferrer" href={waLink} className={styles.btn}>
                                <FaWhatsapp size={15} /> WhatsApp us ↗
                            </a>
                            <a href="tel:01217772522" className={styles.btn}>
                                <BiPhone size={15} /> Call us ↗
                            </a>
                        </div>
                    </div>

                    {/* FAQs */}
                    {!!PackageDetail?.faqs?.length && (
                        <section id="faqs" className={styles.section} style={{ marginTop: 44 }}>
                            <PackageDetailFaqs faqsList={PackageDetail.faqs} />
                        </section>
                    )}
                </div>

                {/* ASIDE */}
                <aside className={styles.aside}>
                    <div className={`${styles.card} ${styles.asideCard}`}>
                        <div className={styles.eyebrow}>Your selected package</div>
                        <h3>{PackageDetail?.title}</h3>
                        <p className={`${styles.small} ${styles.muted}`}>
                            {[dateRange, cities.join(' & ')].filter(Boolean).join(' · ')}
                        </p>

                        {selectedPrice && (
                            <div className={styles.asidePrice}>
                                <strong>
                                    <PriceDisplay
                                        price={selectedPrice.sale_per_person}
                                        currency={PackageDetail?.currency_code}
                                    />
                                </strong>{' '}
                                <span className={`${styles.small} ${styles.muted}`}>/ person</span>
                            </div>
                        )}

                        {selectedRoomType && (
                            <span className={styles.tag}>
                                {formatRoomLabel(selectedRoomType)} sharing
                            </span>
                        )}

                        <Link href={bookHref} onClick={handleBook} className={styles.btn}>
                            Continue to selection →
                        </Link>

                        <ul className={styles.asideList}>
                            <li>Flights, hotels, transfers & visa as listed</li>
                            <li>Room selection updates the price</li>
                            <li>Inclusive of VAT and taxes where applicable</li>
                        </ul>

                        {cancelPolicy && (
                            <div
                                className={`${styles.cancellationBox} ${
                                    isRefundable
                                        ? styles.cancellationRefundable
                                        : styles.cancellationNonRefundable
                                }`}
                            >
                                {isRefundable ? (
                                    <>
                                        Cancellation: Refundable.{' '}
                                        <button
                                            type="button"
                                            className={styles.seeDetailsBtn}
                                            onClick={showCancellationDetails}
                                        >
                                            See details
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        Cancellation: Non-refundable.{' '}
                                        <button
                                            type="button"
                                            className={styles.seeDetailsBtn}
                                            onClick={showCancellationDetails}
                                        >
                                            See details
                                        </button>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                </aside>
            </div>

            {/* FIXED BOTTOM BAR */}
            <div className={styles.bottom}>
                <div className={styles.bottomInner}>
                    <div className={styles.bottomPrice}>
                        {selectedPrice && (
                            <>
                                <strong>
                                    <PriceDisplay
                                        price={selectedPrice.sale_per_person}
                                        currency={PackageDetail?.currency_code}
                                    />
                                </strong>{' '}
                                <span className={styles.live}>/ person</span>
                            </>
                        )}
                        <small>
                            {formatRoomLabel(selectedRoomType)} sharing
                            {dateRange ? (
                                <span className={styles.bottomDates}> · {dateRange}</span>
                            ) : null}
                        </small>
                    </div>
                    <Link
                        href={bookHref}
                        onClick={handleBook}
                        className={`${styles.btn} ${styles.btnGold} ${styles.bottomBtn}`}
                    >
                        <span className={styles.bottomBtnFull}>Continue to selection</span>
                        <span className={styles.bottomBtnShort}>Continue</span>
                        <span aria-hidden="true">→</span>
                    </Link>
                </div>
            </div>

            <Lightbox
                open={galleryOpen}
                close={() => setGalleryOpen(false)}
                slides={gallerySlides}
            />
        </div>
    );
}
