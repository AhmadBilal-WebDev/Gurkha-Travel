'use client'

import { Tooltip } from '@mantine/core'
import { FaExclamation } from 'react-icons/fa'
import styles from './OverviewDetails.module.css'

const AIRLINE_ASSIGNED_MESSAGE =
    'The airline will randomly assign a seat. Travel buddies may not be able to sit together.'

export default function AirlineAssignedBadge() {
    return (
        <Tooltip
            label={AIRLINE_ASSIGNED_MESSAGE}
            withArrow
            multiline
            w={280}
            position="top"
            events={{ hover: true, focus: true, touch: true }}
        >
            <span className={styles.airlineBadge} tabIndex={0}>
                <span className={styles.airlineIcon}>
                    <FaExclamation />
                </span>
                Assigned by airline
            </span>
        </Tooltip>
    )
}
