'use client';
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import React from "react";
import { IoLocationSharp } from "react-icons/io5";
import { FaRegStar, FaStar, FaStarHalfAlt } from "react-icons/fa";
import { FiClock, FiUsers, FiGlobe, FiMapPin, FiFlag, FiInfo } from "react-icons/fi";
import { MdVerified } from "react-icons/md";
import { HiOutlineTicket } from "react-icons/hi";
import { IoCheckmarkCircle } from "react-icons/io5";
import GalleryImages from "@/components/Activities/Detail/GalleryImages";
import "@mantine/dates/styles.css";
import AboutActivity from "@/components/Activities/Detail/AboutActivity";
import Faqs from "@/components/Activities/Detail/Faqs";
import Selection from "@/components/Activities/Detail/Selection";
import Availability from "@/components/Activities/Detail/Availability";
import BookingSummary from "@/components/Activities/Detail/BookingSummary";
import moment from "moment";
import ActivityDetailLoader from "@/components/Loader/ActivityDetailLoader";
import ActivityBookingSteps from "@/components/Activities/Listing/ActivityBookingSteps";
import { hasActivityFreeCancellation } from "@/util/activityCancellation";
import styles from "./activityDetail.module.css";

const getNamedValue = (value) => {
  if (!value) return "";
  if (typeof value === "object") return value.name || value.description || value.code || "";
  return String(value);
};

const getLanguageLabel = (languages) => {
  if (Array.isArray(languages) && languages.length > 0) {
    return languages
      .map((lang) => (typeof lang === "object" ? lang?.description || lang?.name || lang?.code : lang))
      .filter(Boolean)
      .join(", ");
  }
  if (languages && typeof languages === "object" && !Array.isArray(languages)) {
    return languages.description || languages.name || languages.code || "";
  }
  if (typeof languages === "string") return languages.trim();
  return "";
};

