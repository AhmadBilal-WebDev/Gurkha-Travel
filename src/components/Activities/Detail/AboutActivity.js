'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { FiCheck, FiInfo, FiMap } from 'react-icons/fi'
import { IoClose } from 'react-icons/io5'
import { ACTIVITY_PROVIDER_CODES } from '@/util/ProviderCodeList'
import styles from './AboutActivity.module.css'

const isActivityHotelbeds = (provider) =>
  provider === 'hotelbeds' || provider === ACTIVITY_PROVIDER_CODES.hotelbeds

const getYouTubeId = (url) => {
  const regExp = /(?:youtube\.com\/.*v=|youtu\.be\/)([^&]+)/
  const match = String(url || '').match(regExp)
  return match ? match[1] : null
}

const stripHtml = (value) =>
  String(value || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+\n/g, '\n')
    .replace(/\n\s+/g, '\n')
    .trim()

const extractListItems = (value) => {
  if (!value) return []

  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (!item) return ''
        if (typeof item === 'string') return stripHtml(item)
        return stripHtml(item.name || item.title || item.description || item.text || '')
      })
      .filter(Boolean)
  }

  const html = String(value)
  const listMatches = [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)]
  if (listMatches.length) {
    return listMatches.map((match) => stripHtml(match[1])).filter(Boolean)
  }

  return stripHtml(html)
    .split(/\n|•|·|;/)
    .map((item) => item.replace(/^[-–]\s*/, '').trim())
    .filter(Boolean)
}

const TABS = [
  { id: 'overview', label: 'Overview', icon: FiInfo },
  { id: 'itinerary', label: 'Itinerary', icon: FiMap },
  { id: 'included', label: 'Included / Excluded', icon: FiCheck },
]

export default function AboutActivity({ PackageDetail }) {
  const [activeTab, setActiveTab] = useState('overview')
  const [descExpanded, setDescExpanded] = useState(false)
  const [showViewMore, setShowViewMore] = useState(false)
  const descriptionContentRef = useRef(null)

  const itinerary = Array.isArray(PackageDetail?.what_to_expect) ? PackageDetail.what_to_expect : []
  const includedItems = useMemo(
    () => extractListItems(PackageDetail?.included_items),
    [PackageDetail?.included_items]
  )
  const excludedItems = useMemo(
    () => extractListItems(PackageDetail?.excluded_items),
    [PackageDetail?.excluded_items]
  )
  const youtubeId = PackageDetail?.youtube_video_link
    ? getYouTubeId(PackageDetail.youtube_video_link)
    : null
  const facilities = Array.isArray(PackageDetail?.facilities) ? PackageDetail.facilities : []

  useEffect(() => {
    setDescExpanded(false)
  }, [PackageDetail?.content])

  useEffect(() => {
    if (activeTab !== 'overview' || descExpanded) return
    if (!PackageDetail?.content) {
      setShowViewMore(false)
      return
    }

    const frame = requestAnimationFrame(() => {
      const contentElement = descriptionContentRef.current
      if (!contentElement) {
        setShowViewMore(false)
        return
      }
      setShowViewMore(contentElement.scrollHeight > contentElement.clientHeight + 1)
    })

    return () => cancelAnimationFrame(frame)
  }, [PackageDetail?.content, descExpanded, activeTab])

  return (
    <div className={styles.about}>
      <div className={styles.tabs} role="tablist" aria-label="About this activity">
        {TABS.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`${styles.tab}${isActive ? ` ${styles.tabActive}` : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {activeTab === 'overview' && (
        <div className={styles.panel} role="tabpanel">
          {PackageDetail?.content ? (
            <>
              <div
                ref={descriptionContentRef}
                className={`${styles.overviewText} ${descExpanded ? '' : styles.overviewCollapsed}`}
                dangerouslySetInnerHTML={{ __html: PackageDetail.content }}
              />
              {showViewMore && (
                <button
                  type="button"
                  className={styles.viewMore}
                  onClick={() => setDescExpanded((prev) => !prev)}
                >
                  {descExpanded ? 'See less' : 'See more'}
                </button>
              )}
            </>
          ) : (
            <p className={styles.emptyText}>No overview available.</p>
          )}

          {youtubeId && (
            <div className={styles.videoWrap}>
              <iframe
                src={`https://www.youtube.com/embed/${youtubeId}`}
                title="YouTube video"
                allowFullScreen
              />
            </div>
          )}

          {facilities.length > 0 && (
            <div className={styles.facilities}>
              <h5 className={styles.subHeading}>Facilities</h5>
              <p className={styles.subText}>Explore the facilities included in this package.</p>
              <div className={styles.facilityGrid}>
                {facilities.map((item, index) => (
                  <div key={index} className={styles.facilityItem}>
                    <span className={styles.facilityIcon} aria-hidden="true">
                      <FiCheck size={14} />
                    </span>
                    <span className={styles.facilityText}>{item?.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'itinerary' && (
        <div className={styles.panel} role="tabpanel">
          {itinerary.length > 0 ? (
            <ol className={styles.timeline}>
              {itinerary.map((item, index) => (
                <li key={index} className={styles.timelineItem}>
                  <span className={styles.timelineIndex}>{index + 1}</span>
                  <div className={styles.timelineBody}>
                    {item?.title && <h3 className={styles.timelineTitle}>{item.title}</h3>}
                    {item?.content && (
                      isActivityHotelbeds(PackageDetail?.provider) ? (
                        <div
                          className={styles.timelineText}
                          dangerouslySetInnerHTML={{ __html: item.content }}
                        />
                      ) : (
                        <p className={styles.timelineText}>{item.content}</p>
                      )
                    )}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className={styles.emptyText}>No itinerary information available.</p>
          )}
        </div>
      )}

      {activeTab === 'included' && (
        <div className={styles.panel} role="tabpanel">
          {includedItems.length > 0 || excludedItems.length > 0 ? (
            <div className={styles.includeGrid}>
              <ul className={styles.includeList}>
                {includedItems.map((item, index) => (
                  <li key={`in-${index}`} className={styles.includeItem}>
                    <FiCheck className={styles.includeIcon} aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <ul className={styles.includeList}>
                {excludedItems.map((item, index) => (
                  <li key={`ex-${index}`} className={styles.excludeItem}>
                    <IoClose className={styles.excludeIcon} aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className={styles.emptyText}>No included or excluded items available.</p>
          )}
        </div>
      )}
    </div>
  )
}
