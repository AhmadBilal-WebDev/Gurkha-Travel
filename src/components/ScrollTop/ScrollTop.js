'use client'
import React from 'react';
import AnchorLink from 'react-anchor-link-smooth-scroll'
import style from './style.module.css'
import { FaArrowUp } from "react-icons/fa";
import { usePathname } from 'next/navigation';

/** Top-level routes that are not package category/detail pages */
const NON_PACKAGE_ROOTS = new Set([
    'hotels',
    'flights',
    'activities',
    'transfers',
    'blogs',
    'blog',
    'contact-us',
    'about-us',
    'hajj',
    'hajj-package',
    'holiday-packages',
    'umrah-getaway',
    'media',
    'my-bookings',
    'login',
    'register',
    'dashboard',
    'cookie-policy',
    'privacy-policy',
    'terms-and-conditions',
    'search',
]);

function hasPackageStickyBar(pathname) {
    if (!pathname) return false;
    const parts = pathname.split('/').filter(Boolean);
    if (parts.includes('checkout') || parts.includes('selection')) return true;
    // Package listing (/category) or detail (/category/package-slug)
    if (parts.length >= 1 && parts.length <= 2 && !NON_PACKAGE_ROOTS.has(parts[0])) {
        return true;
    }
    return false;
}

const ScrollTop = () => {
    const pathname = usePathname();
    const lastSegment = pathname?.split("/");
    const hideLayout = lastSegment && (lastSegment.includes("voucher") || lastSegment.includes("invoice"));
    const raiseAboveSticky = hasPackageStickyBar(pathname);

    return (
        <ul
            className={`${style.smothscroll} ${raiseAboveSticky ? style.aboveStickyBar : ''}`}
        >
            {hideLayout ? null : (
                <li><AnchorLink href='#scrool'><i className="ti-arrow-up"><FaArrowUp /></i></AnchorLink></li>
            )}
        </ul>

    )
}

export default ScrollTop;