const GetActivityDetail = () => {
  const [packageDetail, setPackageDetail] = React.useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [activeSection, setActiveSection] = useState("activity-tickets");
  const [tabsStuck, setTabsStuck] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);
  const [bookingSummary, setBookingSummary] = useState(null);
  const continueBookingRef = useRef(null);
  const sectionTabsRef = useRef(null);
  const tabsSentinelRef = useRef(null);
  const detailPageRef = useRef(null);
  const params = useParams();
  const searchParams = useSearchParams();

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      const from = searchParams.get('from');
      const to = searchParams.get('to');
      const language = searchParams.get('language');
      try {

        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/activities/${params.slug}?from=${from}&to=${to}&language=${language}`, {
          method: 'GET', cache: 'no-store',
        
          headers: {
            'Content-Type': 'application/json',
          }
        });
        const response = await res.json();
        setIsLoading(false);
        if (response.Success) {
          setPackageDetail(response?.Content?.activity || {});
          setIsLoading(false);
        }
      } catch (error) {
        console.log("Error fetching activity detail:", error);
        setIsLoading(false);
      }

    };
    fetchData();
  }, [params]);

  useEffect(() => {
    const from = searchParams.get('from');
    if (!from) return;
    const date = moment(from, 'YYYY-MM-DD');
    if (!date.isValid()) return;
    setSelectedDate(date.clone());
  }, [searchParams, packageDetail?.id]);

  const PackageDetail = packageDetail;
  const hasFaqs = Array.isArray(PackageDetail?.faqs) && PackageDetail.faqs.length > 0;
  const hasRemarks = Array.isArray(packageDetail?.contract_remarks) && packageDetail.contract_remarks.length > 10;

  const sectionTabs = useMemo(() => {
    const tabs = [
      { id: "activity-tickets", label: "Date and tickets" },
      { id: "activity-about", label: "About this activity" },
      { id: "activity-meeting", label: "Meeting and pick-up" },
    ];
    if (hasFaqs) tabs.push({ id: "faqs", label: "Frequently asked questions" });
    return tabs;
  }, [hasFaqs]);

  const getStickyOffset = () => {
    const tabsHeight = sectionTabsRef.current?.getBoundingClientRect().height || 48;
    return tabsHeight + 8;
  };

  const syncStickyOffsets = () => {
    const page = detailPageRef.current;
    if (!page) return;
    const tabsHeight = sectionTabsRef.current?.getBoundingClientRect().height || 48;
    page.style.setProperty("--activity-tabs-height", `${tabsHeight}px`);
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
    if (isLoading) return undefined;
    const updateActiveSection = () => {
      const page = detailPageRef.current;
      const tabsHeight = sectionTabsRef.current?.offsetHeight || 48;
      document.documentElement.style.setProperty("--activity-tabs-height", `${tabsHeight}px`);
      if (page) {
        page.style.setProperty("--activity-tabs-height", `${tabsHeight}px`);
      }
      const offset = tabsHeight + 8;
      let current = sectionTabs[0]?.id || "activity-tickets";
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
  }, [isLoading, sectionTabs]);

  if (isLoading) {
    return (
      <>
        <ActivityBookingSteps current={2} band />
        <ActivityDetailLoader />
      </>
    );
  }

  if (!PackageDetail || Object.keys(PackageDetail).length === 0) {
    return (
      <>
        <ActivityBookingSteps current={2} band />
        <div className="container px-3">
          <h2 className="text-center my-5">Activity detail not found.</h2>
        </div>
      </>
    );
  }
  const categoryName = getNamedValue(PackageDetail?.category) || getNamedValue(PackageDetail?.type);
  const cityName = getNamedValue(PackageDetail?.city);
  const countryName = getNamedValue(PackageDetail?.country);
  const kicker = [categoryName, cityName].filter(Boolean).join(" - ");
  const locationText = cityName && countryName
    ? `${cityName}, ${countryName}`
    : PackageDetail?.address || "";
  const languageLabel = getLanguageLabel(PackageDetail?.languages);
  const showFreeCancellation = hasActivityFreeCancellation(PackageDetail);

  return (
    <>
      <ActivityBookingSteps current={2} band />
      <div className={`container mt-4 px-3 ${styles.detailPage}`} ref={detailPageRef}>
        <div className="my-3">
          <GalleryImages imageList={PackageDetail?.gallery_images || []} />
        </div>

        <div className={styles.intro}>
          {kicker && <p className={styles.kicker}>{kicker}</p>}
          <h1 className={styles.title}>{PackageDetail?.title}</h1>
          {locationText && (
            <p className={styles.location}>
              <IoLocationSharp className={styles.locationIcon} />
              <span>{locationText}</span>
            </p>
          )}

          <div className={styles.chips}>
            {PackageDetail?.activity_duration && (
              <span className={styles.chip}>
                <FiClock className={styles.chipIcon} />
                {PackageDetail.activity_duration}
              </span>
            )}
            {languageLabel && (
              <span className={styles.chip}>
                <FiGlobe className={styles.chipIcon} />
                {languageLabel}
              </span>
            )}
            {showFreeCancellation && (
              <span className={styles.chip}>
                <IoCheckmarkCircle className={styles.chipIcon} />
                Free cancellation
              </span>
            )}
            {PackageDetail?.max_guests && (
              <span className={styles.chip}>
                <FiUsers className={styles.chipIcon} />
                Max {PackageDetail.max_guests} guests
              </span>
            )}
            {PackageDetail?.rating_stars && (
              <span className={styles.chip}>
                <span className={`${styles.chipIcon} ${styles.chipRating}`}>
                  {Array.from({ length: 5 }).map((_, index) => {
                    const rating = Number(PackageDetail?.rating_stars);
                    const fullStars = Math.floor(rating);
                    const hasHalfStar = rating - fullStars >= 0.5;

                    if (index < fullStars) {
                      return <FaStar key={index} style={{ fontSize: "0.72rem" }} />;
                    }
                    if (index === fullStars && hasHalfStar) {
                      return <FaStarHalfAlt key={index} style={{ fontSize: "0.72rem" }} />;
                    }
                    return <FaRegStar key={index} style={{ fontSize: "0.72rem" }} />;
                  })}
                </span>
                {PackageDetail.rating_stars}
              </span>
            )}
            <span className={styles.chip}>
              <MdVerified className={styles.chipIcon} />
              Verified Experience
            </span>
          </div>
        </div>

        <div ref={tabsSentinelRef} className={styles.tabsSentinel} aria-hidden="true" />
        <div
          className={styles.sectionTabs}
          ref={sectionTabsRef}
          data-stuck={tabsStuck ? "true" : "false"}
        >
          <div className={styles.sectionTabsInner} role="tablist" aria-label="Activity sections">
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

        <div className={styles.detailLayout}>
          <div className={styles.mainCol}>
            <section id="activity-tickets" className={`${styles.section} ${styles.dateSection}`}>
              <h2 className={styles.sectionHeading}>
                <HiOutlineTicket className={styles.sectionHeadingIcon} aria-hidden="true" />
                Date and tickets
              </h2>
              <Availability
                PackageDetail={PackageDetail}
                setSelectedDate={setSelectedDate}
                selectedDate={selectedDate}
              />
              <Selection
                PackageDetail={PackageDetail}
                selectedDate={selectedDate}
                setSelectedDate={setSelectedDate}
                onSummaryChange={setBookingSummary}
                continueRef={continueBookingRef}
              />
            </section>

            <section id="activity-about" className={`${styles.section} ${styles.aboutSection}`}>
              <h2 className={styles.sectionHeading}>
                <FiInfo className={styles.sectionHeadingIcon} aria-hidden="true" />
                About this activity
              </h2>
              <AboutActivity PackageDetail={PackageDetail} />
            </section>

            {hasRemarks && (
              <section className={`${styles.section} ${styles.remarksSection}`}>
                <div className={styles.remarksCard}>
                  <h3 className="mb-3">Contract Remarks</h3>
                  {packageDetail.contract_remarks.map((item, index) => {
                    const lines = String(item?.text || '').split(/\s*\/\/\s*/).map((line) => line.trim()).filter(Boolean)

                    return (
                      <div key={index} className={index > 0 ? 'mt-3' : ''}>
                        {lines.map((line, lineIndex) => (
                          <p key={lineIndex} className="mb-2" style={{ lineHeight: 1.5 }}>
                            {line}
                          </p>
                        ))}
                      </div>
                    )
                  })}
                </div>
              </section>
            )}

            <section id="activity-meeting" className={`${styles.section} ${styles.meetingSection}`}>
              <h2 className={styles.sectionHeading}>
                <FiMapPin className={styles.sectionHeadingIcon} aria-hidden="true" />
                Meeting and pick-up
              </h2>
              <div className={styles.meetingGrid}>
                <div className={styles.meetingPointCard}>
                  <div className={styles.meetingTitle}>
                    <FiMapPin size={18} className={styles.meetingIcon} />
                    <h4>Meeting point</h4>
                  </div>
                  {PackageDetail?.meeting_and_pickup ? (
                    <p className={styles.meetingText}>{PackageDetail.meeting_and_pickup}</p>
                  ) : null}
                </div>
                <div className={styles.meetingPointCard}>
                  <div className={styles.meetingTitle}>
                    <FiFlag size={18} className={styles.meetingIcon} />
                    <h4>End point</h4>
                  </div>
                  <p className={styles.meetingText}>
                    This activity ends back at the meeting point.
                  </p>
                </div>
              </div>
            </section>

            {hasFaqs && (
              <div className={styles.faqWrap}>
                <Faqs faqsList={PackageDetail?.faqs || []} />
              </div>
            )}
          </div>

          <aside className={styles.sideCol}>
            <BookingSummary
              summary={bookingSummary}
              onContinue={() => continueBookingRef.current?.()}
            />
          </aside>
        </div>
      </div>
    </>
  );
}

export default GetActivityDetail;
