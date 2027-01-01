'use client'
import React from 'react'
import { Timeline, Text } from '@mantine/core';
import { ACTIVITY_PROVIDER_CODES } from '@/util/ProviderCodeList';

/** hotelbeds and H00A0002B mean the same activity provider */
const isActivityHotelbeds = (provider) =>
  provider === 'hotelbeds' || provider === ACTIVITY_PROVIDER_CODES.hotelbeds;

export default function WhatExpect({ expectData , provider }) {
    return (
        <div>
            <section id="expectation" className="mb-5 mt-4">
                <h5 className="mb-0">What to Expect</h5>
                <p className='small text-muted'>What You Can Expect During the Experience</p>
                <hr />
                <Timeline active={expectData.length - 1} bulletSize={35} color="#1a7a3c" lineWidth={2}>
                    {expectData.map((item, index) => (
                        <Timeline.Item bullet={index + 1} title={item.title} key={index}>
                            <Text size="md">
                                {isActivityHotelbeds(provider) ? <div dangerouslySetInnerHTML={{ __html: item.content }} /> : item.content}
                                {/* {item.content} */}
                            </Text>
                        </Timeline.Item>
                    ))}

                </Timeline>
            </section>
        </div>
    )
}
