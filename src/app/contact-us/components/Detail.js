import React from 'react'
import styles from "../ContactUs.module.css";
import { BsPinMapFill , BsEnvelopeOpen , BsTelephoneFill , BsClockHistory, BsFacebook , BsTwitterX, BsInstagram, BsYoutube, BsLinkedin, BsTiktok } from 'react-icons/bs';
export default function Detail() {
  return (
    <div className={styles.contactdetail}>
      <div className={styles.infodiv}>
        <div className={`${styles.infoheader} mb-4`}>
          <h3 className='fw-bolds'>Contact Information</h3>
          <p>
            Do you have any questions about our Hajj or Umrah packages, or need any guidance while planning your trip? The Al Hijaz Tours team is here to help you with expert advice and travel plans that are just for you. Call us and plan your next trip, and get affordable package deals for a smooth and meaningful journey.
          </p>
        </div>

        <div className={styles.contactinfocard}>
          <div className={styles.infocard}>
            <div className={styles.iconcontainer}>
              <BsPinMapFill/>
            </div>
            <div className="card-content">
              <h4>Our Location</h4>
              <p>693a Stratford Road Birmingham B11 4DX, UK</p>
            </div>
          </div>

          <div className={styles.infocard}>
            <div className={styles.iconcontainer}>
              <BsEnvelopeOpen/>
            </div>
            <div className="card-content">
              <h4>Email Us</h4>
              <a href="mailto:info@alhijaztours.net" className="text-decoration-none text-white">info@alhijaztours.net</a>
            </div>
          </div>

          <div className={styles.infocard}>
            <div className={styles.iconcontainer}>
              <BsTelephoneFill/>
            </div>
            <div className="card-content">
              <h4>Call Us</h4>
              <a href="tel:01217772522" className="text-decoration-none text-white">0121 777 2522</a>
            </div>
          </div>

          <div className={styles.infocard}>
            <div className={styles.iconcontainer}>
              <BsClockHistory/>
            </div>
            <div className="card-content">
              <h4>Working Hours</h4>
              <p>Monday-Friday: 9AM - 6PM</p>
            </div>
          </div>
        </div>

        <div className={`mt-5 text-center ${styles.contactsocialLinks}`}>
          <h5>Follow Us</h5>
          <div className={styles.socialicons}>
            <a href="https://www.facebook.com/alhijaztoursbirmingham"><BsFacebook/></a>
            <a href="https://www.instagram.com/alhijaz.tours"><BsInstagram/></a>
            <a href="https://www.linkedin.com/company/alhijaztours/"><BsLinkedin/></a>
             <a href="https://www.tiktok.com/@alhijaztours"><BsTiktok/></a>
          </div>
        </div>
      </div>
    </div>
  )
}
