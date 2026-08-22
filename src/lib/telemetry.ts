import { FlightApiResponse, FlightTelemetry, TrafficCategory } from "@/lib/types";

const OPENSKY_URL =
  process.env.OPENSKY_API_URL ?? "https://opensky-network.org/api/states/all";
const FALLBACK_NOTE =
  "Showing synthetic traffic because live telemetry is unavailable or rate-limited.";

const SQUAWK_LABELS: Record<string, { label: string; category: TrafficCategory }> = {
  "7700": { label: "General emergency", category: "emergency" },
  "7600": { label: "Lost communications", category: "lost-comms" },
  "7500": { label: "Unlawful interference", category: "unlawful-interference" },
};

const AIRLINES = [
  "N123SM",
  "BAW217",
  "DAL451",
  "RYR82Q",
  "JBU907",
  "UAE6AF",
  "KLM81D",
  "AFR41L",
  "AAL209",
  "SWA302",
  "EZY51RT",
  "QTR7MP",
];

function categoryFromSquawk(squawk?: string | null) {
  if (squawk && SQUAWK_LABELS[squawk]) {
    return SQUAWK_LABELS[squawk];
  }

  if (squawk?.startsWith("2") || squawk?.startsWith("4")) {
    return { label: "Priority traffic", category: "priority" as const };
  }

  return { label: "Routine traffic", category: "routine" as const };
}

function trackerLinks(icao24: string) {
  const code = icao24.toLowerCase();

  return {
    adsbExchange: `https://globe.adsbexchange.com/?icao=${code}`,
    flightradar24: `https://www.flightradar24.com/data/aircraft/${code}`,
  };
}

function toNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function normalizeFlight(
  state: unknown[],
  fallbackCountry = "Unknown origin",
): FlightTelemetry | null {
  const icao24 = typeof state[0] === "string" ? state[0].trim().toLowerCase() : "";

  if (!icao24) {
    return null;
  }

  const squawk = typeof state[14] === "string" ? state[14].trim() : "0000";
  const { label, category } = categoryFromSquawk(squawk);

  return {
    icao24,
    callsign:
      typeof state[1] === "string" && state[1].trim().length > 0
        ? state[1].trim()
        : "Unknown",
    originCountry:
      typeof state[2] === "string" && state[2].trim().length > 0
        ? state[2].trim()
        : fallbackCountry,
    lastPositionUpdate: toNumber(state[3]),
    lastContact: toNumber(state[4]) ?? Math.floor(Date.now() / 1000),
    longitude: toNumber(state[5]),
    latitude: toNumber(state[6]),
    baroAltitude: toNumber(state[7]),
    onGround: Boolean(state[8]),
    velocity: toNumber(state[9]),
    heading: toNumber(state[10]),
    verticalRate: toNumber(state[11]),
    geoAltitude: toNumber(state[13]),
    squawk,
    category,
    alertLabel: label,
    trackerLinks: trackerLinks(icao24),
  };
}

function createMockFlight(index: number): FlightTelemetry {
  const notableCodes = ["7700", "7600", "7500", "4453", "2331", "1200"];
  const squawk = notableCodes[index % notableCodes.length] ?? "1200";
  const { label, category } = categoryFromSquawk(squawk);
  const icao24 = `4ca${(1200 + index).toString(16)}`;
  const centerLat = 51.5072;
  const centerLon = -0.1276;
  const offset = (index - 5) * 0.72;

  return {
    icao24,
    callsign: AIRLINES[index % AIRLINES.length] ?? `SQK${index}`,
    originCountry: ["United Kingdom", "France", "Germany", "Netherlands"][index % 4] ?? "Unknown",
    latitude: Number((centerLat + Math.sin(index * 1.7) * 6.5 + offset * 0.15).toFixed(4)),
    longitude: Number((centerLon + Math.cos(index * 1.3) * 8.5 - offset * 0.15).toFixed(4)),
    baroAltitude: 1800 + index * 1450,
    geoAltitude: 1900 + index * 1425,
    velocity: 115 + index * 21,
    heading: (index * 31) % 360,
    verticalRate: index % 3 === 0 ? 320 : -180,
    squawk,
    onGround: index === 0,
    lastContact: Math.floor(Date.now() / 1000) - index * 11,
    lastPositionUpdate: Math.floor(Date.now() / 1000) - index * 17,
    category,
    alertLabel: label,
    trackerLinks: trackerLinks(icao24),
  };
}

function sortFlights(flights: FlightTelemetry[]) {
  const severityOrder: Record<TrafficCategory, number> = {
    emergency: 0,
    "lost-comms": 1,
    "unlawful-interference": 2,
    priority: 3,
    routine: 4,
  };

  return [...flights].sort((left, right) => {
    const severity = severityOrder[left.category] - severityOrder[right.category];

    if (severity !== 0) {
      return severity;
    }

    return right.lastContact - left.lastContact;
  });
}

export function buildMockResponse(note = FALLBACK_NOTE): FlightApiResponse {
  const flights = Array.from({ length: 12 }, (_, index) => createMockFlight(index));

  return {
    flights: sortFlights(flights),
    generatedAt: new Date().toISOString(),
    source: "mock",
    note,
  };
}

export async function fetchTelemetry(): Promise<FlightApiResponse> {
  const headers = new Headers();
  const username = process.env.OPENSKY_USERNAME;
  const password = process.env.OPENSKY_PASSWORD;

  if (username && password) {
    headers.set(
      "Authorization",
      `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`,
    );
  }

  try {
    const response = await fetch(OPENSKY_URL, {
      headers,
      next: { revalidate: 15 },
    });

    if (!response.ok) {
      return buildMockResponse(
        response.status === 429
          ? "OpenSky rate-limited the request, so mock traffic is currently displayed."
          : `Live telemetry request returned HTTP ${response.status}; mock traffic is displayed instead.`,
      );
    }

    const payload = (await response.json()) as { states?: unknown[][] } | null;
    const flights =
      payload?.states
        ?.map((state) => normalizeFlight(state))
        .filter((flight): flight is FlightTelemetry => {
          return flight !== null && flight.latitude !== null && flight.longitude !== null;
        }) ?? [];

    if (flights.length === 0) {
      return buildMockResponse("OpenSky returned no aircraft with position data; mock traffic is displayed.");
    }

    return {
      flights: sortFlights(flights).slice(0, 40),
      generatedAt: new Date().toISOString(),
      source: "opensky",
      note: username
        ? "Live telemetry via authenticated OpenSky access."
        : "Live telemetry via anonymous OpenSky access with fallback protection.",
    };
  } catch {
    return buildMockResponse();
  }
}
