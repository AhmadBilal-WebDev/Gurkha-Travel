'use client';
import React, { useState, useEffect, useMemo } from "react";
import GalleryImages from "@/components/Hotels/HotelDetail/GalleryImages";
import HotelLocationMap from "@/components/Hotels/HotelDetail/HotelLocationMap";
import { FaLocationDot } from "react-icons/fa6";
import { FaCalendarAlt, FaCheck, FaMoon } from "react-icons/fa";
import { MdArrowBack } from "react-icons/md";
import { HiOutlineOfficeBuilding, HiOutlineStar } from "react-icons/hi";
import {
  FiWifi,
  FiClock,
  FiFileText,
  FiSend,
  FiBell,
  FiCreditCard,
  FiSlash,
  FiUsers,
  FiLock,
  FiBriefcase,
  FiTruck,
  FiCoffee,
} from "react-icons/fi";
import { LuArrowUpDown, LuDumbbell, LuTicket, LuWaves } from "react-icons/lu";
import RoomList from "@/components/Hotels/HotelDetail/RoomSelection/RoomList";
import { useRouter, useSearchParams } from "next/navigation";
import HotelDetailLoader from "@/components/Loader/HotelDetailLoader";
import { usePackageMode } from "@/components/Store/PackageModeHelper";
import { useHolidayPackageStore } from "@/components/Store/HolidayPackageStore";
import { useHolidayPackageRevision, getReviseHotelCandidate } from "@/components/HolidayPackages/Revision";
import moment from "moment";
import styles from "./hotelDetail.module.css";
import HotelBookingSteps from "@/components/Home/Search/ModifySearch/HotelBookingSteps";
import PackageBookingSteps from "@/components/HolidayPackages/PackageBookingSteps";

function getFacilityIcon(name) {
  const label = String(name || "").toLowerCase();
  if (label.includes("wifi") || label.includes("wi-fi") || label.includes("internet")) return FiWifi;
  if (label.includes("24") || label.includes("front desk") || label.includes("reception") || label.includes("hour")) return FiClock;
  if (label.includes("newspaper") || label.includes("news")) return FiFileText;
  if (label.includes("airport") || label.includes("shuttle") || label.includes("transfer") || label.includes("transport")) return FiSend;
  if (label.includes("concierge")) return FiBell;
  if (label.includes("elevator") || label.includes("lift")) return LuArrowUpDown;
  if (label.includes("atm") || label.includes("bank") || label.includes("currency")) return FiCreditCard;
  if (label.includes("smoke") || label.includes("smoking")) return FiSlash;
  if (label.includes("banquet") || label.includes("meeting") || label.includes("conference")) return FiUsers;
  if (label.includes("fitness") || label.includes("gym") || label.includes("workout")) return LuDumbbell;
  if (label.includes("safe") || label.includes("deposit") || label.includes("locker")) return FiLock;
  if (label.includes("tour") || label.includes("ticket")) return LuTicket;
  if (label.includes("luggage") || label.includes("baggage")) return FiBriefcase;
  if (label.includes("parking") || label.includes("car park")) return FiTruck;
  if (label.includes("pool") || label.includes("swim")) return LuWaves;
  if (label.includes("restaurant") || label.includes("breakfast") || label.includes("coffee") || label.includes("bar")) return FiCoffee;
  return FaCheck;
}

