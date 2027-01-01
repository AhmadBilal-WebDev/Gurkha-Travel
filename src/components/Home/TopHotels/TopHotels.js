'use client';

import { useEffect, useState } from 'react';
import moment from 'moment';
import Image from 'next/image';
import Link from 'next/link';
import { Playfair } from 'next/font/google';
import { FaArrowLeft, FaArrowRight, FaMapMarkerAlt, FaStar } from 'react-icons/fa';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Pagination, Navigation } from 'swiper/modules';
import 'swiper/css/pagination';
import PriceDisplay from '@/components/Currency/PriceDisplay';
import styles from './TopHotels.module.css';
import { PROVIDER_CODES } from '@/util/ProviderCodeList';

const playfair = Playfair({
  subsets: ['latin'],
  weight: ['600', '700'],
});

const makeSlug = (name) =>
  name?.toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '') || '';

const getHotelStars = (hotel) => {
  const raw = hotel?.stars ?? hotel?.metadata?.stars;
  const count = Math.round(Number(raw));
  if (!Number.isFinite(count) || count < 1) return 0;
  return Math.min(5, count);
};

const renderStars = (hotel) => {
  const count = getHotelStars(hotel);
  if (count < 1) return null;
  return Array.from({ length: count }, (_, i) => (
    <FaStar key={i} className={styles.star} aria-hidden="true" />
  ));
};

export default function TopHotels() {
  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchData, setSearchData] = useState({});

  useEffect(() => {
    const getTopHotelsWithDetails = async () => {
      try {
        const request = {
          provider: PROVIDER_CODES.custom,
          checkIn: moment().add(1, 'days').format('YYYY-MM-DD'),
          checkOut: moment().add(2, 'days').format('YYYY-MM-DD'),
          rooms: [{ adults: 2, children: [] }],
        };

        setSearchData({
          check_in: request.checkIn,
          check_out: request.checkOut,
          provider: request.provider,
          rooms: request.rooms,
        });

        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/hotel/search`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(request),
          }
        );

        if (!res.ok) return setLoading(false);

        const data = await res.json();
        const hotelsList = data.data?.hotels || [];

        if (!hotelsList.length) return setLoading(false);

        const { checkIn, checkOut } = request;

        const detailedHotels = await Promise.all(
          hotelsList.map(async (hotel) => {
            try {
              const detailRes = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/hotel/basic/details`,
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    provider: hotel.provider,
                    hotelId: hotel.id,
                    checkIn,
                    checkOut,
                  }),
                }
              );

              if (!detailRes.ok) {
                return { ...hotel, mainImage: hotel.image };
              }

              const detailData = await detailRes.json();
              return {
                ...hotel,
                mainImage:
                  detailData.data?.main_images?.[0]?.url || hotel.image,
                address: detailData.data?.address || '',
                facilities: detailData.data?.facilities || [],
              };
            } catch {
              return { ...hotel, mainImage: hotel.image };
            }
          })
        );

        setHotels(detailedHotels);
      } catch (error) {
        console.error('Hotel fetch error:', error);
      } finally {
        setLoading(false);
      }
    };

    getTopHotelsWithDetails();
  }, []);

  const handleClick = (hotel) => {
    if (hotel?.rooms) {
      localStorage.setItem('HotelSearchData', JSON.stringify(searchData));
      localStorage.setItem('roomSelection', JSON.stringify(hotel.rooms));
    }
  };

  if (loading || !hotels.length) return null;

  return (
    <section className={styles.section} aria-label="Top Hotels">
      <div className="container">
        <header className={styles.header}>
          <span className={styles.tag}>Premium Hotels</span>
          <h2 className={`${styles.title} ${playfair.className}`}>
          Find Your Next Perfect Stay
          </h2>
          <p className={styles.subtitle}>
           Browse our hotels to select the right fit for your budget & preferred location.
          </p>
        </header>

        <div className={styles.sliderWrap}>
          <div className={styles.controls}>
            <button
              type="button"
              className={`${styles.navBtn} topHotels-prev`}
              aria-label="Previous hotels"
            >
              <FaArrowLeft />
            </button>
            <button
              type="button"
              className={`${styles.navBtn} topHotels-next`}
              aria-label="Next hotels"
            >
              <FaArrowRight />
            </button>
          </div>

          <Swiper
            modules={[Pagination, Navigation]}
            spaceBetween={16}
            slidesPerView={1}
            slidesPerGroup={1}
            watchOverflow
            pagination={{ clickable: true, dynamicBullets: true }}
            navigation={{
              nextEl: '.topHotels-next',
              prevEl: '.topHotels-prev',
            }}
            breakpoints={{
              0: {
                slidesPerView: 1,
                slidesPerGroup: 1,
                spaceBetween: 16,
              },
              768: {
                slidesPerView: 2,
                slidesPerGroup: 2,
                spaceBetween: 20,
              },
              992: {
                slidesPerView: 3,
                slidesPerGroup: 3,
                spaceBetween: 24,
              },
            }}
            className={styles.hotelSwiper}
          >
            {hotels.slice(0, 8).map((hotel, index) => (
              <SwiperSlide key={hotel.id ?? index}>
                <Link
                  target="_blank"
                  onClick={() => handleClick(hotel)}
                  href={`/hotels/${makeSlug(hotel.name)}?id=${hotel.id}&code=${encodeURIComponent(hotel.provider || '')}`}
                  className={styles.cardLink}
                >
                  <article className={styles.card}>
                    <div className={styles.imageWrap}>
                      <Image
                        fill
                        src={hotel.mainImage}
                        alt={hotel.name}
                        className={styles.cardImage}
                        sizes="(max-width: 576px) 90vw, (max-width: 992px) 50vw, 33vw"
                      />
                      {getHotelStars(hotel) > 0 && (
                        <div className={styles.ratingBadge}>
                          {renderStars(hotel)}
                        </div>
                      )}
                    </div>

                    <div className={styles.cardBody}>
                      <h3 className={styles.hotelName}>{hotel.name}</h3>

                      {hotel?.location?.city && (
                        <div className={styles.location}>
                          <FaMapMarkerAlt
                            className={styles.locationIcon}
                            aria-hidden="true"
                          />
                          <span>{hotel.location.city}</span>
                        </div>
                      )}

                      <hr className={styles.divider} />

                      <div className={styles.priceRow}>
                        <span className={styles.priceFrom}>From</span>
                        <div className={styles.priceBlock}>
                          <span className={styles.priceValue}>
                            <PriceDisplay
                              currency={hotel?.metadata?.currency}
                              price={hotel?.metadata?.min_price}
                            /> <span style={{fontSize: '12px'}}>/ Night</span>
                          </span>
                          <span className={styles.taxNote}>
                            Vat and Taxes included
                          </span>
                        </div>
                      </div>

                      <span className={styles.viewBtn}>
                        View Details
                        <FaArrowRight
                          className={styles.viewBtnIcon}
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </article>
                </Link>
              </SwiperSlide>
            ))}
          </Swiper>
        </div>
      </div>
    </section>
  );
}
