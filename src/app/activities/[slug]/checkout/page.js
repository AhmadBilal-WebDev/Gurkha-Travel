'use client'
import React, { useEffect, useState } from 'react'
import { useActivityStore } from '@/components/Store/ActivityStore';
import { MdInfoOutline } from 'react-icons/md';
import Summery from '@/components/Activities/Checkout/Summery';
import DetailForm from '@/components/Activities/Checkout/DetailForm';
import './checkout.css';
import ActivityBookingSteps from '@/components/Activities/Listing/ActivityBookingSteps';

export const dynamic = 'force-dynamic';

export default function page() {
    const { selectedActivity } = useActivityStore();
    const [activityDetail, setActivityDetail] = useState({});

    useEffect(() => {
        setActivityDetail(selectedActivity);
    }, [selectedActivity]);

    return (
        <div className='activity-checkout-container'>
            <ActivityBookingSteps current={3} band />
            <div className='container'>
                <div className='row g-4 mt-1'>
                    <div className='col-lg-8 col-12 order-2 order-lg-1'>
                        <header className='checkout-page-header'>
                            <h1>Traveller details</h1>
                            <p>We only need the lead traveller. Your host will contact them on the day.</p>
                            <div className='checkout-passport-note' role='note'>
                                <MdInfoOutline className='checkout-passport-note-icon' aria-hidden='true' />
                                <p>
                                    Enter names <strong>exactly as they appear on the passport</strong>. Name changes may not be possible later.
                                </p>
                            </div>
                        </header>
                        <DetailForm activityDetail={activityDetail} />
                    </div>

                    <div className='col-lg-4 col-12 order-1 order-lg-2'>
                        <div className='checkout-sidebar'>
                            <Summery activityDetail={activityDetail} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
