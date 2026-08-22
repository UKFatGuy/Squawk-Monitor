"use client";

import { useEffect, useMemo, useState } from "react";
import { FlightApiResponse, FlightTelemetry, TrafficCategory } from "@/lib/types";

const categoryStyles: Record<TrafficCategory, { badge: string; ring: string; dot: string }> = {
  emergency: {
    badge: "bg-red-500/20 text-red-200 ring-red-500/40",
    ring: "border-red-500/50 bg-red-500/10",
    dot: "bg-red-400 shadow-[0_0_24px_rgba(248,113,113,0.85)]",
  },
  "lost-comms": {
    badge: "bg-amber-500/20 text-amber-100 ring-amber-500/40",
    ring: "border-amber-500/50 bg-amber-500/10",
    dot: "bg-amber-300 shadow-[0_0_24px_rgba(252,211,77,0.85)]",
  },
  "unlawful-interference": {
    badge: "bg-fuchsia-500/20 text-fuchsia-100 ring-fuchsia-500/40",
    ring: "border-fuchsia-500/50 bg-fuchsia-500/10",
    dot: "bg-fuchsia-300 shadow-[0_0_24px_rgba(240,171,252,0.85)]",
  },
  priority: {
    badge: "bg-cyan-500/20 text-cyan-100 ring-cyan-500/40",
    ring: "border-cyan-500/50 bg-cyan-500/10",
    dot: "bg-cyan-300 shadow-[0_0_18px_rgba(103,232,249,0.7)]",
  },
  routine: {
    badge: "bg-slate-500/20 text-slate-100 ring-slate-400/30",
    ring: "border-slate-500/40 bg-slate-500/10",
    dot: "bg-emerald-300 shadow-[0_0_16px_rgba(110,231,183,0.55)]",
  },
};

const POLL_INTERVAL_MS = 20_000;

function formatAltitude(value: number | null) {
  return value === null ? "—" : `${Math.round(value * 3.28084).toLocaleString()} ft`;
}

function formatSpeed(value: number | null) {
  return value === null ? "—" : `${Math.round(value * 1.94384)} kt`;
}

function formatHeading(value: number | null) {
  return value === null ? "—" : `${Math.round(value)}°`;
}

function formatUpdated(lastContact: number) {
  const seconds = Math.max(0, Math.round(Date.now() / 1000) - lastContact);
  return `${seconds}s ago`;
}

function getRadarPosition(
  flight: FlightTelemetry,
  bounds: { minLat: number; maxLat: number; minLon: number; maxLon: number },
) {
  const lat = flight.latitude ?? bounds.minLat;
  const lon = flight.longitude ?? bounds.minLon;
  const latRange = Math.max(0.1, bounds.maxLat - bounds.minLat);
  const lonRange = Math.max(0.1, bounds.maxLon - bounds.minLon);

  return {
    top: `${12 + ((bounds.maxLat - lat) / latRange) * 76}%`,
    left: `${12 + ((lon - bounds.minLon) / lonRange) * 76}%`,
  };
}

