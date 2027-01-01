'use client'
import React, { useState, useMemo } from 'react'
import { FaAngleRight, FaRegQuestionCircle, FaPlane, FaHotel, FaPassport, FaCreditCard, FaMapMarkerAlt, FaPhoneAlt, FaEnvelope, FaCheckCircle } from 'react-icons/fa'
import { Accordion, Tabs } from '@mantine/core';
import { MdTravelExplore } from 'react-icons/md';
import { BsPersonCircle } from 'react-icons/bs';
import Link from 'next/link';
export default function FaqsList() {
    const [searchQuery, setSearchQuery] = useState('');
    const [activeTab, setActiveTab] = useState('all');

    const faqData = [
        {
            id: 'q1',
            category: 'general',
            question: 'What are the services offered by Al Hijaz Tours?',
            answer: 'Al Hijaz Tours offers complete Hajj and Umrah services, such as visa processing, flights, hotel bookings, ground transportation, guided tours, and Ziyarat tours, to be able to make the journey smooth and spiritually complete.',
            icon: <MdTravelExplore />
        },
        {
            id: 'q2',
            category: 'hajj',
            question: 'When am I supposed to book my Hajj package?',
            answer: 'Your Hajj package is better booked in advance. Advanced reservations guarantee a better room, and booked flights for Hajj.',
            icon: <FaPlane />
        },
        {
            id: 'q3',
            category: 'visa',
            question: 'What is the duration of the visa processing for Umrah?',
            answer: 'The accuracy of the documents and the approval of the Saudi authorities can bring the process of Umrah visa processing to 5-10 working days. We support each process to make sure that it is approved in time.',
            icon: <FaPassport />
        },
        {
            id: 'q4',
            category: 'booking',
            question: 'Is it possible to upgrade my hotel once it is booked?',
            answer: 'Yes. Upgrading of your hotel is also available after booking, depending on availability. With the assistance of our team, we will be able to choose alternatives that are comfortable to you and within your budget.',
            icon: <FaHotel />
        },
        {
            id: 'q5',
            category: 'general',
            question: 'Do you offer ground services at Hajj and Umrah?',
            answer: 'Yes, we have an entire ground package with airport transfers, intercity transport, and local travel in Makkah and Madinah to have a smooth stay.',
            icon: <FaMapMarkerAlt />
        },
        {
            id: 'q6',
            category: 'visa',
            question: 'Are children to be given a separate visa for Hajj or Umrah?',
            answer: 'Yes, each child should have their own visa. Every child has to possess an authentic passport and a visa application as per the Saudi regulations.',
            icon: <BsPersonCircle />
        },
        {
            id: 'q7',
            category: 'umrah',
            question: 'What Ziyarat are there in your packages?',
            answer: 'Our Ziyarat normally involves tours to major Islamic and historical places in Makkah and Madinah. This can be Jabal al-Noor, Jabal al-Thawr, Mina, Muzdalifah, and Arafat in Makkah. Madinah Ziyarat commonly encompasses Masjid Quba, Masjid Qiblatain, Jannat al-Baqi, and Uhud, but the places can vary according to the packages.',
            icon: <FaMapMarkerAlt />
        },
        {
            id: 'q8',
            category: 'umrah',
            question: 'What are the things to do before going to Umrah?',
            answer: 'You must take your passport and your visa papers, visit orientation programs, learn the rituals of Umrah, pack the right clothes, and take necessary vaccinations before travelling.',
            icon: <FaCheckCircle />
        },
        {
            id: 'q9',
            category: 'general',
            question: 'Do you include accommodations in the packages?',
            answer: 'Yes. Our hotels are in strategic locations, close to the Haram in Makkah and Madinah, and are either comfortable or premium, depending on the package that you have chosen.',
            icon: <FaHotel />
        },
        {
            id: 'q10',
            category: 'booking',
            question: 'What is the booking procedure for my Hajj or Umrah package?',
            answer: 'Booking is easy; make a call to Al Hijaz Tours on our site, by phone, or at the office. Your pilgrimage planning will be easy, as our advisors will be directing you through the whole process.',
            icon: <FaCreditCard />
        }
    ];

    const filteredFaqs = useMemo(() => {
        let filtered = faqData;

        // Filter by category
        if (activeTab !== 'all') {
            filtered = filtered.filter(faq => faq.category === activeTab);
        }

        // Filter by search query
        if (searchQuery.trim()) {
            filtered = filtered.filter(faq =>
                faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
                faq.answer.toLowerCase().includes(searchQuery.toLowerCase())
            );
        }

        return filtered;
    }, [activeTab, searchQuery]);

    return (
        <div>
            {/* Hero Section */}
            <section className="page-title-section breadcrum-bg text-center d-flex align-items-center justify-content-center m-2 position-relative" style={{ minHeight: '350px' , borderRadius : '20px' }}>
                <div style={{ borderRadius: '20px' }} className='page-title-overlay'></div>
                <div className="container position-relative" style={{ zIndex: 2 }}>
                    <div className="mb-3">
                        <FaRegQuestionCircle style={{ fontSize: '3rem', opacity: 0.9 }} className="text-white mb-3" />
                    </div>
                    <h1 className="text-white fw-bold mb-3">Frequently Asked Questions</h1>
                    <div className="breadcrumb-nav">
                        <span className="text-white">Home</span> <FaAngleRight className="mx-2" /> <span className="text-white-50">FAQs</span>
                    </div>
                </div>
            </section>

            {/* Main FAQ Section */}
            <div className='container my-5 pb-5 faqs-page'>
                {/* Category Tabs */}
                <div className="mb-4">
                    <Tabs value={activeTab} onChange={setActiveTab} className="faq-tabs border-0">
                        <Tabs.List className="justify-content-center flex-wrap border-0 mb-4">
                            <Tabs.Tab 
                                value="all" 
                                leftSection={<FaRegQuestionCircle />}
                                className="px-4 py-2"
                            >
                                All Questions
                            </Tabs.Tab>
                            <Tabs.Tab 
                                value="general" 
                                leftSection={<MdTravelExplore />}
                                className="px-4 py-2"
                            >
                                General
                            </Tabs.Tab>
                            <Tabs.Tab 
                                value="hajj" 
                                leftSection={<FaPlane />}
                                className="px-4 py-2"
                            >
                                Hajj
                            </Tabs.Tab>
                            <Tabs.Tab 
                                value="umrah" 
                                leftSection={<FaMapMarkerAlt />}
                                className="px-4 py-2"
                            >
                                Umrah
                            </Tabs.Tab>
                            <Tabs.Tab 
                                value="visa" 
                                leftSection={<FaPassport />}
                                className="px-4 py-2"
                            >
                                Visa & Documents
                            </Tabs.Tab>
                            <Tabs.Tab 
                                value="booking" 
                                leftSection={<FaCreditCard />}
                                className="px-4 py-2"
                            >
                                Booking
                            </Tabs.Tab>
                        </Tabs.List>
                    </Tabs>
                </div>

                {/* FAQ Accordion */}
                <div className='row justify-content-center'>
                    <div className='col-lg-10'>
                            <Accordion
                                defaultValue="q1"
                                radius="lg"
                                variant="separated"
                                classNames={{
                                    item: 'faq-item shadow-sm mb-3 border',
                                    control: 'faq-control',
                                    panel: 'faq-panel'
                                }}
                            >
                                {filteredFaqs.map((faq) => (
                                    <Accordion.Item key={faq.id} value={faq.id}>
                                        <Accordion.Control icon={<span className="text-success me-2" style={{ fontSize: '1.3rem' }}>{faq.icon}</span>}>
                                            <span className="fw-semibold">{faq.question}</span>
                                        </Accordion.Control>
                                        <Accordion.Panel>
                                            <p className="text-muted mb-0" style={{ lineHeight: '1.8' }}>
                                                {faq.answer}
                                            </p>
                                        </Accordion.Panel>
                                    </Accordion.Item>
                                ))}
                            </Accordion>
                    </div>
                </div>
            </div>

            {/* Contact Section */}
            <section className="bg-light py-5 border-top">
                <div className="container">
                    <div className="row justify-content-center text-center">
                        <div className="col-lg-8">
                            <h3 className="fw-bold mb-3">Still Have Questions?</h3>
                            <p className="text-muted mb-4">
                                Can't find the answer you're looking for? Our customer support team is here to help you 24/7.
                            </p>
                            <div className="row justify-content-center g-3">
                                <div className="col-md-4">
                                    <div className="card border-0 shadow-sm h-100 hover-lift">
                                        <div className="card-body p-4">
                                            <FaPhoneAlt className="text-success mb-3" style={{ fontSize: '2rem' }} />
                                            <h6 className="fw-semibold mb-2">Phone Support</h6>
                                            <a href="tel:01217772522" className="text-decoration-none">
                                                <p className="text-muted small mb-0">0121 777 2522</p>
                                            </a>
                                        </div>
                                    </div>
                                </div>
                                <div className="col-md-4">
                                    <div className="card border-0 shadow-sm h-100 hover-lift">
                                        <div className="card-body p-4">
                                            <FaEnvelope className="text-success mb-3" style={{ fontSize: '2rem' }} />
                                            <h6 className="fw-semibold mb-2">Email Us</h6>
                                            <a href="mailto:info@alhijaztours.net" className="text-decoration-none">
                                                <p className="text-muted small mb-0">info@alhijaztours.net</p>
                                            </a>
                                        </div>
                                    </div>
                                </div>
                                <div className="col-md-4">
                                    <div className="card border-0 shadow-sm h-100 hover-lift">
                                        <div className="card-body p-4">
                                            <FaRegQuestionCircle className="text-success mb-3" style={{ fontSize: '2rem' }} />
                                            <h6 className="fw-semibold mb-2">Contact Form</h6>
                                            <Link href="/contact-us" className="text-decoration-none">
                                                <button className="btn btn-success btn-sm mt-2">Get in Touch</button>
                                            </Link>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <style jsx>{`
                .faq-item {
                    background: white;
                    transition: all 0.3s ease;
                }
                .faq-item:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.1) !important;
                }
                .faq-control {
                    padding: 1.25rem 1.5rem;
                    font-size: 1.05rem;
                }
                .faq-panel {
                    padding: 1.25rem 1.5rem;
                }
                .hover-lift {
                    transition: all 0.3s ease;
                }
                .hover-lift:hover {
                    transform: translateY(-5px);
                    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15) !important;
                }
                :global(.faq-tabs .mantine-Tabs-tab) {
                    border: 1px solid #dee2e6;
                    border-radius: 50px;
                    margin: 0.25rem;
                    transition: all 0.3s ease;
                }
                :global(.faq-tabs .mantine-Tabs-tab:hover) {
                    background-color: #f8f9fa;
                    border-color: #198754;
                }
                :global(.faq-tabs .mantine-Tabs-tab[data-active]) {
                    background-color: #198754;
                    color: white;
                    border-color: #198754;
                }
                :global(.faq-tabs .mantine-Tabs-tab[data-active]:hover) {
                    background-color: #157347;
                }
            `}</style>
        </div>
    )
}
