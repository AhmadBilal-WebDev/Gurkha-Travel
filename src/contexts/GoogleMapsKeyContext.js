'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useJsApiLoader } from '@react-google-maps/api';

const GOOGLE_MAPS_LOADER_ID = 'alhijaz-google-maps';
const GOOGLE_MAPS_LIBRARIES = ['places'];

const GoogleMapsKeyContext = createContext({
  mapsApiKey: '',
  isMapsKeyReady: false,
  isMapsScriptLoaded: false,
  mapsKeyError: null,
  refreshMapsKey: async () => '',
});

/** Mounts only when a real key exists — never call the loader with a placeholder. */
function GoogleMapsScriptLoader({ mapsApiKey, onLoadChange }) {
  const { isLoaded } = useJsApiLoader({
    id: GOOGLE_MAPS_LOADER_ID,
    googleMapsApiKey: mapsApiKey,
    libraries: GOOGLE_MAPS_LIBRARIES,
  });

  useEffect(() => {
    onLoadChange(isLoaded);
  }, [isLoaded, onLoadChange]);

  return null;
}

/**
 * Key is injected from the root Server Component — no client fetch to /api/maps-key,
 * so that request does not appear in the browser Network tab.
 */
export function GoogleMapsKeyProvider({ children, initialMapsApiKey = '' }) {
  const [mapsApiKey] = useState(() =>
    typeof initialMapsApiKey === 'string' ? initialMapsApiKey.trim() : '',
  );
  const [isMapsKeyReady] = useState(() => Boolean(mapsApiKey));
  const [isMapsScriptLoaded, setIsMapsScriptLoaded] = useState(false);
  const [mapsKeyError] = useState(() =>
    mapsApiKey ? null : 'Maps key unavailable',
  );

  const refreshMapsKey = useCallback(async () => mapsApiKey, [mapsApiKey]);

  const handleScriptLoadChange = useCallback((loaded) => {
    setIsMapsScriptLoaded(Boolean(loaded));
  }, []);

  const value = useMemo(
    () => ({
      mapsApiKey,
      isMapsKeyReady,
      isMapsScriptLoaded,
      mapsKeyError,
      refreshMapsKey,
    }),
    [mapsApiKey, isMapsKeyReady, isMapsScriptLoaded, mapsKeyError, refreshMapsKey],
  );

  return (
    <GoogleMapsKeyContext.Provider value={value}>
      {mapsApiKey ? (
        <GoogleMapsScriptLoader
          mapsApiKey={mapsApiKey}
          onLoadChange={handleScriptLoadChange}
        />
      ) : null}
      {children}
    </GoogleMapsKeyContext.Provider>
  );
}

export function useGoogleMapsKey() {
  return useContext(GoogleMapsKeyContext);
}
