export type TrafficCategory =
  | "emergency"
  | "lost-comms"
  | "unlawful-interference"
  | "priority"
  | "routine";

export interface FlightTelemetry {
  icao24: string;
  callsign: string;
  originCountry: string;
  longitude: number | null;
  latitude: number | null;
  baroAltitude: number | null;
  geoAltitude: number | null;
  velocity: number | null;
  heading: number | null;
  verticalRate: number | null;
  squawk: string;
  onGround: boolean;
  lastContact: number;
  lastPositionUpdate: number | null;
  category: TrafficCategory;
  alertLabel: string;
  trackerLinks: {
    adsbExchange: string;
    flightradar24: string;
  };
}

export interface FlightApiResponse {
  flights: FlightTelemetry[];
  generatedAt: string;
  source: "opensky" | "mock";
  note: string;
}
