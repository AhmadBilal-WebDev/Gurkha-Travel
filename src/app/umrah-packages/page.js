import React from "react";
import Link from "next/link";
import Image from "next/image";
import PackageList from "@/components/Package/PackageList";
import styles from "./UmrahHero.module.css";

export const metadata = {
    title: "Hajj & Umrah Packages UK, Cheap & Affordable Deals | Al Hijaz Tours ",
    description:
        "Browse Hajj & Umrah packages UK with Al Hijaz Tours. We offer cheap and affordable pilgrimage packages including flights, visa, hotels in Makkah & Madinah, and full travel support.  ",
    keywords: [
        "Hajj & Umrah Packages UK",
        "Hajj packages UK",
        "Umrah packages UK ",
        "Cheap Umrah packages ",
        "Affordable Hajj packages ",
        "Islamic travel packages ",
        "Pilgrimage travel deals ",
        "Makkah Madinah packages ",
        "Best Hajj Umrah deals UK",
    ],
    alternates: {
        canonical: "https://alhijaztours.net/umrah-packages",
    },

};

async function page() {
    const category_slug = 'umrah-packages';
    const formattedCategory = 'Umrah Packages';


    return (
        <>
            <script type="application/ld+json" id="organization-schema">
                {JSON.stringify({
                    "@context": "https://schema.org",
                    "@type": "TravelAgency",
                    name: "Al Hijaz Tours",
                    url: "https://alhijaztours.net",
                    keywords: [
                        "Hajj",
                        "Umrah",
                        "Makkah",
                        "Madinah",
                        "Masjid al-Haram",
                        "Masjid an-Nabawi",
                        "Saudi Arabia ",
                        "Flight & Visa Services",
                        "Hotel Accommodation",
                        "Islamic Travel Agency",
                        "UK Pilgrimage Services"
                    ],
                })}
            </script>
            {/* ══════════════════════════════════════
                ELEGANT TWO-COLUMN HERO
            ══════════════════════════════════════ */}
            <section className={styles.heroSection}>

                <div className={styles.heroInner}>

                    {/* ── LEFT: Content ── */}
                    <div className={styles.heroLeft}>

                        {/* Brand pill */}
                        <div className={styles.heroBrand}>
                            <span className={styles.heroBrandDot}></span>
                            Al Hijaz Tours
                        </div>

                        {/* Heading */}
                        <h1 className={styles.heroTitle}>
                            <span>{formattedCategory}</span><br />
                        </h1>
                        <p className="h2 text-white">with the experience you love</p>

                        {/* Gold ornament */}
                        <div className={styles.heroDivider}>
                            <span className={styles.heroDividerStar}>✦</span>
                        </div>

                        {/* Description */}
                        <p className={styles.heroText}>
                            Begin your sacred pilgrimage with confidence. Our 2027 Umrah packages include
                            return flights, visa processing, hand-picked hotels near the Haram, guided
                            Ziyarat tours, and 24/7 support all tailored for UK pilgrims.
                        </p>

                        {/* CTAs */}
                        <div className={styles.heroActions}>
                            {/* <a href="#packages" className={styles.btnPrimary}>
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
                                Explore Packages
                            </a> */}
                            <Link href="/contact-us" className={styles.btnSecondary}>
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.92V19a2 2 0 01-2.18 2A19.72 19.72 0 013 4.18 2 2 0 015 2h2.09a2 2 0 012 1.72 12.05 12.05 0 00.57 2.57 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.51-1.51a2 2 0 012.11-.45 12.05 12.05 0 002.57.57A2 2 0 0122 16.92z" /></svg>
                                Speak to a Specialist
                            </Link>
                        </div>
                    </div>

                    {/* ── RIGHT: Image Panel ── */}
                    <div className={styles.heroRight}>
                        <div className={styles.heroImgWrap}>
                            <Image
                                src="/images/home/makkah.jpg"
                                alt="Masjid al-Haram, Makkah — Al Hijaz Tours Umrah Packages UK"
                                width={480}
                                height={420}
                                className={styles.heroImg}
                                priority
                                style={{ width: "100%", height: "420px", objectFit: "cover" }}
                            />
                            <div className={styles.heroImgOverlay}></div>

                            {/* Floating trust badge */}
                            <div className={styles.heroImgPill}>
                                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                    <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z" />
                                </svg>
                                ATOL Protected
                            </div>

                            {/* Floating year badge */}
                            {/* <div className={styles.heroImgBadge}>Umrah Packages 2026</div> */}
                        </div>
                    </div>

                </div>

                {/* Bottom diagonal wave */}
                <div className={styles.heroWave} aria-hidden="true">
                    <svg viewBox="0 0 1440 70" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
                        <polygon points="0,70 1440,0 1440,70" fill="#ffffff" />
                    </svg>
                </div>

            </section>
            {/* ══════════════════════════════════════ */}
            <PackageList category_slug={category_slug} />

            {/* Package Seo Content */}
            <div className="container mt-4 mb-4">
                <h2 className="mb-5 text-center">Umrah Packages 2026 – Embark on Your Spiritual Journey<br /> with Al Hijaz Tours </h2>
                <div className="scrool-text">
                    <h3>Start Your Spiritual Journey with Confidence</h3>
                    <p>Umrah is an opportunity to reconnect with your faith and spiritual renewal. Al Hijaz Tours packages are guided tours designed to make your journey more special.
                        Whether you're travelling with your family or in a group, our UK Umrah Packages 2026  accommodate all pilgrims.
                    </p>
                    <p>
                        From hotels to visas, everything is taken care of so you can focus on your worship completely. Our cheap Umrah packages UK to luxury 5-star packages near the Haram offer a perfect balance of comfort, convenience, and spiritual focus for pilgrims.
                    </p>
                    {/* <p><b>Primary CTA:</b> Explore Umrah Packages</p>
                    <p><b>Secondary CTA:</b> Speak to an Umrah Specialist</p> */}
                    <h3>Umrah Packages UK Designed for Every Pilgrim</h3>
                    <p>
                        We offer various Umrah packages from the UK to match your budget, comfort, and spiritual goals:

                    </p>
                    <ul>
                        <li>Budget-Friendly Umrah Packages UK</li>
                        <li>All-Inclusive Umrah Packages</li>
                        <li>Luxury & 5-Star Packages</li>
                        <li>Family & Group Packages</li>
                    </ul>
                    {/* <p><b>CTA:</b> View Package Options</p> */}
                    <h3>What’s Included in Your Cheap Umrah Package</h3>
                    <p>Transparency is key. Our packages clearly include:</p>
                    <ul>
                        <li>Return flights from major UK airports</li>
                        <li>Comfortable hotels in Makkah and Madinah</li>
                        <li>Saudi Umrah visa processing and approval</li>
                        <li>Airport and city transfers</li>
                        <li>Guided Ziyarat tours</li>
                        <li>24/7 support for any question</li>
                    </ul>
                    <p>Every detail is explained upfront, no hidden surprises, no last-minute worries.</p>
                    <h3>Simple Booking Steps – Your Stress-Free Path to Umrah</h3>
                    <p>We make travel convenient for pilgrims across the UK: <br />
                        <b>London • Birmingham • Manchester • Bradford • Leicester • Glasgow</b>
                    </p>
                    <p>No matter your departure city, our service provides smooth, comfortable travel from start to finish.</p>
                    <h3>Bookings Steps Made Simple</h3>
                    <p>Our easy-to-follow process ensures a stress-free start to your Umrah journey:</p>
                    <ul>
                        <li>Speak with our Umrah specialists</li>
                        <li> Select your preferred package</li>
                        <li>Submit your documents</li>
                        <li>We handle flights, hotels, visas, and transfers</li>
                        <li>Travel with peace of mind and spiritual focus</li>
                    </ul>
                    <p>Clear steps and guidance set us apart from competitors, making your journey easier.</p>
                    <h3>Preparing for Your Next Umrah 2027 Journey</h3>
                    <p>We help you prepare both practically and spiritually:</p>
                    <p> Best months to perform Umrah, including Umrah in Ramadan, and off-peak months like January and December</p>
                    <ul>
                        <li>Packing tips for comfort and convenience</li>
                        <li>Ihram preparation and intention guidance</li>
                        <li>Health and travel advice for UK pilgrims</li>
                    </ul>
                    <p>Being prepared ensures your journey is safe, smooth, and spiritually rewarding.</p>
                    <h4>Choose Al Hijaz Tours for Your Next Umrah</h4>
                    <p>Making plans for Umrah can feel overwhelming, especially when choosing between multiple Umrah packages from the UK and online deals that sound almost the same. Pilgrims choose Al Hijaz Tours because we offer clarity, guidance, and reassurance at every stage of the journey. Whether you are exploring cheap Umrah packages UK for your family, considering all-inclusive Umrah packages, or preparing early for Umrah packages 2026, our approach remains personal and honest. We take the time to understand your needs, answer real concerns, and guide you towards the best Umrah packages for your situation, not just the most expensive option.</p>
                </div>
                <h2 className='mt-5'>Frequently Asked Questions</h2>
                <div className="accordion mt-4 umrah-package-accordian" id="accordionExample">
                    <div className="accordion-item">
                        <h2 className="accordion-header">
                            <button className="accordion-button" type="button" data-bs-toggle="collapse" data-bs-target="#collapseOne" aria-expanded="true" aria-controls="collapseOne">
                                What is included in your Umrah packages?
                            </button>
                        </h2>
                        <div id="collapseOne" className="accordion-collapse collapse show" data-bs-parent="#accordionExample">
                            <div className="accordion-body">
                                Our Umrah packages offer visas, accommodation, return flights, guided tours in Makkah and Madina, and on-ground support to make your pilgrimage smooth.
                            </div>
                        </div>
                    </div>
                    <div className="accordion-item">
                        <h2 className="accordion-header">
                            <button className="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#collapseTwo" aria-expanded="false" aria-controls="collapseTwo">
                                Are the Umrah packages ATOL-protected and fully licensed in the UK?
                            </button>
                        </h2>
                        <div id="collapseTwo" className="accordion-collapse collapse" data-bs-parent="#accordionExample">
                            <div className="accordion-body">
                                Yes, all our packages come under ATOL protection, which ensures safe payments and financial management through proper licensing travel arrangements in the UK
                            </div>
                        </div>
                    </div>
                    <div className="accordion-item">
                        <h2 className="accordion-header">
                            <button className="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#collapseThree" aria-expanded="false" aria-controls="collapseThree">
                                How much does an Umrah from the UK cost?
                            </button>
                        </h2>
                        <div id="collapseThree" className="accordion-collapse collapse" data-bs-parent="#accordionExample">
                            <div className="accordion-body">
                                The umrah cost usually depends on your travel dates, flights, room sharing, and the hotel's distance from the Holy places. We offer affordable packages, which include mid-range packages to luxury packages.
                            </div>
                        </div>
                    </div>
                    <div className="accordion-item">
                        <h2 className="accordion-header">
                            <button className="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#collapseFour" aria-expanded="false" aria-controls="collapseFour">
                                What documents and vaccinations are required for Umrah?
                            </button>
                        </h2>
                        <div id="collapseFour" className="accordion-collapse collapse" data-bs-parent="#accordionExample">
                            <div className="accordion-body">
                                A valid passport and proof of vaccinations, which include Meningococcal and COVID-19 vaccines. Our team will help you with the visa process documentation guidance.
                            </div>
                        </div>
                    </div>
                    <div className="accordion-item">
                        <h2 className="accordion-header">
                            <button className="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#collapseFive" aria-expanded="false" aria-controls="collapseFive">
                                Is a group guide or religious scholar included during Umrah?
                            </button>
                        </h2>
                        <div id="collapseFive" className="accordion-collapse collapse" data-bs-parent="#accordionExample">
                            <div className="accordion-body">
                                Yes, mostly packages include guided support or religious scholars to help pligrims to perform the umrah rituals correctly.
                            </div>
                        </div>
                    </div>
                </div>
                <h4 className="mt-4 mb-2">Begin Your Sacred Journey with Al Hijaz Tours</h4>
                <p className="mb-4">Your Umrah pilgrimage is a lifetime opportunity. With Al Hijaz Tours, every detail is handled professionally so you can focus on your devotion, reflection, and connection with Allah.</p>

            </div>
        </>
    );
}

export default page;
