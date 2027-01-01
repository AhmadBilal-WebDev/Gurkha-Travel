'use client';
import React, { useEffect, useState } from 'react';
import styles from './RoomSelection.module.css';
import { usePackageStore } from '@/components/Store/PackageStore';
import { notifications } from '@mantine/notifications';
import { useRouter } from 'next/navigation';
import PriceDisplay from '@/components/Currency/PriceDisplay';

const emptyGuests = () => ({ adult: 0, child: 0, infant: 0 });

function formatRoomLabel(type) {
  if (!type || type === 'without_beds') return 'Without beds';
  const label = String(type).replace(/_/g, ' ');
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function peopleLabel(maxPax) {
  const n = Number(maxPax) || 0;
  if (n <= 0) return '';
  return `${n} ${n === 1 ? 'person' : 'people'} sharing`;
}

/** Split aggregate guest totals into per-room slots (fill to max_pax). */
function distributeGuests(totals, qty, maxPax) {
  const rooms = [];
  const remaining = {
    adult: Number(totals?.adult || 0),
    child: Number(totals?.child || 0),
    infant: Number(totals?.infant || 0),
  };
  for (let i = 0; i < qty; i++) {
    const rg = emptyGuests();
    let capacity = Number(maxPax) || 0;
    const a = Math.min(remaining.adult, capacity);
    rg.adult = a;
    remaining.adult -= a;
    capacity -= a;
    const c = Math.min(remaining.child, capacity);
    rg.child = c;
    remaining.child -= c;
    capacity -= c;
    const inf = Math.min(remaining.infant, capacity);
    rg.infant = inf;
    remaining.infant -= inf;
    rooms.push(rg);
  }
  return rooms;
}

function sumRoomGuests(rooms = []) {
  return rooms.reduce(
    (acc, r) => ({
      adult: acc.adult + Number(r?.adult || 0),
      child: acc.child + Number(r?.child || 0),
      infant: acc.infant + Number(r?.infant || 0),
    }),
    emptyGuests()
  );
}

function rangeOptions(max) {
  const n = Math.max(0, Number(max) || 0);
  return Array.from({ length: n + 1 }, (_, i) => i);
}

export default function Page() {
  const [roomList, setRoomList] = useState([]);
  const [quantities, setQuantities] = useState({});
  /** Per room-type: array of { adult, child, infant } — one entry per room unit */
  const [guestDistribution, setGuestDistribution] = useState({});
  const [withoutBedGuests, setWithoutBedGuests] = useState({});
  const { selectedPackage, setSelectedPackage } = usePackageStore();
  const router = useRouter();

  useEffect(() => {
    if (!selectedPackage?.price_Details) return;

    const roomsWithIds = selectedPackage.price_Details.map((r, i) => ({
      ...r,
      _id: r.type || `without_beds_${i}`,
    }));
    setRoomList(roomsWithIds);

    if (selectedPackage.selected_rooms?.length > 0) {
      const restoredQuantities = {};
      const restoredGuests = {};
      const restoredWithoutBed = {};

      roomsWithIds.forEach((room) => {
        const selectedRoom = selectedPackage.selected_rooms.find(
          (sr) => sr._id === room._id
        );
        const qty = selectedRoom?.rooms || 0;
        restoredQuantities[room._id] = qty;

        if (qty > 0 && room.type !== 'without_beds') {
          // Prefer exact per-room units saved at checkout proceed
          if (
            Array.isArray(selectedRoom?.room_units) &&
            selectedRoom.room_units.length === qty
          ) {
            restoredGuests[room._id] = selectedRoom.room_units.map((unit) => ({
              adult: Number(unit?.adult) || 0,
              child: Number(unit?.child) || 0,
              infant: Number(unit?.infant) || 0,
            }));
          } else {
            restoredGuests[room._id] = distributeGuests(
              {
                adult: selectedRoom.adults || 0,
                child: selectedRoom.children || 0,
                infant: selectedRoom.infants || 0,
              },
              qty,
              room.max_pax
            );
          }
        } else {
          restoredGuests[room._id] = [];
        }

        if (room.type !== 'without_beds') {
          restoredWithoutBed[room._id] = {
            adult: selectedRoom?.adults_without_bed || 0,
            child: selectedRoom?.children_without_bed || 0,
            infant: selectedRoom?.infants_without_bed || 0,
          };
        }
      });

      setQuantities(restoredQuantities);
      setGuestDistribution(restoredGuests);
      setWithoutBedGuests(restoredWithoutBed);
    } else {
      const initialQuantities = {};
      const initialGuests = {};
      const initialWithoutBed = {};
      roomsWithIds.forEach((room) => {
        initialQuantities[room._id] = 0;
        initialGuests[room._id] = [];
        if (room.type !== 'without_beds') {
          initialWithoutBed[room._id] = emptyGuests();
        }
      });
      setQuantities(initialQuantities);
      setGuestDistribution(initialGuests);
      setWithoutBedGuests(initialWithoutBed);
    }
  }, [selectedPackage]);

  const handleIncrease = (roomId) => {
    const room = roomList.find((r) => r._id === roomId);
    const nextQty = (quantities[roomId] || 0) + 1;
    const nextQuantities = { ...quantities, [roomId]: nextQty };

    const totalCapacity = Object.keys(nextQuantities).reduce((sum, key) => {
      const r = roomList.find((item) => item._id === key);
      return sum + nextQuantities[key] * (r?.max_pax || 0);
    }, 0);

    if (totalCapacity > selectedPackage?.pax) {
      notifications.show({
        title: 'Capacity Exceeded',
        message: `Total capacity cannot exceed package pax of ${selectedPackage?.pax}.`,
        color: 'red',
      });
      return;
    }

    const rooms = [...(guestDistribution[roomId] || [])];
    rooms.push({
      adult: Number(room?.max_pax) || 0,
      child: 0,
      infant: 0,
    });

    setQuantities(nextQuantities);
    setGuestDistribution({ ...guestDistribution, [roomId]: rooms });
  };

  const handleDecrease = (roomId) => {
    const current = quantities[roomId] || 0;
    if (current <= 0) return;
    const nextQty = current - 1;
    const rooms = [...(guestDistribution[roomId] || [])];
    rooms.pop();

    setQuantities({ ...quantities, [roomId]: nextQty });
    setGuestDistribution({ ...guestDistribution, [roomId]: rooms });

    if (nextQty === 0) {
      setWithoutBedGuests({
        ...withoutBedGuests,
        [roomId]: emptyGuests(),
      });
    }
  };

  const handleRoomGuestSelect = (roomId, roomIndex, guestType, rawValue) => {
    const room = roomList.find((r) => r._id === roomId);
    const maxPax = Number(room?.max_pax) || 0;
    const rooms = (guestDistribution[roomId] || []).map((r) => ({ ...r }));
    const current = { ...(rooms[roomIndex] || emptyGuests()) };
    const nextVal = Math.max(0, Number(rawValue) || 0);

    const others =
      (guestType === 'adult' ? 0 : current.adult) +
      (guestType === 'child' ? 0 : current.child) +
      (guestType === 'infant' ? 0 : current.infant);

    current[guestType] = Math.min(nextVal, Math.max(0, maxPax - others));
    rooms[roomIndex] = current;
    setGuestDistribution({ ...guestDistribution, [roomId]: rooms });
  };

  const handleWithoutBedSelect = (roomId, guestType, rawValue) => {
    const newWB = { ...withoutBedGuests };
    const current = { ...(newWB[roomId] || emptyGuests()) };
    const roomQty = quantities[roomId] || 1;
    let nextVal = Math.max(0, Number(rawValue) || 0);

    if (guestType === 'adult') {
      current.adult = Math.min(nextVal, roomQty);
      const maxChildAfter = current.adult * 1 + (roomQty - current.adult) * 2;
      if (current.child > maxChildAfter) current.child = maxChildAfter;
    } else if (guestType === 'child') {
      const maxChild = current.adult * 1 + (roomQty - current.adult) * 2;
      current.child = Math.min(nextVal, maxChild);
    } else if (guestType === 'infant') {
      current.infant = Math.min(nextVal, roomQty);
    }

    newWB[roomId] = current;
    setWithoutBedGuests(newWB);
  };

  const totalRooms = Object.keys(quantities).reduce((sum, key) => {
    const room = roomList.find((r) => r._id === key);
    return sum + (room?.type !== 'without_beds' ? quantities[key] : 0);
  }, 0);

  const totalCapacity = Object.keys(quantities).reduce((sum, key) => {
    const room = roomList.find((r) => r._id === key);
    return sum + quantities[key] * (room?.max_pax || 0);
  }, 0);

  const withoutBedsRoom = roomList.find((r) => r.type === 'without_beds');
  const canContinue = totalRooms > 0;

  const calculateTotals = () => {
    const totals = {
      adult: 0,
      child: 0,
      infant: 0,
      adult_wb: 0,
      child_wb: 0,
      infant_wb: 0,
      grand: 0,
    };

    Object.keys(guestDistribution).forEach((roomId) => {
      const room = roomList.find((r) => r._id === roomId);
      if ((quantities[roomId] || 0) <= 0) return;
      const g = sumRoomGuests(guestDistribution[roomId]);
      totals.adult += g.adult * (Number(room?.sale_per_person) || 0);
      totals.child += g.child * (Number(room?.child_sale_per_person) || 0);
      totals.infant += g.infant * (Number(room?.infant_sale_per_person) || 0);
    });

    Object.keys(withoutBedGuests).forEach((roomId) => {
      const room = roomList.find((r) => r._id === roomId);
      if ((quantities[roomId] || 0) <= 0 || room?.type === 'without_beds') return;
      const wb = withoutBedGuests[roomId] || emptyGuests();
      totals.adult_wb += wb.adult * (Number(withoutBedsRoom?.sale_per_person) || 0);
      totals.child_wb += wb.child * (Number(withoutBedsRoom?.child_sale_per_person) || 0);
      totals.infant_wb += wb.infant * (Number(withoutBedsRoom?.infant_sale_per_person) || 0);
    });

    totals.grand =
      totals.adult +
      totals.child +
      totals.infant +
      totals.adult_wb +
      totals.child_wb +
      totals.infant_wb;
    return totals;
  };

  const ProceedToCheckout = () => {
    if (!roomList.length) return;

    const updated = roomList
      .filter((room) => quantities[room._id] > 0)
      .map((room) => {
        const qty = quantities[room._id] || 0;
        const roomUnits = (guestDistribution[room._id] || []).slice(0, qty).map((unit) => ({
          adult: Number(unit?.adult) || 0,
          child: Number(unit?.child) || 0,
          infant: Number(unit?.infant) || 0,
        }));
        const guests = sumRoomGuests(roomUnits);
        const wb = withoutBedGuests[room._id] || emptyGuests();
        return {
          ...room,
          rooms: qty,
          adults: guests.adult,
          children: guests.child,
          infants: guests.infant,
          // Exact per-room occupancy from selection (checkout must use this)
          room_units: roomUnits,
          adult_price: Number(room?.sale_per_person) || 0,
          child_price: Number(room?.child_sale_per_person) || 0,
          infant_price: Number(room?.infant_sale_per_person) || 0,
          adults_without_bed: wb.adult,
          children_without_bed: wb.child,
          infants_without_bed: wb.infant,
          adult_without_bed_price: Number(withoutBedsRoom?.sale_per_person) || 0,
          child_without_bed_price: Number(withoutBedsRoom?.child_sale_per_person) || 0,
          infant_without_bed_price: Number(withoutBedsRoom?.infant_sale_per_person) || 0,
        };
      });

    const invalidRoom = updated.find(
      (r) =>
        r.adults === 0 &&
        r.children === 0 &&
        r.infants === 0 &&
        r.type !== 'without_beds'
    );
    if (invalidRoom) {
      notifications.show({
        title: 'Guests Required',
        message: 'Please select at least 1 guest in each selected room.',
        color: 'red',
      });
      return;
    }

    selectedPackage.selected_rooms = updated;
    selectedPackage.total_amount = calculateTotals().grand;
    setSelectedPackage(selectedPackage);
    router.push(`/${selectedPackage?.category?.slug}/checkout`);
  };

  const totals = calculateTotals();
  const regularRooms = roomList.filter((room) => room.type !== 'without_beds');
  const showWithoutBed =
    withoutBedsRoom &&
    (Number(withoutBedsRoom?.sale_per_person) > 0 ||
      Number(withoutBedsRoom?.child_sale_per_person) > 0 ||
      Number(withoutBedsRoom?.infant_sale_per_person) > 0);

  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <p className={styles.eyebrow}>STEP 1 · YOUR ROOMS</p>
        <h1 className={styles.title}>Where will you stay?</h1>
        <p className={styles.subtitle}>
          Choose the room type and how many rooms you need. You’ll add guest details next.
        </p>

        {regularRooms.length === 0 ? (
          <div className={styles.emptyState}>No room options available for this package.</div>
        ) : (
          <div className={styles.roomList}>
            {regularRooms.map((room) => {
              const qty = quantities[room._id] || 0;
              const isActive = qty > 0;
              const roomUnits = guestDistribution[room._id] || [];
              const maxPax = Number(room.max_pax) || 0;
              const wb = withoutBedGuests[room._id] || emptyGuests();

              return (
                <article
                  key={room._id}
                  className={`${styles.roomCard} ${isActive ? styles.roomCardActive : ''}`}
                >
                  <div className={styles.roomTop}>
                    <div>
                      <h2 className={styles.roomName}>{formatRoomLabel(room.type)} room</h2>
                      <p className={styles.roomMeta}>{peopleLabel(maxPax)}</p>
                    </div>
                    <div className={styles.roomPrice}>
                      <span className={styles.roomPriceStrong}>
                        <PriceDisplay
                          price={room?.sale_per_person}
                          currency={selectedPackage?.currency_code}
                        />
                      </span>
                      <span className={styles.roomPriceHint}>per person</span>
                    </div>
                  </div>

                  <div className={styles.counterBar}>
                    <span className={styles.counterLabel}>Number of rooms</span>
                    <div className={styles.stepper}>
                      <button
                        type="button"
                        className={styles.stepperBtn}
                        onClick={() => handleDecrease(room._id)}
                        disabled={qty <= 0}
                        aria-label={`Decrease ${formatRoomLabel(room.type)} rooms`}
                      >
                        −
                      </button>
                      <span className={styles.stepperValue}>{qty}</span>
                      <button
                        type="button"
                        className={styles.stepperBtn}
                        onClick={() => handleIncrease(room._id)}
                        disabled={Number(totalCapacity) >= Number(selectedPackage?.pax)}
                        aria-label={`Increase ${formatRoomLabel(room.type)} rooms`}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {isActive && (
                    <div className={styles.roomsDetail}>
                      {roomUnits.map((unit, index) => {
                        const bedsUsed =
                          Number(unit.adult || 0) +
                          Number(unit.child || 0) +
                          Number(unit.infant || 0);
                        const adultMax =
                          maxPax - Number(unit.child || 0) - Number(unit.infant || 0);
                        const childMax =
                          maxPax - Number(unit.adult || 0) - Number(unit.infant || 0);
                        const infantMax =
                          maxPax - Number(unit.adult || 0) - Number(unit.child || 0);

                        return (
                          <div className={styles.roomUnit} key={`${room._id}-${index}`}>
                            <div className={styles.roomUnitHead}>
                              <h3 className={styles.roomUnitTitle}>
                                {formatRoomLabel(room.type)} · Room {index + 1}
                              </h3>
                              <span className={styles.roomUnitBeds}>
                                {bedsUsed}/{maxPax} beds
                              </span>
                            </div>

                            <div className={styles.guestGrid}>
                              <div className={styles.guestField}>
                                <label htmlFor={`${room._id}-a-${index}`}>Adults</label>
                                <select
                                  id={`${room._id}-a-${index}`}
                                  value={unit.adult || 0}
                                  onChange={(e) =>
                                    handleRoomGuestSelect(
                                      room._id,
                                      index,
                                      'adult',
                                      e.target.value
                                    )
                                  }
                                >
                                  {rangeOptions(adultMax).map((n) => (
                                    <option key={n} value={n}>
                                      {n}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className={styles.guestField}>
                                <label htmlFor={`${room._id}-c-${index}`}>Children</label>
                                <select
                                  id={`${room._id}-c-${index}`}
                                  value={unit.child || 0}
                                  onChange={(e) =>
                                    handleRoomGuestSelect(
                                      room._id,
                                      index,
                                      'child',
                                      e.target.value
                                    )
                                  }
                                >
                                  {rangeOptions(childMax).map((n) => (
                                    <option key={n} value={n}>
                                      {n}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className={styles.guestField}>
                                <label htmlFor={`${room._id}-i-${index}`}>Infants</label>
                                <select
                                  id={`${room._id}-i-${index}`}
                                  value={unit.infant || 0}
                                  onChange={(e) =>
                                    handleRoomGuestSelect(
                                      room._id,
                                      index,
                                      'infant',
                                      e.target.value
                                    )
                                  }
                                >
                                  {rangeOptions(infantMax).map((n) => (
                                    <option key={n} value={n}>
                                      {n}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <p className={styles.priceLine}>
                              Adult{' '}
                              <PriceDisplay
                                price={room?.sale_per_person}
                                currency={selectedPackage?.currency_code}
                              />
                              {' · '}
                              Child{' '}
                              <PriceDisplay
                                price={room?.child_sale_per_person}
                                currency={selectedPackage?.currency_code}
                              />
                              {' · '}
                              Infant{' '}
                              <PriceDisplay
                                price={room?.infant_sale_per_person}
                                currency={selectedPackage?.currency_code}
                              />
                            </p>
                          </div>
                        );
                      })}

                      {showWithoutBed && (
                        <div className={styles.roomUnit}>
                          <div className={styles.roomUnitHead}>
                            <h3 className={styles.roomUnitTitle}>Without bed</h3>
                            <span className={styles.roomUnitBeds}>
                              Max {qty} adult · {qty * 2} children · {qty} infant
                            </span>
                          </div>

                          <div className={styles.guestGrid}>
                            {Number(withoutBedsRoom?.sale_per_person) > 0 && (
                              <div className={styles.guestField}>
                                <label htmlFor={`${room._id}-wb-a`}>Adults</label>
                                <select
                                  id={`${room._id}-wb-a`}
                                  value={wb.adult || 0}
                                  onChange={(e) =>
                                    handleWithoutBedSelect(room._id, 'adult', e.target.value)
                                  }
                                >
                                  {rangeOptions(qty).map((n) => (
                                    <option key={n} value={n}>
                                      {n}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                            {Number(withoutBedsRoom?.child_sale_per_person) > 0 && (
                              <div className={styles.guestField}>
                                <label htmlFor={`${room._id}-wb-c`}>Children</label>
                                <select
                                  id={`${room._id}-wb-c`}
                                  value={wb.child || 0}
                                  onChange={(e) =>
                                    handleWithoutBedSelect(room._id, 'child', e.target.value)
                                  }
                                >
                                  {rangeOptions(
                                    wb.adult * 1 + (qty - wb.adult) * 2
                                  ).map((n) => (
                                    <option key={n} value={n}>
                                      {n}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                            {Number(withoutBedsRoom?.infant_sale_per_person) > 0 && (
                              <div className={styles.guestField}>
                                <label htmlFor={`${room._id}-wb-i`}>Infants</label>
                                <select
                                  id={`${room._id}-wb-i`}
                                  value={wb.infant || 0}
                                  onChange={(e) =>
                                    handleWithoutBedSelect(room._id, 'infant', e.target.value)
                                  }
                                >
                                  {rangeOptions(qty).map((n) => (
                                    <option key={n} value={n}>
                                      {n}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>

                          <p className={styles.priceLine}>
                            Adult{' '}
                            <PriceDisplay
                              price={withoutBedsRoom?.sale_per_person}
                              currency={selectedPackage?.currency_code}
                            />
                            {' · '}
                            Child{' '}
                            <PriceDisplay
                              price={withoutBedsRoom?.child_sale_per_person}
                              currency={selectedPackage?.currency_code}
                            />
                            {' · '}
                            Infant{' '}
                            <PriceDisplay
                              price={withoutBedsRoom?.infant_sale_per_person}
                              currency={selectedPackage?.currency_code}
                            />
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        <div className={styles.bottom}>
          <div className={styles.bottomInner}>
            <div>
              <p className={styles.bottomMeta}>Package total</p>
              <p className={styles.bottomTotal}>
                <PriceDisplay
                  price={totals.grand}
                  currency={selectedPackage?.currency_code}
                />
              </p>
              <p className={styles.bottomTaxNote}>VAT and tax included</p>
            </div>
            <button
              type="button"
              className={styles.continueBtn}
              onClick={ProceedToCheckout}
              disabled={!canContinue}
            >
              Continue →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
