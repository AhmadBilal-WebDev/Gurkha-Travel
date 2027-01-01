'use client'
import styles from '../../../hotels/invoice/[id]/Invoice.module.css'
import localStyles from './invoice.module.css'
import VoucherStyles from '../../voucher/[id]/voucher.module.css'
import moment from "moment";
import Image from "next/image";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import HotelInvoiceLoader from "@/components/Loader/HotelInvoiceLoader";
import { FaFileInvoice, FaHome, FaPhone, FaEnvelope, FaGlobe, FaCar, FaUserFriends, FaSuitcase, FaMapMarkedAlt } from "react-icons/fa";
import Link from "next/link";
import { PiDownloadSimpleThin } from 'react-icons/pi'
import { Tooltip } from '@mantine/core'

export default function Page() {
  const { id } = useParams();
  const ref = useRef();
  const [invoiceDetail, setInvoiceDetail] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    fetchDetails();
  }, [id]);

  const fetchDetails = async () => {
    setIsLoading(true);
    try {
      const responses = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/transfers/booking/details`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ booking_reference: id })
      });
      const res = await responses.json();
      setIsLoading(false);
      if (res.success) {
        setInvoiceDetail(res?.data);
      } else {
        setErrorMessage(res?.message)
      }
    } catch (err) {
      setIsLoading(false);
      console.error("Error fetching transfer details:", err);
    }
  };

  function capitalize(text) {
    if (!text) return "";
    const s = String(text).replace(/-/g, ' ');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function convertToCustomerCurrency(price) {
    if (!price || !invoiceDetail.pricing?.supplier_to_display_rate) return Number(price || 0).toFixed(2);
    if (invoiceDetail.pricing?.supplier_currency === invoiceDetail.pricing?.display_currency) {
      return Number(price).toFixed(2);
    }
    const convertedPrice = Number(price) * Number(invoiceDetail.pricing?.supplier_to_display_rate);
    return convertedPrice.toFixed(2);
  }

  const formatPickupTime = (time) => {
    if (!time) return '';
    const parsed = moment(time, ['HH:mm:ss', 'HH:mm'], true);
    return parsed.isValid() ? parsed.format('hh:mm A') : time;
  };

  // Normalize transfer payload (API uses selected_transfers; keep transfer as fallback)
  const rawTransfer =
    invoiceDetail?.selected_transfers ||
    invoiceDetail?.transfer ||
    {};
  const transfer = Array.isArray(rawTransfer) ? (rawTransfer[0] || {}) : rawTransfer;
  const criteria = invoiceDetail?.booking_criteria || {};
  const vehicle = invoiceDetail?.vehicle_details || {};
  const vehicleCategory =
    invoiceDetail?.vehiclecategory ||
    invoiceDetail?.vehicle_category ||
    {};
  const lead = invoiceDetail?.lead_passenger || {};
  const pricing = invoiceDetail?.pricing || {};
  const pax = transfer?.paxes_distribution || {};

  const getBookedExtras = () => {
    const lists = [
      invoiceDetail?.selected_extras,
      transfer?.selected_extras,
      transfer?.extras,
    ];
    for (const list of lists) {
      if (!Array.isArray(list) || !list.length) continue;
      const withUnits = list.filter((extra) => Number(extra?.units || 0) > 0);
      if (withUnits.length) return withUnits;
      if (list === invoiceDetail?.selected_extras || list === transfer?.selected_extras) {
        return list.map((extra) => ({ ...extra, units: extra?.units ?? 1 }));
      }
    }
    return [];
  };
  const bookedExtras = getBookedExtras();
  // API amount is per single unit — multiply by units for line total
  const extrasTotal = bookedExtras.reduce(
    (sum, extra) => sum + Number(extra?.amount || 0) * Number(extra?.units || 1),
    0
  );

  const tripType = transfer?.trip_type || criteria?.transfer_type || '';
  const pickupLocation =
    invoiceDetail?.exact_pickup_point ||
    criteria?.pickup_location ||
    transfer?.from?.description ||
    '—';
  const dropoffLocation =
    invoiceDetail?.exact_dropoff_point ||
    criteria?.dropoff_location ||
    transfer?.to?.description ||
    '—';
  const pickupDate = criteria?.pickup_date || transfer?.pickup_date;
  const pickupTime = criteria?.pickup_time || transfer?.pickup_time;
  const dropoffDate = criteria?.dropoff_date || transfer?.dropoff_date;
  const dropoffTime = criteria?.dropoff_time || transfer?.dropoff_time;

  const vehicleName =
    vehicle?.name ||
    transfer?.vehicle_name ||
    transfer?.vehicle?.name ||
    vehicleCategory?.name ||
    '—';
  const vehicleCategoryName =
    vehicleCategory?.name ||
    transfer?.vehicle_category ||
    transfer?.vehicle?.category_name ||
    vehicle?.category ||
    '';
  const passengerCapacity =
    vehicle?.passenger_capacity ??
    vehicle?.max_pax ??
    vehicleCategory?.max_capacity ??
    transfer?.service_information?.find((s) => s.id === 'MAXPAX')?.value ??
    'N/A';
  const luggageCapacity =
    vehicle?.luggage_capacity ??
    vehicleCategory?.luguage_capacity ??
    vehicleCategory?.luggage_capacity ??
    transfer?.service_information?.find((s) => s.id === 'LUGGAGE')?.value ??
    'N/A';
  const totalPassengers =
    pax?.total ||
    criteria?.passengers ||
    (1 + (invoiceDetail?.guest_details?.length || 0)) ||
    1;
  const displayAmount =
    pricing?.amount_in_display_currency ??
    pricing?.amount_after_exchange ??
    pricing?.final_amount ??
    transfer?.fare ??
    0;
  // Vehicle line price from selected_transfers.fare only (not full booking total)
  const transferFare = Number(transfer?.fare || 0);
  const displayCurrency =
    pricing?.display_currency ||
    pricing?.customer_currency ||
    pricing?.currency ||
    transfer?.currency ||
    '';

  const isMultiLocation =
    tripType === 'all-around' ||
    tripType === 'all-round' ||
    tripType === 'return';

  return (
    <div>
      <div className={styles.invoicecontainerwrap}>
        <div className={styles.invoicecontainer}>
          {isLoading ? (
            <div className={styles.themeholyinvoice}>
              <HotelInvoiceLoader />
            </div>
          ) : errorMessage ? (
            <div className="alert alert-danger">{errorMessage}</div>
          ) : (
            <div>
              {/* ── Action buttons ── */}
              <div className={styles.invoiceprintbutton}>
                <Tooltip label='Print Invoice' color="blue">
                  <div onClick={() => window.print()} className="bg-primary-subtle cursor-pointer p-2 text-primary rounded">
                    <PiDownloadSimpleThin size={25} />
                  </div>
                </Tooltip>
                <Tooltip label='View Voucher' color="teal">
                  <Link href={`/transfers/voucher/${invoiceDetail?.invoice_number}`}>
                    <div className="bg-info-subtle cursor-pointer p-2 text-info rounded mt-2">
                      <FaFileInvoice size={22} />
                    </div>
                  </Link>
                </Tooltip>
                <Tooltip label='Go Home' color="green">
                  <Link href='/'>
                    <div className="bg-success-subtle cursor-pointer p-2 text-success rounded mt-2">
                      <FaHome size={25} />
                    </div>
                  </Link>
                </Tooltip>
              </div>

              <div ref={ref} id="invoice" className={styles.themeholyinvoice}>

                {/* ── HEADER ── */}
                <div className={styles.invHeader}>
                  <div className={styles.invHeaderLeft}>
                    <div className={`${styles.invHeaderLogo} text-center`}>
                      <Image src='/images/logoblack.png' height={100} width={150} className="h-auto" quality={100} alt="Logo" />
                    </div>
                    <div className={styles.invHeaderMeta}>
                      <span>
                        Date:{' '}
                        <b>
                          {invoiceDetail?.created_at
                            ? moment(invoiceDetail.created_at).format('DD-MM-YYYY')
                            : invoiceDetail?.voucher?.creation_date
                              ? moment(invoiceDetail.voucher.creation_date).format('DD-MM-YYYY')
                              : '—'}
                        </b>
                      </span>
                      <span>Ref: <b>{invoiceDetail?.booking_reference}</b></span>
                      {invoiceDetail?.invoice_number && (
                        <span>Invoice: <b>{invoiceDetail.invoice_number}</b></span>
                      )}
                    </div>
                    <div className={styles.invHeaderTitle}>INVOICE</div>
                  </div>

                  <div className={styles.invHeaderRight}>
                    <div className={styles.invBookingFor}>Booking For:</div>
                    <div className={styles.invGuestName}>
                      {lead?.title ? `${lead.title} ` : ''}
                      {lead?.first_name} {lead?.last_name}
                    </div>
                    <div className={styles.invHeaderDivider}></div>
                    <div className={styles.invContactInfo}>
                      {lead?.email && <p>{lead.email}</p>}
                      {lead?.phone_number && <p>{lead.phone_number}</p>}
                      {lead?.address && <p>{lead.address}</p>}
                      {lead?.country && <p>{lead.country}</p>}
                      {lead?.gender && <p>{capitalize(lead.gender)}</p>}
                    </div>
                    <div className={styles.invHeaderDivider}></div>
                    <div className={styles.invStatusRow}>
                      <span className={`${styles.invStatusBadge} ${invoiceDetail?.booking_status === 'confirmed' ? styles.confirmedStatus : invoiceDetail?.booking_status === 'cancelled' ? styles.cancelledStatus : styles.pandingStatus}`}>
                        STATUS: {invoiceDetail?.booking_status?.toUpperCase()}
                      </span>
                      <br />
                      {invoiceDetail?.payment_status && (
                        <span className={`${styles.confirmedBadge} ${styles.invStatusBadge} ms-1 ${styles[`payment_${invoiceDetail.payment_status.toLowerCase()}`]}`}>
                          Payment: {invoiceDetail.payment_status.toUpperCase()}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* ── CONTENT ── */}
                <div className={styles.downloadinner}>

                  {/* ── JOURNEY DETAILS ── */}
                  <div className={`${styles.accomBlock} ${localStyles.transferDetailsBlock} mb-3`}>
                    <div className={`${styles.accomHeader} ${localStyles.transferDetailsHeader}`}>
                      <span className={styles.accomTitle}>• Transfer Details</span>
                      <span className={`${styles.accomCity} ${localStyles.transferTripType}`}>
                        {capitalize(tripType)}
                      </span>
                    </div>
                    <div className={styles.accomDivider}></div>
                  </div>

                  <div className={VoucherStyles.sectionBlock}>
                    <div className={VoucherStyles.sectionHeader}>
                      <div className="d-flex align-items-center gap-2">
                        <span className={VoucherStyles.sectionIconWrap}><FaCar size={13} /></span>
                        PICKUP &amp; DROPOFF
                      </div>
                    </div>
                    <div className={VoucherStyles.segmentsWrapper}>
                      <div className={VoucherStyles.flightSegmentCard}>
                        <div className={VoucherStyles.routeGrid}>
                          <div className={VoucherStyles.routeStation}>
                            <p className={VoucherStyles.routeCity}>PICKUP</p>
                            <p className={VoucherStyles.routeAirport}>{pickupLocation}</p>
                            <p className={VoucherStyles.routeTime}>
                              {pickupDate ? moment(pickupDate).format('DD MMM YYYY') : ''}
                              {pickupTime ? ` · ${formatPickupTime(pickupTime)}` : ''}
                            </p>
                          </div>
                          <div className={VoucherStyles.routeArrow}>
                            <span className={VoucherStyles.durationLabel}>{capitalize(tripType)}</span>
                            <div className={VoucherStyles.arrowLine}>
                              <FaCar className={VoucherStyles.planeIcon} />
                            </div>
                          </div>
                          <div className={`${VoucherStyles.routeStation} ${VoucherStyles.routeStationRight}`}>
                            <p className={VoucherStyles.routeCity}>DROPOFF</p>
                            <p className={VoucherStyles.routeAirport}>{dropoffLocation}</p>
                            {dropoffDate && (
                              <p className={VoucherStyles.routeTime}>
                                {moment(dropoffDate).format('DD MMM YYYY')}
                                {dropoffTime ? ` · ${formatPickupTime(dropoffTime)}` : ''}
                              </p>
                            )}
                          </div>
                        </div>
                        {invoiceDetail?.flight_number && (
                          <div className="mt-1 px-3 py-2" style={{ background: '#f8f9fa', borderRadius: '4px', fontSize: '0.9rem' }}>
                            <strong>Flight Number:</strong> {invoiceDetail.flight_number}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* ── MULTIPLE LOCATIONS (return / all-round) ── */}
                  {isMultiLocation && Array.isArray(transfer?.locations) && transfer.locations.length > 0 && (
                    <div className={VoucherStyles.sectionBlock} style={{ marginTop: '12px' }}>
                      <div className={VoucherStyles.sectionHeader}>
                        <div className="d-flex align-items-center gap-2">
                          <span className={VoucherStyles.sectionIconWrap}><FaMapMarkedAlt size={13} /></span>
                          MULTIPLE LOCATIONS
                        </div>
                      </div>
                      <div className={VoucherStyles.segmentsWrapper}>
                        {transfer.locations.map((location, index) => (
                          <div key={index} className={VoucherStyles.flightSegmentCard}>
                            <div className={VoucherStyles.routeGrid}>
                              <div className={VoucherStyles.routeStation}>
                                <p className={VoucherStyles.routeCity}>PICKUP</p>
                                <p className={VoucherStyles.routeAirport}>{location.pickup_address || location.pickup || '—'}</p>
                              </div>
                              <div className={VoucherStyles.routeArrow}>
                                <span className={VoucherStyles.durationLabel}>{tripType === 'return' ? '' : `Stop ${index + 1}`}</span>
                                <div className={VoucherStyles.arrowLine}>
                                  <FaCar className={VoucherStyles.planeIcon} />
                                </div>
                              </div>
                              <div className={`${VoucherStyles.routeStation} ${VoucherStyles.routeStationRight}`}>
                                <p className={VoucherStyles.routeCity}>DROPOFF</p>
                                <p className={VoucherStyles.routeAirport}>{location.dropoff_address || location.dropoff || '—'}</p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* ── VEHICLE DETAILS ── */}
                  <div className={`${styles.accomBlock} `}>
                    <div className={styles.accomHeader}>
                      <span className={styles.accomTitle}>• Vehicle Details</span>
                      {vehicleCategoryName && (
                        <span className={styles.accomCity}>{vehicleCategoryName}</span>
                      )}
                    </div>
                    <div className={styles.accomDivider}></div>
                    <div className={localStyles.tableResponsive}>
                      <table className={`${styles.invoicetable} ${localStyles.mobileTable} w-100`}>
                        <thead>
                          <tr>
                            <th>Vehicle</th>
                            <th>Category</th>
                            <th>Transfer Type</th>
                            <th><FaUserFriends size={12} style={{ marginRight: 4 }} />Passengers</th>
                            <th><FaSuitcase size={12} style={{ marginRight: 4 }} />Luggage</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td data-label="Vehicle"><strong>{vehicleName}</strong></td>
                            <td data-label="Category">{vehicleCategoryName || '—'}</td>
                            <td data-label="Transfer Type">{capitalize(tripType)}</td>
                            <td data-label="Passengers">{passengerCapacity}</td>
                            <td data-label="Luggage">{luggageCapacity}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                    {(vehicle?.transmission_type || vehicle?.vehicle_description) && (
                      <div className="mt-2 px-1" style={{ fontSize: '0.85rem', color: '#555' }}>
                        {vehicle?.transmission_type && (
                          <p className="mb-1"><strong>Transmission:</strong> {vehicle.transmission_type}</p>
                        )}
                        {vehicle?.vehicle_description && (
                          <p className="mb-0">{vehicle.vehicle_description}</p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* ── EXTRA SERVICES ── */}
                  {bookedExtras.length > 0 && (
                    <div className={`${styles.accomBlock} mt-2`}>
                      <div className={styles.accomHeader}>
                        <span className={styles.accomTitle}>• Extras</span>
                      </div>
                      <div className={styles.accomDivider}></div>
                      <div className={localStyles.tableResponsive}>
                        <table className={`${styles.invoicetable} ${localStyles.mobileTable} w-100`}>
                          <thead>
                            <tr>
                              <th>Service</th>
                              <th>Units</th>
                              <th>Unit Price</th>
                              <th className="text-end">Total</th>
                            </tr>
                          </thead>
                          <tbody>
                            {bookedExtras.map((extra, index) => {
                              const units = Number(extra?.units || 1) || 1;
                              const unitPrice = Number(extra?.amount || 0);
                              const lineTotal = unitPrice * units;
                              return (
                                <tr key={extra?.code || index}>
                                  <td data-label="Service">
                                    <strong>{extra?.name || extra?.type || 'Extra'}</strong>
                                  </td>
                                  <td data-label="Units">{units}</td>
                                  <td data-label="Unit Price">
                                    {displayCurrency} {convertToCustomerCurrency(unitPrice)}
                                  </td>
                                  <td data-label="Total" className="text-end">
                                    {displayCurrency} {convertToCustomerCurrency(lineTotal)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* ── PASSENGER DETAILS ── */}
                  <div className={`${styles.accomBlock} mt-2`}>
                    <div className={styles.accomHeader}>
                      <span className={styles.accomTitle}>• Passenger Details</span>
                      
                    </div>
                    <div className={styles.accomDivider}></div>
                    <div className={localStyles.tableResponsive}>
                      <table className={`${styles.invoicetable} ${localStyles.mobileTable} w-100`}>
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>Full Name</th>
                            <th>Email</th>
                            <th>Phone</th>
                            <th>Gender</th>
                            <th>Country</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td data-label="#">1</td>
                            <td data-label="Full Name">
                              <strong>
                                {lead?.title ? `${lead.title} ` : ''}
                                {lead?.first_name} {lead?.last_name}
                              </strong>
                            </td>
                            <td data-label="Email">{lead?.email || '—'}</td>
                            <td data-label="Phone">{lead?.phone_number || '—'}</td>
                            <td data-label="Gender">{capitalize(lead?.gender) || '—'}</td>
                            <td data-label="Country">{lead?.country || '—'}</td>
                          </tr>
                          {invoiceDetail?.guest_details?.map((guest, index) => (
                            <tr key={index}>
                              <td data-label="#">{index + 2}</td>
                              <td data-label="Full Name">
                                <strong>
                                  {guest.title ? `${guest.title} ` : ''}
                                  {guest.first_name} {guest.last_name}
                                </strong>
                              </td>
                              <td data-label="Email">{guest.email || '—'}</td>
                              <td data-label="Phone">{guest.phone_number || guest.phone || '—'}</td>
                              <td data-label="Gender">{capitalize(guest.gender) || '—'}</td>
                              <td data-label="Country">{guest.country || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {(pax?.adults != null || pax?.children != null || pax?.infants != null) && (
                      <p className="mb-0 mt-2 px-1" style={{ fontSize: '0.85rem', color: '#555' }}>
                        <strong>Total Pax:</strong>{' '}
                        {Number(pax.adults || 0)} Adult{Number(pax.adults || 0) !== 1 ? 's' : ''}
                        {Number(pax.children || 0) > 0 && `, ${pax.children} Child${Number(pax.children) !== 1 ? 'ren' : ''}`}
                        {Number(pax.infants || 0) > 0 && `, ${pax.infants} Infant${Number(pax.infants) !== 1 ? 's' : ''}`}
                      </p>
                    )}
                  </div>

                  {/* ── PAYMENT SUMMARY ── */}
                  <div className="text-end mt-3">
                    <table className={`${styles.totaltable} w-100`}>
                      <tbody>
                        {bookedExtras.length > 0 && (
                          <>
                            <tr>
                              <td>
                                Transfer: {displayCurrency}{' '}
                                {convertToCustomerCurrency(transferFare)}
                              </td>
                            </tr>
                            <tr>
                              <td>
                                Extra Services: {displayCurrency}{' '}
                                {convertToCustomerCurrency(extrasTotal)}
                              </td>
                            </tr>
                          </>
                        )}
                        <tr>
                          <td>Subtotal: {displayCurrency} {Number(displayAmount).toFixed(2)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className={styles.invTotalSection}>
                    <div className={styles.invTotalLabel}>Total:</div>
                    <div className={styles.invTotalAmount}>
                      {displayCurrency} {Number(displayAmount).toFixed(2)}
                    </div>
                    <span className='small'>Included VAT and Taxes</span>
                  </div>

                  {/* ── Cancellation Policy ── */}
                  {invoiceDetail?.cancellation_policies?.cancel_policy && (
                    <div className={styles.sectionBlock}>
                      <div className="d-flex fw-bold align-items-center mt-2 gap-2">
                        Cancellation Policy
                      </div>
                      <div className="p-2">
                        {invoiceDetail.cancellation_policies.cancel_policy === 'refundable' ? (
                          <>
                            {invoiceDetail.cancellation_policies.policies?.length > 0 && (
                              <ul className="mb-0 ps-3" style={{ fontSize: '0.85rem' }}>
                                {invoiceDetail.cancellation_policies.policies.map((policy, idx) => (
                                  <li key={idx} style={{ marginBottom: '4px' }}>
                                    If cancelled from <strong>{moment(policy.from).format('DD MMM YYYY')}</strong>, a cancellation fee of{' '}
                                    <strong style={{ color: '#dc3545' }}>
                                      {displayCurrency} {convertToCustomerCurrency(policy.amount)}
                                    </strong> will be charged.
                                  </li>
                                ))}
                              </ul>
                            )}
                          </>
                        ) : (
                          <p className="mb-0" style={{ fontSize: '0.875rem', color: '#dc3545', fontWeight: 600 }}>
                            This transfer is non-refundable. No refund will be issued in case of cancellation.
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  <div className={styles.invTotalDivider}></div>

                  {invoiceDetail?.special_request && (
                    <>
                      <div className={styles.invTotalNote}>
                        <b>Special Request</b>
                        <p>{invoiceDetail.special_request}</p>
                      </div>
                      <div className={styles.invTotalDivider}></div>
                    </>
                  )}

                  <div className={styles.invTotalNote}>
                    <b>Important Information</b>
                    <ul style={{ paddingLeft: '18px', marginTop: '8px' }}>
                      <li style={{ fontSize: '0.88rem', color: '#555', marginBottom: '5px' }}>Please be ready at the pickup location at least 15 minutes before the scheduled pickup time.</li>
                      <li style={{ fontSize: '0.88rem', color: '#555', marginBottom: '5px' }}>Ensure your contact details are accurate so the driver can reach you.</li>
                      <li style={{ fontSize: '0.88rem', color: '#555', marginBottom: '5px' }}>The driver will wait up to 30 minutes after the scheduled pickup time.</li>
                      <li style={{ fontSize: '0.88rem', color: '#555', marginBottom: '5px' }}>Luggage allowance is subject to the vehicle capacity confirmed at the time of booking.</li>
                      <li style={{ fontSize: '0.88rem', color: '#555', marginBottom: '5px' }}>This booking confirmation is non-transferable and must be presented to the driver.</li>
                    </ul>
                  </div>
                  <div className={styles.invTotalDivider}></div>
                </div>

                <div className="text-end mt-4 mb-4 me-3">
                  <p className="mb-0">Thanks, and Best Regards</p>
                  <p className="fw-bold">Al-Hijaz Tours</p>
                </div>
                <p className="text-center mt-1">
                  <b>Note:</b> This is a computer generated invoice and does not require any physical signature.
                </p>

                {/* ── FOOTER BAR ── */}
                <div className={styles.invFooterBar}>
                  <div className={styles.invFooterLeft}>
                    <span className={styles.invFooterItem}>
                      <FaPhone size={13} className={styles.invFooterIcon} />
                      01217772522
                    </span>
                    <span className={styles.invFooterItem}>
                      <FaEnvelope size={13} className={styles.invFooterIcon} />
                      info@alhijaztours.net
                    </span>
                  </div>
                  <div className={styles.invFooterRight}>
                    <span className={styles.invFooterCompany}>Al-Hijaz Tours</span>
                    <span className={styles.invFooterItem}>
                      www.alhijaztours.net
                      <FaGlobe size={13} className={styles.invFooterIcon} />
                    </span>
                  </div>
                </div>

              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
