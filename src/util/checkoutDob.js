export const DOB_FORMAT = 'DD-MM-YYYY';

export function getToday() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
}

export function addYears(date, years) {
    const next = new Date(date);
    next.setFullYear(next.getFullYear() + years);
    return next;
}

export function normalizeGuestType(type) {
    const value = String(type || 'adult').toLowerCase();
    if (value === 'ch' || value.includes('child')) return 'child';
    if (value === 'in' || value.includes('infant')) return 'infant';
    return 'adult';
}

export function getDobBounds(passengerType = 'adult') {
    const today = getToday();
    const type = normalizeGuestType(passengerType);

    if (type === 'child') {
        const minDate = addYears(today, -18);
        minDate.setDate(minDate.getDate() + 1);
        return {
            minDate,
            maxDate: today,
            defaultDate: addYears(today, -8),
            message: 'Child must be under 18 years old',
        };
    }

    if (type === 'infant') {
        const minDate = addYears(today, -2);
        minDate.setDate(minDate.getDate() + 1);
        return {
            minDate,
            maxDate: today,
            defaultDate: addYears(today, -1),
            message: 'Infant must be under 2 years old',
        };
    }

    return {
        minDate: addYears(today, -120),
        maxDate: addYears(today, -18),
        defaultDate: addYears(today, -30),
        message: 'Adult must be 18 years or older',
    };
}

export function getAgeInYears(dob, referenceDate = getToday()) {
    const birth = dob instanceof Date ? dob : new Date(dob);
    if (Number.isNaN(birth.getTime())) return null;
    const ref = new Date(referenceDate);
    let age = ref.getFullYear() - birth.getFullYear();
    const monthDiff = ref.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && ref.getDate() < birth.getDate())) {
        age -= 1;
    }
    return age;
}

export function validateDob(dob, passengerType = 'adult') {
    if (dob == null || dob === '') return 'Date of birth is required';
    const birth = dob instanceof Date ? dob : new Date(dob);
    if (Number.isNaN(birth.getTime())) return 'Please enter a valid date of birth';

    const age = getAgeInYears(birth);
    if (age == null) return 'Please enter a valid date of birth';

    const type = normalizeGuestType(passengerType);
    if (type === 'child') {
        if (age < 0 || age > 17) return 'Child must be under 18 years old';
        return '';
    }
    if (type === 'infant') {
        if (age >= 2) return 'Infant must be under 2 years old';
        return '';
    }
    if (age < 18) return 'Adult must be 18 years or older';
    return '';
}

export function formatDobForApi(dob) {
    if (!dob) return null;
    const date = dob instanceof Date ? dob : new Date(dob);
    if (Number.isNaN(date.getTime())) return null;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}
