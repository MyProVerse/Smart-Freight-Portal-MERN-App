"use client";

import { useMemo, useRef, useState, useEffect } from "react";
import { Spinner, Alert } from "react-bootstrap";
import { Client } from "@googlemaps/google-maps-services-js";

// Use environment variable for Google Maps API key
const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

if (!GOOGLE_MAPS_API_KEY) {
  console.error('Google Maps API key is not configured. Please check your .env file.');
}

const MapView = ({
  pickupLocation,
  dropoffLocation,
  driverLocation,
  polyline,
  height = "400px",
  markers = [],
  center = { lat: 30.3753, lng: 69.3451 }, // Pakistan center
  zoom = 10,
}) => {
  const [error, setError] = useState(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const mapRef = useRef(null);
  const mapContainerRef = useRef(null);
  const googleMapsClient = useRef(new Client({}));
  const markersRef = useRef([]);
  const polylinesRef = useRef([]);

  useEffect(() => {
    const loadGoogleMapsAPI = () => {
      if (!GOOGLE_MAPS_API_KEY) {
        setError('Google Maps API key is not configured');
        return;
      }

      if (window.google?.maps) {
        setIsLoaded(true);
        return;
      }

      const callbackName = 'initGoogleMaps_' + Math.random().toString(36).substr(2, 9);
      window[callbackName] = () => {
        if (window.google?.maps) {
          setIsLoaded(true);
          delete window[callbackName];
        } else {
          setError('Google Maps failed to initialize properly');
        }
      };

      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=places,geometry&callback=${callbackName}`;
      script.async = true;
      script.defer = true;
      script.onerror = () => {
        setError('Failed to load Google Maps API');
        delete window[callbackName];
      };

      document.head.appendChild(script);

      return () => {
        if (window[callbackName]) {
          delete window[callbackName];
        }
      };
    };

    return loadGoogleMapsAPI();
  }, []);

  // Memoize the map options to prevent unnecessary re-renders
  const mapOptions = useMemo(
    () => ({
      mapTypeControl: true,
      streetViewControl: true,
      fullscreenControl: true,
      zoomControl: true,
    }),
    []
  );

  // Initialize map when Google Maps API is loaded
  useEffect(() => {
    if (isLoaded && mapContainerRef.current && window.google?.maps && !mapRef.current) {
      try {
        const map = new window.google.maps.Map(mapContainerRef.current, {
          center,
          zoom,
          ...mapOptions,
        });
        mapRef.current = map;
        console.log("Map initialized");

        // Add error handling for map load
        const loadListener = map.addListener('tilesloaded', () => {
          console.log('Map tiles loaded successfully');
          window.google.maps.event.removeListener(loadListener);
        });

        map.addListener('error', (e) => {
          console.error('Map load error:', e);
          setError('Failed to load map tiles. Please check your network connection.');
        });
      } catch (err) {
        console.error('Error initializing map:', err);
        setError('Failed to initialize map. Please refresh the page.');
      }
    }
  }, [isLoaded, center, zoom, mapOptions]);

  // Handle map bounds and updates when props change
  useEffect(() => {
    if (isLoaded && mapRef.current && window.google?.maps) {
      const bounds = new window.google.maps.LatLngBounds();
      let hasMarkers = false;

      // Extend bounds for pickup location
      if (pickupLocation?.latitude && pickupLocation?.longitude) {
        bounds.extend({ lat: pickupLocation.latitude, lng: pickupLocation.longitude });
        hasMarkers = true;
        console.log("Pickup location added to bounds:", pickupLocation);
      }

      // Extend bounds for dropoff location
      if (dropoffLocation?.latitude && dropoffLocation?.longitude) {
        bounds.extend({ lat: dropoffLocation.latitude, lng: dropoffLocation.longitude });
        hasMarkers = true;
        console.log("Dropoff location added to bounds:", dropoffLocation);
      }

      // Extend bounds for driver location
      if (driverLocation?.latitude && driverLocation?.longitude) {
        bounds.extend({ lat: driverLocation.latitude, lng: driverLocation.longitude });
        hasMarkers = true;
        console.log("Driver location added to bounds:", driverLocation);
      }

      // Extend bounds for custom markers
      markers.forEach((marker, index) => {
        if (marker.lat && marker.lng) {
          bounds.extend({ lat: marker.lat, lng: marker.lng });
          hasMarkers = true;
          console.log(`Custom marker ${index + 1} added to bounds:`, marker);
        }
      });

      // Extend bounds for polyline
      if (polyline && window.google?.maps?.geometry?.encoding) {
        try {
          const decodedPath = window.google.maps.geometry.encoding.decodePath(polyline);
          decodedPath.forEach((point) => bounds.extend(point));
          hasMarkers = true;
          console.log("Polyline added to bounds:", decodedPath);
        } catch (err) {
          console.error("Error decoding polyline:", err);
        }
      }

      // Fit bounds if there are markers or polyline
      if (hasMarkers) {
        mapRef.current.fitBounds(bounds);
        // Ensure maximum zoom level
        const listener = mapRef.current.addListener("idle", () => {
          if (mapRef.current.getZoom() > 15) {
            mapRef.current.setZoom(15);
          }
          window.google.maps.event.removeListener(listener);
        });
        console.log("Map bounds adjusted:", bounds.toJSON());
      } else {
        // If no markers or polyline, set to default center and zoom
        mapRef.current.setCenter(center);
        mapRef.current.setZoom(zoom);
      }
    }
  }, [isLoaded, pickupLocation, dropoffLocation, driverLocation, markers, polyline, center, zoom]);

  // Render pickup marker
  const pickupMarker = useMemo(() => {
    if (!pickupLocation?.latitude || !pickupLocation?.longitude) return null;
    return {
      position: { lat: pickupLocation.latitude, lng: pickupLocation.longitude },
      title: "Pickup Location",
      icon: {
        url:
          "data:image/svg+xml;charset=UTF-8," +
          encodeURIComponent(`
            <svg width="32" height="32" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
              <circle cx="16" cy="16" r="12" fill="#28a745" stroke="white" strokeWidth="2"/>
              <text x="16" y="20" textAnchor="middle" fill="white" fontSize="12" fontWeight="bold">P</text>
            </svg>
          `),
        scaledSize: isLoaded ? new window.google.maps.Size(32, 32) : undefined,
      },
    };
  }, [pickupLocation, isLoaded]);

  // Render dropoff marker
  const dropoffMarker = useMemo(() => {
    if (!dropoffLocation?.latitude || !dropoffLocation?.longitude) return null;
    return {
      position: { lat: dropoffLocation.latitude, lng: dropoffLocation.longitude },
      title: "Dropoff Location",
      icon: {
        url:
          "data:image/svg+xml;charset=UTF-8," +
          encodeURIComponent(`
            <svg width="32" height="32" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
              <circle cx="16" cy="16" r="12" fill="#dc3545" stroke="white" strokeWidth="2"/>
              <text x="16" y="20" textAnchor="middle" fill="white" fontSize="12" fontWeight="bold">D</text>
            </svg>
          `),
        scaledSize: isLoaded ? new window.google.maps.Size(32, 32) : undefined,
      },
    };
  }, [dropoffLocation, isLoaded]);

  // Render driver marker
  const driverMarker = useMemo(() => {
    if (!driverLocation?.latitude || !driverLocation?.longitude) return null;
    return {
      position: { lat: driverLocation.latitude, lng: driverLocation.longitude },
      title: "Driver Location",
      icon: {
        url:
          "data:image/svg+xml;charset=UTF-8," +
          encodeURIComponent(`
            <svg width="32" height="32" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
              <circle cx="16" cy="16" r="12" fill="#007bff" stroke="white" strokeWidth="2"/>
              <text x="16" y="20" textAnchor="middle" fill="white" fontSize="10" fontWeight="bold">🚛</text>
            </svg>
          `),
        scaledSize: isLoaded ? new window.google.maps.Size(32, 32) : undefined,
      },
    };
  }, [driverLocation, isLoaded]);

  // Render custom markers
  const customMarkers = useMemo(() => {
    return markers
      .filter((marker) => marker.lat && marker.lng)
      .map((marker, index) => ({
        position: { lat: marker.lat, lng: marker.lng },
        title: marker.title || `Marker ${index + 1}`,
        icon: marker.icon
          ? {
              url: marker.icon,
              scaledSize: isLoaded ? new window.google.maps.Size(32, 32) : undefined,
            }
          : undefined,
      }));
  }, [markers, isLoaded]);

  // Render polyline
  const polylinePath = useMemo(() => {
    if (!polyline || !isLoaded || !window.google?.maps) return [];
    try {
      // Handle both encoded polyline strings and coordinate arrays
      if (typeof polyline === 'string') {
        if (!window.google.maps.geometry?.encoding) {
          console.error('Google Maps Geometry library not loaded');
          return [];
        }
        return window.google.maps.geometry.encoding.decodePath(polyline);
      } else if (Array.isArray(polyline)) {
        // Convert coordinate pairs to LatLng objects
        return polyline.map(coord => {
          const [lat, lng] = coord.split(',').map(Number);
          return new window.google.maps.LatLng(lat, lng);
        });
      }
      return [];
    } catch (err) {
      console.error('Error processing polyline:', err);
      return [];
    }
  }, [polyline, isLoaded]);

  // Add markers and polyline to map
  useEffect(() => {
    if (isLoaded && mapRef.current && window.google?.maps) {
      // Clear existing markers
      markersRef.current.forEach((marker) => marker.setMap(null));
      markersRef.current = [];

      // Clear existing polylines
      polylinesRef.current.forEach((polyline) => polyline.setMap(null));
      polylinesRef.current = [];

      // Add pickup marker
      if (pickupMarker) {
        const marker = new window.google.maps.Marker({
          ...pickupMarker,
          map: mapRef.current,
        });
        markersRef.current.push(marker);
      }

      // Add dropoff marker
      if (dropoffMarker) {
        const marker = new window.google.maps.Marker({
          ...dropoffMarker,
          map: mapRef.current,
        });
        markersRef.current.push(marker);
      }

      // Add driver marker
      if (driverMarker) {
        const marker = new window.google.maps.Marker({
          ...driverMarker,
          map: mapRef.current,
        });
        markersRef.current.push(marker);
      }

      // Add custom markers
      customMarkers.forEach((marker, index) => {
        const gMarker = new window.google.maps.Marker({
          ...marker,
          map: mapRef.current,
        });
        markersRef.current.push(gMarker);
      });

      // Add polyline
      if (polylinePath.length > 0) {
        const polylineObj = new window.google.maps.Polyline({
          path: polylinePath,
          strokeColor: "#007bff",
          strokeOpacity: 0.8,
          strokeWeight: 4,
          map: mapRef.current,
        });
        polylinesRef.current.push(polylineObj);
      }
    }

    // Cleanup markers and polylines on unmount
    return () => {
      markersRef.current.forEach((marker) => marker.setMap(null));
      polylinesRef.current.forEach((polyline) => polyline.setMap(null));
      markersRef.current = [];
      polylinesRef.current = [];
    };
  }, [isLoaded, pickupMarker, dropoffMarker, driverMarker, customMarkers, polylinePath]);

  // Handle errors
  if (error) {
    return (
      <Alert variant="danger" className="m-3">
        <Alert.Heading>Map Error</Alert.Heading>
        <p>
          Failed to load Google Maps API. Please check your API key and ensure the following APIs are enabled: Maps
          JavaScript API, Places API, Geometry API. Error: {error}
        </p>
      </Alert>
    );
  }

  return (
    <div className="position-relative" style={{ height }}>
      {!isLoaded && (
        <div className="position-absolute top-50 start-50 translate-middle">
          <Spinner animation="border" variant="primary" />
          <div className="mt-2">Loading map...</div>
        </div>
      )}
      <div
        ref={mapContainerRef}
        style={{
          width: "100%",
          height: "100%",
          borderRadius: "8px",
          opacity: 1,
        }}
      />
    </div>
  );
};

export default MapView;