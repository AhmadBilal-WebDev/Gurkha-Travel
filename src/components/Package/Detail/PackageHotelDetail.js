'use client';
import React, { useState } from 'react';
import Image from 'next/image';
import moment from 'moment';
import {
    FaStar,
    FaStarHalf,
    FaMapMarkerAlt,
    FaMoon,
    FaBed,
    FaUtensils,
    FaEye,
    FaWifi,
    FaConciergeBell,
    FaCar,
    FaClock,
} from 'react-icons/fa';
import { MdHotel } from 'react-icons/md';
import { HiOutlineInformationCircle } from 'react-icons/hi';
import Lightbox from 'yet-another-react-lightbox';
import 'yet-another-react-lightbox/styles.css';

const AMENITY_PREVIEW_COUNT = 6;

const formatRoomLabel = (type) => {
    if (!type) return 'Room';
    if (type === 'without_beds') return 'Without Bed';
    const label = String(type).replace(/_/g, ' ');
    return label.charAt(0).toUpperCase() + label.slice(1);
};

const amenityIcon = (name = '') => {
    const text = String(name).toLowerCase();
    if (text.includes('wifi') || text.includes('wi-fi')) return <FaWifi />;
    if (text.includes('restaurant') || text.includes('dining')) return <FaUtensils />;
    if (text.includes('park') || text.includes('shuttle') || text.includes('transfer')) return <FaCar />;
    if (text.includes('reception') || text.includes('24')) return <FaClock />;
    if (text.includes('room service') || text.includes('housekeep')) return <FaConciergeBell />;
    return <FaBed />;
};

const staySubtitle = (hotels) => {
    const cities = [...new Set(hotels.map((item) => item?.hotel?.city).filter(Boolean))];
    if (hotels.length === 1) {
        return cities.length === 1 ? 'One city. One stay.' : 'Your stay.';
    }
    if (hotels.length === 2 && cities.length === 2) return 'Two cities. Two stays.';
    return `${hotels.length} stays.`;
};

const descriptionNeedsToggle = (text = '') => {
    const value = String(text).trim();
    return value.length > 180 || value.split(/\n+/).length > 4;
};

