'use client';
import React from 'react';
import moment from 'moment';

function calcDuration(from, to) {
    const diff = moment(to).diff(moment(from), 'minutes');
    if (!diff || diff < 0) return null;
    const h = Math.floor(diff / 60);
    const m = diff % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function airportCode(str = '') {
    const m = String(str).match(/\(([A-Z]{3})\)/);
    if (m) return m[1];
    const words = String(str).split(/[,\s]+/).filter(Boolean);
    return (words[0] || '—').slice(0, 3).toUpperCase();
}

function airportCity(str = '') {
    const before = String(str).split('(')[0].trim();
    return before.replace(/\s*Airport.*$/i, '').trim() || before || '—';
}

function dayOffset(from, to) {
    const a = moment.utc(from).startOf('day');
    const b = moment.utc(to).startOf('day');
    const days = b.diff(a, 'days');
    return days > 0 ? `+${days}` : null;
}

function JourneyCard({ label, stops, styles: s }) {
    if (!stops?.length) return null;

    const first = stops[0];
    const last = stops[stops.length - 1];
    const stopCount = Math.max(0, stops.length - 1);
    const viaCities = stops
        .slice(0, -1)
        .map((leg) => airportCity(leg.departure_to))
        .filter(Boolean);
    const airline = first.airline_name || 'Airline';
    const offset = dayOffset(first.datetime_from, last.datetime_to);

    return (
        <article className={`${s.card} ${s.flight}`}>
            <div className={s.flightTop}>
                <b>✈ {label}</b>
                <span>
                    {moment.utc(first.datetime_from).format('DD MMM YYYY')}
                    {moment.utc(first.datetime_from).format('DD MMM') !==
                        moment.utc(last.datetime_to).format('DD MMM') &&
                        ` – ${moment.utc(last.datetime_to).format('DD MMM YYYY')}`}
                </span>
            </div>

            <div className={s.route}>
                <div>
                    <b className={s.routeTime}>
                        {moment.utc(first.datetime_from).format('HH:mm')}
                    </b>
                    <span className={s.routeCode}>{airportCode(first.departure_from)}</span>
                    <small className={s.routeCity}>{airportCity(first.departure_from)}</small>
                </div>
                <div className={s.connector}>
                    ⟶
                    <small>
                        {stopCount === 0 ? 'Direct' : `${stopCount} stop${stopCount > 1 ? 's' : ''}`}
                    </small>
                </div>
                <div className={s.routeEnd}>
                    <b className={s.routeTime}>
                        {moment.utc(last.datetime_to).format('HH:mm')}
                        {offset && (
                            <sup style={{ fontSize: 10, marginLeft: 4 }}>{offset}</sup>
                        )}
                    </b>
                    <span className={s.routeCode}>{airportCode(last.departure_to)}</span>
                    <small className={s.routeCity}>{airportCity(last.departure_to)}</small>
                </div>
            </div>

            <div className={s.flightMeta}>
                {airline}
                {viaCities.length > 0 && ` · Via ${viaCities.join(', ')}`}
                {first.class_type && ` · ${first.class_type}`}
            </div>

            <details className={`${s.detailsBlock} ${s.flightDetails}`}>
                <summary>View {label.toLowerCase()} flight details</summary>
                <div className={s.detailsBody}>
                    <div className={s.timeline}>
                        {stops.map((leg, i) => {
                            const next = stops[i + 1];
                            const connection = next
                                ? calcDuration(leg.datetime_to, next.datetime_from)
                                : null;
                            return (
                                <React.Fragment key={leg.id || i}>
                                    <p>
                                        <b>
                                            {moment.utc(leg.datetime_from).format('DD MMM · HH:mm')} —{' '}
                                            {airportCity(leg.departure_from)} ({airportCode(leg.departure_from)})
                                        </b>
                                        {[leg.airline_name, leg.flight_number, leg.class_type, leg.duration]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </p>
                                    <p style={connection ? undefined : { paddingBottom: 0 }}>
                                        <b>
                                            {moment.utc(leg.datetime_to).format('DD MMM · HH:mm')} —{' '}
                                            {airportCity(leg.departure_to)} ({airportCode(leg.departure_to)})
                                        </b>
                                        Arrival
                                    </p>
                                    {connection && (
                                        <div className={s.connection}>
                                            Connection · {connection}
                                        </div>
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </div>
                </div>
            </details>
        </article>
    );
}

export default function PackageFlightDetail({ PackageDetail, styles: s }) {
    if (!s || !PackageDetail?.flights?.length) return null;

    const allStops = PackageDetail.flights.flatMap((f) => f.stops || []);
    const outbound = allStops.filter((st) => !st.is_return);
    const inbound = allStops.filter((st) => st.is_return);
    const airline = outbound[0]?.airline_name || inbound[0]?.airline_name;
    const stopHint =
        outbound.length > 1
            ? `${outbound.length - 1} stop outbound`
            : outbound.length === 1
              ? 'Direct outbound'
              : null;

    return (
        <section id="flights" className={s.section}>
            <div className={s.sectionHead}>
                <div>
                    <div className={s.eyebrow}>03 · YOUR JOURNEY</div>
                    <h2 className={s.sectionTitle}>Your flights.</h2>
                </div>
            </div>
            {(airline || stopHint) && (
                <p className={`${s.small} ${s.muted}`} style={{ marginBottom: 15 }}>
                    {[airline, stopHint].filter(Boolean).join(' · ')}
                </p>
            )}
            <JourneyCard label="Outbound" stops={outbound} styles={s} />
            <JourneyCard label="Return" stops={inbound} styles={s} />
        </section>
    );
}