async function loadFlights(signal?: AbortSignal) {
  const response = await fetch("/api/flights", {
    signal,
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Flight feed request failed with HTTP ${response.status}`);
  }

  return (await response.json()) as FlightApiResponse;
}

function RadarScope({ flights }: { flights: FlightTelemetry[] }) {
  const visibleFlights = flights.slice(0, 12);
  const bounds = useMemo(() => {
    if (visibleFlights.length === 0) {
      return {
        minLat: 0,
        maxLat: 1,
        minLon: 0,
        maxLon: 1,
      };
    }

    const latitudes = visibleFlights.map((flight) => flight.latitude ?? 0);
    const longitudes = visibleFlights.map((flight) => flight.longitude ?? 0);

    return {
      minLat: Math.min(...latitudes),
      maxLat: Math.max(...latitudes),
      minLon: Math.min(...longitudes),
      maxLon: Math.max(...longitudes),
    };
  }, [visibleFlights]);

  return (
    <section className="rounded-3xl border border-cyan-500/20 bg-slate-950/70 p-5 shadow-2xl shadow-cyan-950/30">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.32em] text-cyan-300/70">Radar scope</p>
          <h2 className="mt-2 text-xl font-semibold text-slate-50">Relative position board</h2>
        </div>
        <p className="rounded-full border border-cyan-400/20 px-3 py-1 text-xs text-cyan-100/80">
          {visibleFlights.length} targets
        </p>
      </div>
      <div className="relative aspect-square overflow-hidden rounded-full border border-cyan-400/30 bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.16),transparent_30%),linear-gradient(180deg,rgba(15,23,42,0.98),rgba(2,6,23,1))]">
        <div className="absolute inset-[10%] rounded-full border border-cyan-300/15" />
        <div className="absolute inset-[24%] rounded-full border border-cyan-300/15" />
        <div className="absolute inset-[38%] rounded-full border border-cyan-300/15" />
        <div className="absolute left-1/2 top-[8%] h-[84%] w-px -translate-x-1/2 bg-cyan-300/10" />
        <div className="absolute left-[8%] top-1/2 h-px w-[84%] -translate-y-1/2 bg-cyan-300/10" />
        <div className="absolute inset-0 animate-[spin_12s_linear_infinite] bg-[conic-gradient(from_90deg_at_50%_50%,rgba(34,211,238,0.15),transparent_16%,transparent_100%)]" />
        {visibleFlights.map((flight) => {
          const position = getRadarPosition(flight, bounds);
          const style = categoryStyles[flight.category];

          return (
            <div
              key={`${flight.icao24}-${flight.lastContact}`}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={position}
            >
              <div className={`h-3 w-3 rounded-full ${style.dot}`} />
              <p className="mt-2 whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.18em] text-cyan-100/80">
                {flight.callsign}
              </p>
            </div>
          );
        })}
        {visibleFlights.length === 0 ? (
          <div className="absolute inset-0 flex items-center justify-center px-8 text-center text-sm text-cyan-100/70">
            Telemetry targets will appear here as soon as the first feed snapshot arrives.
          </div>
        ) : null}
      </div>
    </section>
  );
}

function FlightRow({ flight }: { flight: FlightTelemetry }) {
  const style = categoryStyles[flight.category];

  return (
    <tr className="border-t border-white/6 text-sm text-slate-200/90">
      <td className="px-4 py-3 font-mono text-cyan-100">{flight.callsign}</td>
      <td className="px-4 py-3 font-mono uppercase text-slate-300">{flight.icao24}</td>
      <td className="px-4 py-3 text-slate-300">{flight.originCountry}</td>
      <td className="px-4 py-3">
        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1 ${style.badge}`}>
          {flight.squawk} · {flight.alertLabel}
        </span>
      </td>
      <td className="px-4 py-3">{formatAltitude(flight.geoAltitude ?? flight.baroAltitude)}</td>
      <td className="px-4 py-3">{formatSpeed(flight.velocity)}</td>
      <td className="px-4 py-3">{formatHeading(flight.heading)}</td>
      <td className="px-4 py-3 text-slate-400">{formatUpdated(flight.lastContact)}</td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap gap-2">
          <a
            className="rounded-full border border-cyan-400/20 px-3 py-1 text-xs text-cyan-100 transition hover:border-cyan-300/40 hover:bg-cyan-400/10"
            href={flight.trackerLinks.adsbExchange}
            target="_blank"
            rel="noreferrer"
          >
            ADSBexchange
          </a>
          <a
            className="rounded-full border border-slate-400/20 px-3 py-1 text-xs text-slate-200 transition hover:border-slate-300/40 hover:bg-slate-400/10"
            href={flight.trackerLinks.flightradar24}
            target="_blank"
            rel="noreferrer"
          >
            Flightradar24
          </a>
        </div>
      </td>
    </tr>
  );
}