function HotelStayCard({ item, index, styles: s, onOpenPhotos }) {
    const [descExpanded, setDescExpanded] = useState(false);
    const [amenitiesExpanded, setAmenitiesExpanded] = useState(false);

    const hotel = item?.hotel || {};
    const rating = Number(hotel?.rating);
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
    const nights = moment(hotel?.booked_to).diff(moment(hotel?.booked_from), 'days');
    const rooms = item?.rooms || [];
    const mealTags = [...new Set(rooms.map((r) => r?.meal || r?.items?.data?.meal).filter(Boolean))];
    const viewTags = [...new Set(rooms.map((r) => r?.view || r?.items?.data?.view).filter(Boolean))];
    const roomTypes = [...new Set(rooms.map((r) => r?.type || r?.room_type).filter(Boolean))];
    const gallery = hotel?.gallery_images || [];
    const thumbs = gallery.slice(0, 3);
    const mainImage = hotel?.featured_image || gallery[0] || '';
    const hasImage = !!mainImage;
    const canOpenPhotos = hasImage || gallery.length > 0;
    const locationLine = [hotel.address || hotel.city, hotel.country].filter(Boolean).join(', ');
    const amenities = hotel.amenities || [];
    const visibleAmenities = amenitiesExpanded ? amenities : amenities.slice(0, AMENITY_PREVIEW_COUNT);
    const canToggleDescription = descriptionNeedsToggle(hotel.description);
    const canToggleAmenities = amenities.length > AMENITY_PREVIEW_COUNT;

    return (
        <article className={s.hotelStayCard}>
            <div className={s.hotelStayMedia}>
                <div className={s.hotelStayPhoto}>
                    {hasImage ? (
                        <Image
                            fill
                            sizes="(max-width: 850px) 100vw, 280px"
                            src={mainImage}
                            alt={hotel.name || 'Hotel'}
                            style={{ objectFit: 'cover' }}
                        />
                    ) : null}
                    <span className={s.hotelStayBadge}>{index + 1}</span>
                    {canOpenPhotos && (
                        <button
                            type="button"
                            className={s.hotelPhotoBtn}
                            onClick={() => onOpenPhotos(index)}
                        >
                            View photo{gallery.length > 1 ? 's' : ''} ↗
                        </button>
                    )}
                </div>
                {thumbs.length > 0 && (
                    <div className={s.hotelStayThumbs}>
                        {thumbs.map((src, thumbIndex) => (
                            <button
                                type="button"
                                key={`${src}-${thumbIndex}`}
                                className={s.hotelStayThumb}
                                onClick={() => onOpenPhotos(index)}
                                aria-label={`View hotel photo ${thumbIndex + 1}`}
                            >
                                <Image
                                    fill
                                    sizes="90px"
                                    src={src}
                                    alt={`${hotel.name || 'Hotel'} photo ${thumbIndex + 1}`}
                                    style={{ objectFit: 'cover' }}
                                />
                            </button>
                        ))}
                    </div>
                )}
            </div>

            <div className={s.hotelStayBody}>
                <div className={s.hotelStayKicker}>
                    {[hotel.city, `Stay ${index + 1}`].filter(Boolean).join(' · ').toUpperCase()}
                </div>
                <div className={s.hotelStayNameRow}>
                    <h3 className={s.hotelName}>{hotel.name}</h3>
                    {rating > 0 && (
                        <div className={s.starsRow}>
                            {Array(fullStars)
                                .fill(0)
                                .map((_, i) => (
                                    <FaStar key={`f-${i}`} size={13} />
                                ))}
                            {hasHalfStar && <FaStarHalf size={13} />}
                        </div>
                    )}
                </div>

                {locationLine && (
                    <p className={s.hotelStayLocation}>
                        <span>
                            <FaMapMarkerAlt aria-hidden="true" />
                            {locationLine}
                        </span>
                    </p>
                )}

                <div className={s.hotelDates}>
                    <div>
                        <span className={s.hotelDateLabel}>Check-in</span>
                        <b>{moment(hotel.booked_from).format('DD MMM YYYY')}</b>
                        {hotel.check_in && (
                            <span className={s.muted}> from {String(hotel.check_in).slice(0, 5)}</span>
                        )}
                    </div>
                    <div>
                        <span className={s.hotelDateLabel}>Check-out</span>
                        <b>{moment(hotel.booked_to).format('DD MMM YYYY')}</b>
                        {hotel.check_out && String(hotel.check_out) !== '00:00:00' && (
                            <span className={s.muted}> by {String(hotel.check_out).slice(0, 5)}</span>
                        )}
                    </div>
                </div>

                <div className={s.hotelSpecs}>
                    {nights > 0 && (
                        <span className={s.hotelSpecPill}>
                            <FaMoon aria-hidden="true" />
                            {nights} night{nights > 1 ? 's' : ''}
                        </span>
                    )}
                    {roomTypes.length > 0 && (
                        <span className={s.hotelSpecPill}>
                            <FaBed aria-hidden="true" />
                            {roomTypes.map(formatRoomLabel).join(' / ')}
                        </span>
                    )}
                    {mealTags.map((meal) => (
                        <span key={meal} className={s.hotelSpecPill}>
                            <FaUtensils aria-hidden="true" />
                            {meal}
                        </span>
                    ))}
                    {viewTags.map((view) => (
                        <span key={view} className={s.hotelSpecPill}>
                            <FaEye aria-hidden="true" />
                            {view}
                        </span>
                    ))}
                </div>

                <details className={`${s.detailsBlock} ${s.hotelInfoBlock}`}>
                    <summary>
                        <HiOutlineInformationCircle aria-hidden="true" />
                        Hotel information, rooms and amenities
                    </summary>
                    <div className={s.detailsBody}>
                        {hotel.description && (
                            <div className={s.hotelDescWrap}>
                                <p className={descExpanded || !canToggleDescription ? undefined : s.hotelDescClamped}>
                                    {hotel.description}
                                </p>
                                {canToggleDescription && (
                                    <button
                                        type="button"
                                        className={s.hotelSeeMore}
                                        onClick={() => setDescExpanded((open) => !open)}
                                    >
                                        {descExpanded ? 'See less' : 'See more'}
                                    </button>
                                )}
                            </div>
                        )}
                        {hotel.address && (
                            <p style={{ marginTop: 10 }}>
                                <strong>Address:</strong> {hotel.address}
                            </p>
                        )}

                        {rooms.length > 0 && (
                            <div className={s.hotelRoomsBlock}>
                                <div className={s.hotelBlockLabel}>Rooms in this package</div>
                                <div className={s.hotelRoomCards}>
                                    {rooms.map((room, ri) => {
                                        const meal = room?.meal || room?.items?.data?.meal;
                                        const view = room?.view || room?.items?.data?.view;
                                        const beds = room?.beds || room?.bed_type || room?.items?.data?.beds;
                                        const occupancy = room?.max_pax || room?.occupancy;
                                        const roomMeta = [
                                            beds,
                                            occupancy ? `${occupancy} guest${Number(occupancy) === 1 ? '' : 's'}` : '',
                                            meal,
                                            view,
                                        ].filter(Boolean).join(' · ');
                                        return (
                                            <div key={room.id || ri} className={s.hotelRoomCard}>
                                                <FaBed aria-hidden="true" />
                                                <strong>{formatRoomLabel(room.type || room.room_type)}</strong>
                                                {roomMeta ? <span>{roomMeta}</span> : null}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                        {amenities.length > 0 && (
                            <div className={s.hotelAmenitiesBlock}>
                                <div className={s.hotelBlockLabel}>Amenities</div>
                                <div className={s.hotelAmenityGrid}>
                                    {visibleAmenities.map((amenity) => (
                                        <span key={amenity} className={s.hotelAmenityItem}>
                                            {amenityIcon(amenity)}
                                            {amenity}
                                        </span>
                                    ))}
                                </div>
                                {canToggleAmenities && (
                                    <button
                                        type="button"
                                        className={s.hotelSeeMore}
                                        onClick={() => setAmenitiesExpanded((open) => !open)}
                                    >
                                        {amenitiesExpanded ? 'See less' : 'See more'}
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </details>
            </div>
        </article>
    );
}

export default function PackageHotelDetail({ PackageDetail, styles: s }) {
    const [lightboxOpen, setLightboxOpen] = useState(false);
    const [currentHotelIndex, setCurrentHotelIndex] = useState(null);

    if (!s || !PackageDetail?.hotels?.length) return null;

    const openLightbox = (index) => {
        setCurrentHotelIndex(index);
        setLightboxOpen(true);
    };

    const closeLightbox = () => {
        setLightboxOpen(false);
        setCurrentHotelIndex(null);
    };

    const hotels = PackageDetail.hotels;

    return (
        <section id="hotels" className={s.section}>
            <div className={s.hotelSectionHead}>
                <div className={s.hotelSectionTitleRow}>
                    <MdHotel className={s.hotelSectionIcon} aria-hidden="true" />
                    <h2 className={s.hotelSectionTitle}>Hotels</h2>
                </div>
                <span className={s.tag}>
                    {hotels.length} hotel{hotels.length > 1 ? 's' : ''}
                </span>
                <p className={s.hotelSectionSub}>{staySubtitle(hotels)}</p>
            </div>

            {hotels.map((item, index) => (
                <HotelStayCard
                    key={item?.hotel?.id || index}
                    item={item}
                    index={index}
                    styles={s}
                    onOpenPhotos={openLightbox}
                />
            ))}

            {lightboxOpen && currentHotelIndex !== null && (
                <Lightbox
                    open={lightboxOpen}
                    close={closeLightbox}
                    slides={(
                        hotels[currentHotelIndex]?.hotel?.gallery_images?.length
                            ? hotels[currentHotelIndex].hotel.gallery_images
                            : hotels[currentHotelIndex]?.hotel?.featured_image
                              ? [hotels[currentHotelIndex].hotel.featured_image]
                              : []
                    ).map((img) => ({
                        src: img,
                        alt: hotels[currentHotelIndex]?.hotel?.name || 'Hotel image',
                    }))}
                />
            )}
        </section>
    );
}
