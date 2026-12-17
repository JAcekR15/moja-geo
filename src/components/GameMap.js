"use client";

import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  GeoJSON,
  CircleMarker,
  Polyline,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";

// Granice Polski z wymagań projektu [południowy-zachód, północny-wschód]
const POLAND_BOUNDS = [
  [48.9, 13.9],
  [55.0, 24.3],
];

export default function GameMap({ guess, target, onPick, disabled }) {
  const [ready, setReady] = useState(false);
  const [poland, setPoland] = useState(null);

  // Mapę tworzymy dopiero po zamontowaniu w przeglądarce
  useEffect(() => {
    setReady(true);
  }, []);

  // Granice Polski z pliku w folderze public
  useEffect(() => {
    fetch("/poland.geo.json")
      .then((r) => r.json())
      .then(setPoland)
      .catch((err) => console.error("Nie udało się wczytać granic Polski:", err));
  }, []);

  if (!ready) return null;

  return (
    <MapContainer
      bounds={POLAND_BOUNDS}
      maxBounds={POLAND_BOUNDS}
      maxBoundsViscosity={1.0}
      minZoom={6}
      maxZoom={11}
      zoomSnap={0.5}
      scrollWheelZoom={true}
      style={{ height: "100%", width: "100%" }}
    >
      {/* Kafelki bez nazw miast (Esri), kolejność w adresie: z/y/x */}
      <TileLayer
        attribution="Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ"
        url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}"
        maxZoom={11}
      />

      {/* Niewidoczny wielokąt Polski: klik działa tylko w jego granicach */}
      {poland && (
        <GeoJSON
          data={poland}
          style={{
            color: "#374151",
            weight: 2,
            fillColor: "#000000",
            fillOpacity: 0.02,
          }}
          eventHandlers={{
            click: (e) => {
              if (disabled) return;
              onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
            },
          }}
        />
      )}

      {/* Strzał gracza: zawsze maks. jeden znacznik */}
      {guess && (
        <CircleMarker
          center={[guess.lat, guess.lng]}
          radius={9}
          interactive={false}
          pathOptions={{
            color: "#ffffff",
            weight: 3,
            fillColor: "#2563eb",
            fillOpacity: 1,
          }}
        />
      )}

      {/* Prawdziwe położenie miasta po zatwierdzeniu */}
      {target && (
        <CircleMarker
          center={[target.lat, target.lng]}
          radius={9}
          interactive={false}
          pathOptions={{
            color: "#ffffff",
            weight: 3,
            fillColor: "#dc2626",
            fillOpacity: 1,
          }}
        />
      )}

      {/* Linia między strzałem a miastem */}
      {guess && target && (
        <Polyline
          interactive={false}
          pathOptions={{ color: "#dc2626", weight: 2, dashArray: "6 6" }}
          positions={[
            [guess.lat, guess.lng],
            [target.lat, target.lng],
          ]}
        />
      )}
    </MapContainer>
  );
}