export default function Page() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const HotelCode = searchParams.get("id");
  const ProviderCode = searchParams.get("code");
  const { selectedData, packageConfig } = useHolidayPackageStore();
  const { isPackageMode, isEditMode } = usePackageMode();
  const {
    isReviseMode,
    isChangeHotel,
    checkIn: reviseCheckIn,
    checkOut: reviseCheckOut,
    hotelCandidate,
  } = useHolidayPackageRevision();
  const [searchData, setSearchData] = useState({});
  const [hotelDetails, setHotelDetails] = useState({});
  const [isFetching, setIsFetching] = useState(true);
  const [activeSection, setActiveSection] = useState("hotel-about");
  const [tabsStuck, setTabsStuck] = useState(false);
  const sectionTabsRef = React.useRef(null);
  const tabsSentinelRef = React.useRef(null);
  const detailPageRef = React.useRef(null);

  const description = hotelDetails?.description || "";
  const checkInDate = hotelDetails?.checkIn || searchData?.check_in || null;
  const checkOutDate = hotelDetails?.checkOut || searchData?.check_out || null;
  const totalNights = checkInDate && checkOutDate
    ? moment(checkOutDate).diff(moment(checkInDate), "days")
    : 0;
  const locationKicker = useMemo(() => {
    const city = hotelDetails?.city || searchData?.city || searchParams.get("city");
    const country = hotelDetails?.country || searchData?.country || searchParams.get("country");
    if (city && country) return `${city} · ${country}`;
    if (city) return city;
    const parts = String(hotelDetails?.address || "")
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length >= 2) return `${parts[parts.length - 2]} · ${parts[parts.length - 1]}`;
    return parts[0] || "";
  }, [hotelDetails?.city, hotelDetails?.country, hotelDetails?.address, searchData?.city, searchData?.country, searchParams]);
  const headerChips = useMemo(() => {
    const chips = [];
    if (checkInDate) {
      chips.push({
        key: "check-in",
        icon: <FaCalendarAlt />,
        label: `Check-in ${moment(checkInDate).format("DD MMM YYYY")}`,
      });
    }
    if (checkOutDate) {
      chips.push({
        key: "check-out",
        icon: <FaCalendarAlt />,
        label: `Check-out ${moment(checkOutDate).format("DD MMM YYYY")}`,
      });
    }
    if (totalNights > 0) {
      chips.push({
        key: "nights",
        icon: <FaMoon />,
        label: `${totalNights} night${totalNights !== 1 ? "s" : ""}`,
      });
    }
    return chips;
  }, [checkInDate, checkOutDate, totalNights]);
  const isHtmlDescription = useMemo(() => {
    if (!description || typeof description !== "string") return false;
    return /<\/?[a-z][\s\S]*>/i.test(description);
  }, [description]);
  const plainDescription = useMemo(() => {
    if (!description) return "";
    if (isHtmlDescription) {
      return description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    }
    return description;
  }, [description, isHtmlDescription]);
  const normalizedHtmlDescription = useMemo(() => {
    if (!isHtmlDescription) return "";
    return description
      .replace(/<\s*h[1-6](\s[^>]*)?>/gi, "<h5$1>")
      .replace(/<\s*\/\s*h[1-6]\s*>/gi, "</h5>");
  }, [description, isHtmlDescription]);
  const descriptionParagraphs = useMemo(() => {
    if (!description || isHtmlDescription) return [];
    return String(description)
      .split(/\n+/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean);
  }, [description, isHtmlDescription]);
  // ✅ Load search data / package-revise details
  useEffect(() => {
    if (isPackageMode || isEditMode || isReviseMode) {
      const persistApi = useHolidayPackageStore.persist;
      const startFetch = () => fetchDetails({});
      if (!persistApi || persistApi.hasHydrated?.()) {
        startFetch();
        return undefined;
      }
      const unsub = persistApi.onFinishHydration?.(startFetch);
      return typeof unsub === "function" ? unsub : undefined;
    }
    const storedData = localStorage.getItem('HotelSearchData');
    if (storedData) {
      setSearchData(JSON.parse(storedData));
      fetchDetails(JSON.parse(storedData));
    }
    return undefined;
  }, [searchParams, isPackageMode, isEditMode, isReviseMode]);

  const sectionTabs = useMemo(() => {
    const tabs = [];
    if (plainDescription) tabs.push({ id: "hotel-about", label: "About this hotel" });
    tabs.push({ id: "hotel-rooms", label: "Choose your room" });
    if (hotelDetails?.facilities?.length > 0) tabs.push({ id: "hotel-facilities", label: "Facilities" });
    return tabs;
  }, [plainDescription, hotelDetails?.facilities?.length]);

  const getStickyOffset = () => {
    const tabsHeight = sectionTabsRef.current?.getBoundingClientRect().height || 48;
    return tabsHeight + 8;
  };

  const syncStickyOffsets = () => {
    const page = detailPageRef.current;
    if (!page) return;
    const tabsHeight = sectionTabsRef.current?.getBoundingClientRect().height || 48;
    page.style.setProperty("--hotel-tabs-height", `${tabsHeight}px`);
  };

  const scrollToSection = (id) => {
    const target = document.getElementById(id);
    if (!target) return;
    syncStickyOffsets();
    const top = target.getBoundingClientRect().top + window.scrollY - getStickyOffset();
    window.scrollTo({ top: Math.max(top, 0), behavior: "smooth" });
    setActiveSection(id);
  };

  useEffect(() => {
    if (isFetching) return undefined;
    const updateActiveSection = () => {
      const page = detailPageRef.current;
      const tabsHeight = sectionTabsRef.current?.offsetHeight || 48;
      document.documentElement.style.setProperty("--hotel-tabs-height", `${tabsHeight}px`);
      if (page) {
        page.style.setProperty("--hotel-tabs-height", `${tabsHeight}px`);
      }
      const offset = tabsHeight + 8;
      let current = sectionTabs[0]?.id || "hotel-rooms";
      sectionTabs.forEach((tab) => {
        const el = document.getElementById(tab.id);
        if (el && el.getBoundingClientRect().top - offset <= 12) current = tab.id;
      });
      setActiveSection(current);
      const sentinel = tabsSentinelRef.current;
      setTabsStuck(Boolean(sentinel && sentinel.getBoundingClientRect().top <= 1));
    };
    updateActiveSection();
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    window.addEventListener("resize", updateActiveSection);
    return () => {
      window.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("resize", updateActiveSection);
    };
  }, [isFetching, sectionTabs]);

  const fetchDetails = async (searchNew) => {
    let storedRoomList = [];
    var roomDetails = [];
    if (isPackageMode || isEditMode || isReviseMode) {
      const candidate = hotelCandidate || getReviseHotelCandidate();
      const packageHotel = useHolidayPackageStore.getState().selectedData?.hotel;
      const listingRooms = packageHotel?.listingRooms;
      const hotelRooms = packageHotel?.hotelData?.rooms || selectedData?.hotel?.hotelData?.rooms || [];
      const roomsHaveCodes = (rooms) =>
        Array.isArray(rooms) && rooms.some((room) => room?.id && room?.code);
      storedRoomList = isChangeHotel && candidate?.rooms?.length
        ? candidate.rooms
        : (
          roomsHaveCodes(listingRooms)
            ? listingRooms
            : (roomsHaveCodes(hotelRooms)
              ? hotelRooms
              : (listingRooms?.length ? listingRooms : (hotelRooms.length ? hotelRooms : (candidate?.rooms || []))))
        );
      if (
        !isChangeHotel &&
        roomsHaveCodes(storedRoomList) &&
        !roomsHaveCodes(listingRooms)
      ) {
        useHolidayPackageStore.setState((state) => ({
          selectedData: {
            ...state.selectedData,
            hotel: state.selectedData?.hotel
              ? { ...state.selectedData.hotel, listingRooms: storedRoomList }
              : state.selectedData?.hotel,
          },
        }));
      }
      searchNew = {
        check_in: reviseCheckIn
          || packageConfig?.searchData?.hotel?.dates?.checkIn
          || packageConfig?.searchData?.hotel?.dates?.check_in
          || packageConfig?.searchData?.dates?.checkIn,
        check_out: reviseCheckOut
          || packageConfig?.searchData?.hotel?.dates?.checkOut
          || packageConfig?.searchData?.hotel?.dates?.check_out
          || packageConfig?.searchData?.dates?.checkOut,
      };
    } else {
      roomDetails = localStorage.getItem('roomSelection');
      if (roomDetails) {
        storedRoomList = JSON.parse(roomDetails);
      }
    }

    try {
      setIsFetching(true);
      const responses = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/hotel/full/details`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // 'ngrok-skip-browser-warning': 'true',
        },
        body: JSON.stringify({
          provider: ProviderCode || '',
          hotelId: HotelCode,
          checkIn: searchNew?.check_in,
          checkOut: searchNew?.check_out,
          roomList: storedRoomList,
        }),
      });
      const res = await responses.json();
      setIsFetching(false);
      if (res.success) {
        res.data.provider = res.provider;
        if (searchNew?.check_in && !res.data.checkIn) {
          res.data.checkIn = searchNew.check_in;
        }
        if (searchNew?.check_out && !res.data.checkOut) {
          res.data.checkOut = searchNew.check_out;
        }
        setHotelDetails(res.data);
        // return res.data;
      }
      // return {};
    } catch (err) {
      console.error("Error fetching hotel details:", err);
      // return {};
      setIsFetching(false);
      setHotelDetails({});
    }
  };

  const showBookingSteps = !(isPackageMode || isEditMode || isReviseMode);

  const goBackToResults = () => {
    try {
      const stored = JSON.parse(localStorage.getItem('HotelSearchData') || '{}');
      const params = new URLSearchParams();
      if (stored.check_in) params.set('checkIn', stored.check_in);
      if (stored.check_out) params.set('checkOut', stored.check_out);
      params.set('currency', stored.currency || 'GBP');
      if (stored.location) {
        params.set('place', stored.location);
        params.set('location', stored.location);
      }
      if (stored.city) params.set('city', stored.city);
      if (stored.clientNationality) params.set('nationality', stored.clientNationality);
      if (stored.lat) params.set('lat', stored.lat);
      if (stored.long) params.set('lng', stored.long);
      if (stored.countryCode) params.set('code', stored.countryCode);
      if (stored.country) params.set('country', stored.country);
      if (params.get('city') && params.get('checkIn') && params.get('checkOut')) {
        router.push(`/hotels?${params.toString()}`);
        return;
      }
    } catch {
      // Fall through to listing home if stored search is missing.
    }
    router.push('/hotels');
  };

  return (
    <>
      {showBookingSteps && <HotelBookingSteps current={2} band />}
      {isPackageMode && <PackageBookingSteps current={2} band />}
      <div className={`container ${styles.detailPage}`} ref={detailPageRef}>
        {showBookingSteps && (
          <button type="button" className={styles.backToResults} onClick={goBackToResults}>
            <MdArrowBack size={16} aria-hidden="true" />
            Back to results
          </button>
        )}
        {isFetching ? (
          <HotelDetailLoader />
        ) : (
          <div>
            <GalleryImages imageList={hotelDetails?.all_images || []} />
            <div className={styles.hotelIntro}>
              {locationKicker && (
                <p className={styles.locationKicker}>{locationKicker}</p>
              )}
              <h1 className={styles.hotelName}>
                {hotelDetails?.hotel_name}
              </h1>
              {hotelDetails?.address && (
                <p className={styles.address}>
                  <FaLocationDot className={styles.addressIcon} />
                  <span>{hotelDetails.address}</span>
                </p>
              )}
              {headerChips.length > 0 && (
                <div className={styles.headerChips}>
                  {headerChips.map((item) => (
                    <span key={item.key} className={styles.headerChip}>
                      <span className={styles.headerChipIcon}>{item.icon}</span>
                      {item.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
            {sectionTabs.length > 0 && (
              <>
                <div ref={tabsSentinelRef} className={styles.tabsSentinel} aria-hidden="true" />
                <div
                  className={`${styles.sectionTabs}${tabsStuck ? ` ${styles.sectionTabsStuck}` : ""}`}
                  ref={sectionTabsRef}
                >
                  <div className={styles.sectionTabsInner} role="tablist" aria-label="Hotel sections">
                    {sectionTabs.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={activeSection === tab.id}
                        aria-controls={tab.id}
                        className={`${styles.sectionTab}${activeSection === tab.id ? ` ${styles.sectionTabActive}` : ""}`}
                        onClick={() => scrollToSection(tab.id)}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
            <RoomList
              hotelDetail={hotelDetails}
              isPackageMode={isPackageMode || (isReviseMode && isChangeHotel)}
              isEditMode={isEditMode && !(isReviseMode && isChangeHotel)}
              isReviseMode={isReviseMode}
              detailsSlot={plainDescription ? (
                <section className={styles.about} id="hotel-about">
                  <h2 className={styles.aboutHeading}>
                    <HiOutlineOfficeBuilding className={styles.aboutHeadingIcon} aria-hidden="true" />
                    About this hotel
                  </h2>
                  {isHtmlDescription ? (
                    <div
                      className={styles.descriptionHtml}
                      dangerouslySetInnerHTML={{ __html: normalizedHtmlDescription }}
                    />
                  ) : (
                    <div className={styles.descriptionText}>
                      {(descriptionParagraphs.length ? descriptionParagraphs : [plainDescription]).map((paragraph, index) => (
                        <p key={index}>{paragraph}</p>
                      ))}
                    </div>
                  )}
                </section>
              ) : null}
              afterRoomsSlot={hotelDetails?.facilities?.length > 0 ? (
                <div className={styles.facilitiesSection} id="hotel-facilities">
                  <h2 className={styles.facilitiesHeading}>
                    <HiOutlineStar className={styles.facilitiesHeadingIcon} aria-hidden="true" />
                    Facilities
                  </h2>
                  <div className={styles.facilitiesGrid}>
                    {hotelDetails.facilities.map((item, index) => {
                      const FacilityIcon = getFacilityIcon(item);
                      return (
                        <div key={index} className={styles.facilityItem}>
                          <span className={styles.facilityItemIcon}><FacilityIcon aria-hidden="true" /></span>
                          <span>{item}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            />
            <HotelLocationMap
              latitude={hotelDetails?.coordinates?.latitude}
              longitude={hotelDetails?.coordinates?.longitude}
            />
          </div>
        )}
      </div>
    </>
  );
}