export function SquawkDashboard() {
  const [data, setData] = useState<FlightApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    let activeController: AbortController | null = null;

    const request = async (initial = false) => {
      activeController?.abort();
      const controller = new AbortController();
      activeController = controller;

      try {
        if (initial) {
          setIsLoading(true);
        } else {
          setIsRefreshing(true);
        }

        const nextData = await loadFlights(controller.signal);
        setData(nextData);
        setError(null);
      } catch (requestError) {
        if (controller.signal.aborted) {
          return;
        }

        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to refresh telemetry right now.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    };

    void request(true);
    const interval = setInterval(() => {
      void request();
    }, POLL_INTERVAL_MS);

    return () => {
      activeController?.abort();
      clearInterval(interval);
    };
  }, []);

  const flights = data?.flights ?? [];
  const notableFlights = flights.filter((flight) => flight.category !== "routine");
  const emergencyCount = flights.filter((flight) => flight.category === "emergency").length;
  const trackedSpeeds = flights.filter((flight) => flight.velocity !== null);
  const averageSpeed =
    trackedSpeeds.length > 0
      ? Math.round(
          trackedSpeeds.reduce((total, flight) => total + (flight.velocity ?? 0), 0) /
            trackedSpeeds.length,
        )
      : 0;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <section className="rounded-[2rem] border border-cyan-500/20 bg-slate-950/65 p-6 shadow-2xl shadow-cyan-950/20">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs uppercase tracking-[0.36em] text-cyan-300/75">
              SquawkMonitor · flight deck
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Track emergency squawks before they disappear into the noise.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
              A fast, dark-mode aviation dashboard that polls live OpenSky telemetry when
              available and falls back to mock traffic instantly when live data is blocked,
              slow, or rate-limited.
            </p>
          </div>
          <div className="grid gap-3 text-sm text-slate-200 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/8 bg-white/5 px-4 py-3">
              <p className="text-xs uppercase tracking-[0.25em] text-slate-400">Source</p>
              <p className="mt-2 font-semibold text-white">
                {data?.source === "opensky" ? "OpenSky live feed" : "Mock traffic fallback"}
              </p>
            </div>
            <div className="rounded-2xl border border-white/8 bg-white/5 px-4 py-3">
              <p className="text-xs uppercase tracking-[0.25em] text-slate-400">Refresh</p>
              <p className="mt-2 font-semibold text-white">Every 20 seconds</p>
            </div>
            <div className="rounded-2xl border border-white/8 bg-white/5 px-4 py-3">
              <p className="text-xs uppercase tracking-[0.25em] text-slate-400">Last update</p>
              <p className="mt-2 font-semibold text-white">
                {data ? new Date(data.generatedAt).toLocaleTimeString() : "Starting feed"}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Tracked aircraft", value: flights.length, tone: "text-cyan-100" },
          { label: "Emergency 7700", value: emergencyCount, tone: "text-red-200" },
          { label: "Priority traffic", value: notableFlights.length, tone: "text-amber-100" },
          { label: "Average speed", value: `${Math.round(averageSpeed * 1.94384) || 0} kt`, tone: "text-emerald-100" },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-3xl border border-white/8 bg-slate-900/80 p-5 shadow-xl shadow-slate-950/20"
          >
            <p className="text-xs uppercase tracking-[0.3em] text-slate-400">{metric.label}</p>
            <p className={`mt-3 text-3xl font-semibold ${metric.tone}`}>{metric.value}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <RadarScope flights={flights.length > 0 ? flights : []} />

        <section className="rounded-3xl border border-white/8 bg-slate-950/70 p-5 shadow-2xl shadow-slate-950/20">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.32em] text-slate-400">Alert queue</p>
              <h2 className="mt-2 text-xl font-semibold text-white">Notable squawk traffic</h2>
            </div>
            <span
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs ring-1 ${
                isRefreshing
                  ? "bg-cyan-500/20 text-cyan-100 ring-cyan-400/40"
                  : "bg-emerald-500/20 text-emerald-100 ring-emerald-400/30"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isRefreshing ? "bg-cyan-300" : "bg-emerald-300"
                }`}
              />
              {isRefreshing ? "Refreshing" : "Feed healthy"}
            </span>
          </div>
          <div className="mt-5 space-y-3">
            {notableFlights.length > 0 ? (
              notableFlights.slice(0, 6).map((flight) => {
                const style = categoryStyles[flight.category];

                return (
                  <article
                    key={`${flight.icao24}-${flight.lastContact}-alert`}
                    className={`rounded-2xl border p-4 ${style.ring}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-lg font-semibold text-white">
                          {flight.callsign}
                        </p>
                        <p className="mt-1 text-sm text-slate-300">
                          {flight.originCountry} · {flight.icao24.toUpperCase()}
                        </p>
                      </div>
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${style.badge}`}>
                        {flight.squawk}
                      </span>
                    </div>
                    <div className="mt-3 grid gap-2 text-sm text-slate-200 sm:grid-cols-3">
                      <p>{flight.alertLabel}</p>
                      <p>{formatAltitude(flight.geoAltitude ?? flight.baroAltitude)}</p>
                      <p>{formatSpeed(flight.velocity)}</p>
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="rounded-2xl border border-white/8 bg-white/5 p-4 text-sm text-slate-300">
                No notable squawks are active right now. Routine traffic is still listed below.
              </div>
            )}
          </div>
          <div className="mt-5 rounded-2xl border border-cyan-500/15 bg-cyan-400/8 p-4 text-sm leading-6 text-cyan-50/90">
            {data?.note ??
              "Waiting for telemetry. The dashboard will load mock traffic immediately if live data is unavailable."}
          </div>
          {error ? (
            <div className="mt-4 rounded-2xl border border-red-500/25 bg-red-500/10 p-4 text-sm text-red-100">
              {error}
            </div>
          ) : null}
        </section>
      </section>

      <section className="overflow-hidden rounded-3xl border border-white/8 bg-slate-950/75 shadow-2xl shadow-slate-950/20">
        <div className="flex flex-col gap-3 border-b border-white/8 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.32em] text-slate-400">Traffic board</p>
            <h2 className="mt-2 text-xl font-semibold text-white">Live aircraft list</h2>
          </div>
          <p className="text-sm text-slate-400">
            Emergency and notable traffic is sorted to the top for quicker scanning.
          </p>
        </div>

        {isLoading ? (
          <div className="px-5 py-16 text-center text-sm text-slate-300">
            Initialising telemetry feed…
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse">
              <thead className="bg-white/4 text-left text-xs uppercase tracking-[0.24em] text-slate-400">
                <tr>
                  <th className="px-4 py-3">Callsign</th>
                  <th className="px-4 py-3">ICAO</th>
                  <th className="px-4 py-3">Origin</th>
                  <th className="px-4 py-3">Squawk</th>
                  <th className="px-4 py-3">Altitude</th>
                  <th className="px-4 py-3">Speed</th>
                  <th className="px-4 py-3">Heading</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3">Tracker links</th>
                </tr>
              </thead>
              <tbody>
                {flights.map((flight) => (
                  <FlightRow key={`${flight.icao24}-${flight.lastContact}`} flight={flight} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
