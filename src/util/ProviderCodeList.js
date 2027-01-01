/** Hotel providers (existing — do not rename / change values). */
export const PROVIDER_CODES = {
  custom: 'C00H0001H',
  synchtravel: 'S00H0002T',
  hotelbeds: 'H00H0003B',
  hotelston: 'H00H0004S',
  liteapi: 'L00H0005A',
  travelenda: 'T00H0006L',
  ratehawk: 'R00H0007H',
};

/** Activity providers */
export const ACTIVITY_PROVIDER_CODES = {
  custom: 'C00A0001A',
  hotelbeds: 'H00A0002B',
};

export const FLIGHT_PROVIDER_CODES = {
  duffel: 'D00F0001F',
  pkfare: 'P00F0002F',
};
/** Transfer providers */
export const TRANSFER_PROVIDER_CODES = {
  custom: 'C00T0001T',
  hotelbeds: 'H00T0002B',
};

/** @deprecated Prefer PROVIDER_CODES / isProvider — kept for older callers */
export const ProviderCodeList = Object.entries(PROVIDER_CODES).map(([name, code]) => ({
  name,
  code,
}));

const normalize = (value) => String(value ?? '').trim().toLowerCase();

const PROVIDER_ALIASES = {
  custom: {
    names: ['custom'],
    codes: [
      PROVIDER_CODES.custom,
      ACTIVITY_PROVIDER_CODES.custom,
      TRANSFER_PROVIDER_CODES.custom,
    ],
  },
  synchtravel: {
    names: ['synchtravel'],
    codes: [PROVIDER_CODES.synchtravel],
  },
  hotelbeds: {
    names: ['hotelbeds'],
    codes: [
      PROVIDER_CODES.hotelbeds,
      ACTIVITY_PROVIDER_CODES.hotelbeds,
      TRANSFER_PROVIDER_CODES.hotelbeds,
    ],
  },
  hotelston: {
    names: ['hotelston'],
    codes: [PROVIDER_CODES.hotelston],
  },
  liteapi: {
    names: ['liteapi'],
    codes: [PROVIDER_CODES.liteapi],
  },
  travelenda: {
    names: ['travelenda'],
    codes: [PROVIDER_CODES.travelenda],
  },
  ratehawk: {
    names: ['ratehawk'],
    codes: [PROVIDER_CODES.ratehawk],
  },
  duffel: {
    names: ['duffel'],
    codes: [FLIGHT_PROVIDER_CODES.duffel],
  },
  pkfare: {
    names: ['pkfare'],
    codes: [FLIGHT_PROVIDER_CODES.pkfare],
  },
};

const MODULE_CODE_MAPS = {
  hotel: PROVIDER_CODES,
  activity: ACTIVITY_PROVIDER_CODES,
  transfer: TRANSFER_PROVIDER_CODES,
  flight: FLIGHT_PROVIDER_CODES,
};

function pushToken(list, value) {
  if (value == null) return;
  if (typeof value === 'object') {
    pushToken(list, value.name);
    pushToken(list, value.code);
    pushToken(list, value.provider);
    pushToken(list, value.provider_code);
    pushToken(list, value.providerCode);
    return;
  }
  const token = normalize(value);
  if (token) list.push(token);
}

function collectTokens(itemOrValue) {
  if (itemOrValue == null) return [];

  if (typeof itemOrValue !== 'object') {
    const token = normalize(itemOrValue);
    return token ? [token] : [];
  }

  const tokens = [];
  pushToken(tokens, itemOrValue.provider);
  pushToken(tokens, itemOrValue.provider_code);
  pushToken(tokens, itemOrValue.providerCode);
  pushToken(tokens, itemOrValue.code);

  return [...new Set(tokens)];
}

/**
 * True when value/object matches the given provider by name OR code
 * (hotel, activity, and transfer codes for the same provider key).
 * @param {string|object|null|undefined} itemOrValue
 * @param {keyof typeof PROVIDER_ALIASES | string} providerKey
 */
export function isProvider(itemOrValue, providerKey) {
  const key = normalize(providerKey);
  const aliases = PROVIDER_ALIASES[key];
  if (!aliases) {
    // Unknown key: still allow direct name/code equality
    const tokens = collectTokens(itemOrValue);
    const needle = normalize(providerKey);
    return Boolean(needle) && tokens.some((token) => token === needle);
  }

  const allowed = new Set([
    ...aliases.names.map(normalize),
    ...aliases.codes.map(normalize),
  ]);

  return collectTokens(itemOrValue).some((token) => allowed.has(token));
}

/** True when value matches any of the listed providers (name OR code). */
export function isAnyProvider(itemOrValue, ...providerKeys) {
  return providerKeys.some((key) => isProvider(itemOrValue, key));
}

/** Read provider string from value or item.provider */
export function getProviderValue(itemOrValue) {
  if (itemOrValue == null) return '';
  if (typeof itemOrValue !== 'object') return String(itemOrValue).trim();
  const raw =
    itemOrValue.provider ??
    itemOrValue.provider_code ??
    itemOrValue.providerCode ??
    '';
  if (raw && typeof raw === 'object') {
    return String(raw.code ?? raw.name ?? raw.provider ?? '').trim();
  }
  return String(raw).trim();
}

/**
 * Simple activity check: provider === 'custom' OR provider === 'C00A0001A' (same meaning).
 * Same for hotelbeds / H00A0002B.
 */
export function isActivityProvider(itemOrValue, providerKey) {
  const provider = getProviderValue(itemOrValue);
  if (!provider || !providerKey) return false;
  const code = ACTIVITY_PROVIDER_CODES[normalize(providerKey)];
  return provider === providerKey || (code ? provider === code : false);
}

/**
 * Simple transfer check: provider === 'custom' OR provider === 'C00T0001T' (same meaning).
 */
export function isTransferProvider(itemOrValue, providerKey) {
  const provider = getProviderValue(itemOrValue);
  if (!provider || !providerKey) return false;
  const code = TRANSFER_PROVIDER_CODES[normalize(providerKey)];
  return provider === providerKey || (code ? provider === code : false);
}

/**
 * Simple flight check: provider === 'duffel' OR provider === 'D00F0001F' (same meaning).
 */
export function isFlightProvider(itemOrValue, providerKey) {
  const provider = getProviderValue(itemOrValue);
  if (!provider || !providerKey) return false;
  const key = normalize(providerKey);
  const code = FLIGHT_PROVIDER_CODES[key];
  return normalize(provider) === key || (code ? normalize(provider) === normalize(code) : false);
}

/**
 * @param {string} providerName
 * @param {'hotel'|'activity'|'transfer'|'flight'} [module='hotel']
 */
export function getProviderCodeByName(providerName, module = 'hotel') {
  const key = normalize(providerName);
  const map = MODULE_CODE_MAPS[normalize(module)] || PROVIDER_CODES;
  return map[key] || '';
}

export function getProviderNameByCode(providerCode) {
  const needle = normalize(providerCode);
  for (const map of Object.values(MODULE_CODE_MAPS)) {
    const entry = Object.entries(map).find(
      ([, code]) => normalize(code) === needle,
    );
    if (entry) return entry[0];
  }
  return '';
}
