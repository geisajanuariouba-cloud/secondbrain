"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { MapPin } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, SectionTitle, Badge } from "@/components/ui/card";
import { TRIPS, type Trip } from "@/lib/data";

const TRIP_STATUS_COLORS: Record<string, string> = {
  Sonho: "var(--c-lilac)",
  Planejando: "var(--c-amber)",
  Confirmada: "var(--c-green)",
  Realizada: "var(--secondary)",
};

const TRIP_EMOJIS: Record<string, string> = {
  Sonho: "✨",
  Planejando: "📋",
  Confirmada: "✅",
  Realizada: "🎉",
};

const TRIPS_STORAGE_KEY = "compras-trips";
const TRIPS_SEEDED_KEY = "compras-trips-seeded";

const HEIST_TRIPS: Trip[] = [
  { id: "trip-rio", destination: "Rio de Janeiro", status: "Sonho", notes: "La Casa de Papel 🎭" },
  { id: "trip-tokyo", destination: "Tóquio", status: "Sonho", notes: "La Casa de Papel 🎭" },
  { id: "trip-nairobi", destination: "Nairóbi", status: "Sonho", notes: "La Casa de Papel 🎭" },
  { id: "trip-moscow", destination: "Moscou", status: "Sonho", notes: "La Casa de Papel 🎭" },
  { id: "trip-denver", destination: "Denver", status: "Sonho", notes: "La Casa de Papel 🎭" },
  { id: "trip-oslo", destination: "Oslo", status: "Sonho", notes: "La Casa de Papel 🎭" },
  { id: "trip-helsinki", destination: "Helsinque", status: "Sonho", notes: "La Casa de Papel 🎭" },
  { id: "trip-berlim", destination: "Berlim", status: "Sonho", notes: "La Casa de Papel 🎭" },
];

function loadTrips(): Trip[] {
  if (typeof window === "undefined") return TRIPS;
  try {
    const seeded = localStorage.getItem(TRIPS_SEEDED_KEY);
    const saved = localStorage.getItem(TRIPS_STORAGE_KEY);
    return saved ? JSON.parse(saved) : seeded ? TRIPS : HEIST_TRIPS;
  } catch {
    return HEIST_TRIPS;
  }
}

export default function ViagensPage() {
  const [trips, setTrips] = useState<Trip[]>(TRIPS);
  useEffect(() => {
    const loaded = loadTrips();
    setTrips(loaded);
    if (localStorage.getItem(TRIPS_STORAGE_KEY) === null) {
      localStorage.setItem(TRIPS_STORAGE_KEY, JSON.stringify(loaded));
    }
    if (!localStorage.getItem(TRIPS_SEEDED_KEY)) localStorage.setItem(TRIPS_SEEDED_KEY, "1");
  }, []);
  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <PageHeader title="Viagens" subtitle="Destinos, sonhos e planos de viagem" icon={<MapPin size={24} />} accent="var(--c-cyan)" />
      {/* Viagens */}
      <Card>
        <SectionTitle>
          <span className="flex items-center gap-2">
            <MapPin size={16} style={{ color: "var(--c-cyan)" }} />
            Viagens
          </span>
        </SectionTitle>
        <div className="mt-3 space-y-3">
          {trips.map((trip, i) => (
            <motion.div
              key={trip.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className="flex items-start gap-3 rounded-2xl border border-border bg-surface-2/40 p-4"
            >
              <span className="text-2xl">{TRIP_EMOJIS[trip.status]}</span>
              <div className="flex-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="font-semibold">{trip.destination}</p>
                  <Badge color={TRIP_STATUS_COLORS[trip.status]}>{trip.status}</Badge>
                </div>
                <div className="mt-1 flex flex-wrap gap-3 text-xs text-text-muted">
                  {trip.date && <span>📅 {trip.date}</span>}
                  {trip.budget && <span>💰 Orçamento: R$ {trip.budget.toLocaleString("pt-BR")}</span>}
                  {trip.notes && <span>📝 {trip.notes}</span>}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </Card>
    </div>
  );
}
