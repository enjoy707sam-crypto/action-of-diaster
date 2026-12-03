import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  InputClarificationResult,
  ModelPreference,
  RealWorldData,
  RealWorldEarthquake,
  RiskLevel,
  SaferPlaceCandidate,
  ScenarioInput,
  SimulationAnalysis,
  SimulationParameters,
} from './src/types/emergency.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();

const FAST_AI_MODEL = 'gemini-3.1-flash-lite';
const PRIMARY_AI_MODEL = 'gemini-4-hydrogen';

const SUPPORTED_AI_MODELS = new Set<string>([
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
]);

let primaryQuotaCooldownUntil = 0;

function resolveModelRouting(
  preference: ModelPreference | undefined,
  taskComplexity: 'simple' | 'complex'
): { model: string; thinkingLevel: ThinkingLevel; routingReason: string } {
  const pref: ModelPreference =
    preference === 'fast' || preference === 'standard' || preference === 'deep' || preference === 'auto'
      ? preference
      : 'auto';

  if (pref === 'fast' || (pref === 'auto' && taskComplexity === 'simple')) {
    return {
      model: FAST_AI_MODEL,
      thinkingLevel: ThinkingLevel.MINIMAL,
      routingReason:
        pref === 'auto'
          ? 'Smart Routing selected Gemini 3.1 Flash Lite for low-latency input intelligence and triage.'
          : 'User-selected fast model (Gemini 3.1 Flash Lite) for rapid response.',
    };
  }

  if (pref === 'auto' && Date.now() < primaryQuotaCooldownUntil) {
    return {
      model: FAST_AI_MODEL,
      thinkingLevel: ThinkingLevel.MINIMAL,
      routingReason:
        'Smart Routing automatically selected Gemini 3.1 Flash Lite while Gemini 4 Hydrogen daily free-tier quota is cooling down.',
    };
  }

  if (pref === 'deep') {
    return {
      model: PRIMARY_AI_MODEL,
      thinkingLevel: ThinkingLevel.HIGH,
      routingReason:
        'User-selected Deep Reasoning mode (Gemini 4 Hydrogen with high thinking depth) for multi-decision and evidence synthesis.',
    };
  }

  return {
    model: PRIMARY_AI_MODEL,
    thinkingLevel: ThinkingLevel.MEDIUM,
    routingReason:
      pref === 'auto'
        ? 'Smart Routing selected Gemini 4 Hydrogen (Medium reasoning) for balanced multi-layer intelligence.'
        : 'User-selected Standard model (Gemini 4 Hydrogen).',
  };
}

function validateAiConfiguration(): { ok: boolean; model: string; fastModel: string; reason?: string } {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return {
      ok: false,
      model: PRIMARY_AI_MODEL,
      fastModel: FAST_AI_MODEL,
      reason: 'Gemini API key is not configured in backend environment secrets.',
    };
  }
  if (!SUPPORTED_AI_MODELS.has(PRIMARY_AI_MODEL) || !SUPPORTED_AI_MODELS.has(FAST_AI_MODEL)) {
    return {
      ok: false,
      model: PRIMARY_AI_MODEL,
      fastModel: FAST_AI_MODEL,
      reason: 'Configured AI models are not in the supported registry.',
    };
  }
  return { ok: true, model: PRIMARY_AI_MODEL, fastModel: FAST_AI_MODEL };
}

function getAiClient(): GoogleGenAI {
  const configCheck = validateAiConfiguration();
  if (!configCheck.ok) {
    const err = new Error(configCheck.reason || 'AI configuration is invalid.');
    (err as Error & { status?: number }).status = 401;
    throw err;
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`${label} timed out after ${Math.round(timeoutMs / 1000)}s.`);
      (err as Error & { status?: number }).status = 504;
      reject(err);
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

interface ParsedUpstreamError {
  httpStatus: number;
  code: string;
  userMessage: string;
  retryable: boolean;
}

function isDailyQuotaError(err: unknown): boolean {
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  const lower = rawMessage.toLowerCase();
  return (
    lower.includes('perday') ||
    lower.includes('per day') ||
    lower.includes('generaterequestsperday') ||
    lower.includes('free_tier_requests')
  );
}

function isQuotaOrOverloadError(err: unknown): boolean {
  const parsed = parseUpstreamGeminiError(err);
  return parsed.httpStatus === 429 || parsed.httpStatus === 503;
}

function parseUpstreamGeminiError(err: unknown): ParsedUpstreamError {
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  const numericStatus =
    typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : typeof (err as { code?: unknown })?.code === 'number'
        ? (err as { code: number }).code
        : 0;

  let extractedCode = numericStatus;
  let extractedStatusStr = '';
  let extractedMsg = rawMessage;

  const jsonStart = rawMessage.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(rawMessage.slice(jsonStart)) as {
        error?: { code?: number; status?: string; message?: string };
        code?: number;
        status?: string;
        message?: string;
      };
      const inner = parsed.error ?? parsed;
      if (typeof inner.code === 'number') extractedCode = inner.code;
      if (typeof inner.status === 'string') extractedStatusStr = inner.status;
      if (typeof inner.message === 'string') extractedMsg = inner.message;
    } catch {
      // ignore malformed json fragments
    }
  }

  const combined = `${extractedStatusStr} ${extractedMsg} ${rawMessage}`.toLowerCase();

  if (
    extractedCode === 503 ||
    combined.includes('unavailable') ||
    combined.includes('high demand') ||
    combined.includes('service unavailable') ||
    combined.includes('overloaded')
  ) {
    return {
      httpStatus: 503,
      code: 'AI_UNAVAILABLE',
      userMessage:
        'The AI intelligence provider is temporarily unavailable due to high demand (HTTP 503). Please wait a moment and retry.',
      retryable: true,
    };
  }

  if (
    extractedCode === 429 ||
    combined.includes('resource_exhausted') ||
    combined.includes('rate limit') ||
    combined.includes('quota')
  ) {
    if (isDailyQuotaError(err)) {
      return {
        httpStatus: 429,
        code: 'AI_DAILY_QUOTA_EXCEEDED',
        userMessage:
          'The daily free-tier AI request quota has been reached (HTTP 429). Switch to Gemini 3.1 Flash Lite (Fast) or try again after quota resets.',
        retryable: false,
      };
    }
    return {
      httpStatus: 429,
      code: 'AI_RATE_LIMITED',
      userMessage:
        'AI request rate limit exceeded (HTTP 429). Please wait a few seconds before retrying.',
      retryable: true,
    };
  }

  if (
    extractedCode === 401 ||
    combined.includes('api_key_invalid') ||
    combined.includes('invalid api key') ||
    combined.includes('unauthenticated') ||
    combined.includes('not configured')
  ) {
    return {
      httpStatus: 401,
      code: 'AI_AUTH_ERROR',
      userMessage:
        'AI provider authentication failed (HTTP 401). Please verify GEMINI_API_KEY in Settings > Secrets.',
      retryable: false,
    };
  }

  if (
    extractedCode === 403 ||
    combined.includes('permission_denied') ||
    combined.includes('forbidden')
  ) {
    return {
      httpStatus: 403,
      code: 'AI_PERMISSION_ERROR',
      userMessage:
        'The configured API key does not have permission for this model or request (HTTP 403).',
      retryable: false,
    };
  }

  if (extractedCode === 404 || combined.includes('not_found')) {
    return {
      httpStatus: 404,
      code: 'MODEL_UNAVAILABLE',
      userMessage:
        'The selected AI model is unavailable. Try switching to another supported model.',
      retryable: false,
    };
  }

  if (
    combined.includes('abort') ||
    combined.includes('timeout') ||
    combined.includes('econnreset') ||
    combined.includes('fetch failed') ||
    extractedCode === 502 ||
    extractedCode === 504
  ) {
    return {
      httpStatus: 503,
      code: 'AI_GATEWAY_TIMEOUT',
      userMessage:
        'The connection to the AI intelligence service timed out. Your inputs are preserved—please retry.',
      retryable: true,
    };
  }

  if (combined.includes('could not resolve geographic coordinates')) {
    return {
      httpStatus: 400,
      code: 'INVALID_LOCATION',
      userMessage: extractedMsg,
      retryable: false,
    };
  }

  return {
    httpStatus: 500,
    code: 'AI_INTERNAL_ERROR',
    userMessage:
      'An internal server error occurred while processing the AI analysis (HTTP 500). Your inputs are preserved—please retry.',
    retryable: false,
  };
}

// Per-IP sliding window rate limiter for /api/*
const rateLimitBuckets = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 40;

function apiRateLimiter(req: Request, res: Response, next: NextFunction) {
  if (req.path === '/ai/health') {
    next();
    return;
  }
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const recent = (rateLimitBuckets.get(ip) ?? []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    res.status(429).json({
      code: 'RATE_LIMIT_EXCEEDED',
      retryable: true,
      status: 429,
      error: 'Too many requests in a short period (HTTP 429). Please pause briefly before retrying.',
    });
    return;
  }
  recent.push(now);
  rateLimitBuckets.set(ip, recent);
  next();
}

// Bounded TTL response cache
interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}
const simulationCache = new Map<string, CacheEntry<SimulationAnalysis>>();
const realWorldCache = new Map<string, CacheEntry<RealWorldData>>();
const MAX_CACHE_ITEMS = 40;

function getCached<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    map.delete(key);
    return null;
  }
  return entry.value;
}

function setCached<T>(map: Map<string, CacheEntry<T>>, key: string, value: T, ttlMs: number) {
  if (map.size >= MAX_CACHE_ITEMS) {
    const oldestKey = map.keys().next().value;
    if (oldestKey) map.delete(oldestKey);
  }
  map.set(key, { value, expiresAt: Date.now() + ttlMs });
}

interface GeoCoords {
  displayName: string;
  lat: number;
  lng: number;
  geocodeSource: string;
}

const CITY_FALLBACKS: Array<{ match: RegExp; coords: GeoCoords }> = [
  {
    match: /chennai/i,
    coords: {
      displayName: 'Chennai, Tamil Nadu, India',
      lat: 13.0827,
      lng: 80.2707,
      geocodeSource: 'Geographic Reference Fallback',
    },
  },
  {
    match: /mumbai/i,
    coords: {
      displayName: 'Mumbai, Maharashtra, India',
      lat: 19.076,
      lng: 72.8777,
      geocodeSource: 'Geographic Reference Fallback',
    },
  },
  {
    match: /tamil nadu/i,
    coords: {
      displayName: 'Chennai / Coastal Tamil Nadu, India',
      lat: 13.0827,
      lng: 80.2707,
      geocodeSource: 'Geographic Reference Fallback',
    },
  },
  {
    match: /bengaluru|bangalore/i,
    coords: {
      displayName: 'Bengaluru, Karnataka, India',
      lat: 12.9716,
      lng: 77.5946,
      geocodeSource: 'Geographic Reference Fallback',
    },
  },
  {
    match: /kochi|cochin/i,
    coords: {
      displayName: 'Kochi, Kerala, India',
      lat: 9.9312,
      lng: 76.2673,
      geocodeSource: 'Geographic Reference Fallback',
    },
  },
  {
    match: /delhi/i,
    coords: {
      displayName: 'New Delhi, Delhi, India',
      lat: 28.6139,
      lng: 77.209,
      geocodeSource: 'Geographic Reference Fallback',
    },
  },
  {
    match: /kolkata/i,
    coords: {
      displayName: 'Kolkata, West Bengal, India',
      lat: 22.5726,
      lng: 88.3639,
      geocodeSource: 'Geographic Reference Fallback',
    },
  },
  {
    match: /hyderabad/i,
    coords: {
      displayName: 'Hyderabad, Telangana, India',
      lat: 17.385,
      lng: 78.4867,
      geocodeSource: 'Geographic Reference Fallback',
    },
  },
];

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 6500): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function geocodeLocation(query: string): Promise<GeoCoords> {
  const trimmed = query.trim();
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(trimmed)}`;
    const res = await fetchWithTimeout(
      url,
      {
        headers: {
          'User-Agent': 'ThinkLabX-SituationAI/2.0 (science-intelligence-console)',
          'Accept-Language': 'en',
        },
      },
      5500
    );
    if (res.ok) {
      const data = (await res.json()) as Array<{ lat: string; lon: string; display_name: string }>;
      if (Array.isArray(data) && data.length > 0) {
        return {
          displayName: data[0].display_name,
          lat: Number(data[0].lat),
          lng: Number(data[0].lon),
          geocodeSource: 'OpenStreetMap Nominatim',
        };
      }
    }
  } catch {
    // Fallback below
  }

  for (const entry of CITY_FALLBACKS) {
    if (entry.match.test(trimmed)) {
      return entry.coords;
    }
  }

  throw new Error(
    `Could not resolve geographic coordinates for "${trimmed}". Please enter a valid city, town, or region name.`
  );
}

async function reverseGeocode(lat: number, lng: number): Promise<GeoCoords> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`;
    const res = await fetchWithTimeout(
      url,
      {
        headers: {
          'User-Agent': 'ThinkLabX-SituationAI/2.0 (science-intelligence-console)',
          'Accept-Language': 'en',
        },
      },
      5500
    );
    if (res.ok) {
      const data = (await res.json()) as { display_name?: string };
      if (data?.display_name) {
        return {
          displayName: data.display_name,
          lat,
          lng,
          geocodeSource: 'Device GPS + OpenStreetMap Nominatim',
        };
      }
    }
  } catch {
    // fallback to coordinate label
  }
  return {
    displayName: `${lat.toFixed(4)}°, ${lng.toFixed(4)}°`,
    lat,
    lng,
    geocodeSource: 'Device GPS Coordinates',
  };
}

function buildSuitabilityForPlace(
  category: SaferPlaceCandidate['category'],
  emergencyType: string
): {
  status: SaferPlaceCandidate['suitabilityStatus'];
  explanation: string;
} {
  const lower = emergencyType.toLowerCase();
  if (category === 'Hospital / Medical') {
    if (lower.includes('earthquake')) {
      return {
        status: 'Medical Support Only',
        explanation:
          'Hospitals provide emergency trauma care, NOT general public shelter. Multi-storey hospital structures may face congestion or structural checks after shaking—use only if medical care is required.',
      };
    }
    if (lower.includes('flood') || lower.includes('rain') || lower.includes('cyclone')) {
      return {
        status: 'Medical Support Only',
        explanation:
          'Designated for medical emergencies, not general flood evacuation. Access roads around urban hospitals may experience waterlogging—verify route passability before traveling.',
      };
    }
    return {
      status: 'Medical Support Only',
      explanation:
        'Intended for urgent medical treatment rather than general evacuation shelter. Contact emergency services before transporting injured individuals if routes are obstructed.',
    };
  }

  if (category === 'Open Space / Park') {
    if (lower.includes('earthquake')) {
      return {
        status: 'Conditionally Suitable',
        explanation:
          'Open parks can serve as temporary assembly zones ONLY if you stay well clear of perimeter walls, tall buildings, trees, and overhead power lines during aftershocks.',
      };
    }
    if (lower.includes('flood') || lower.includes('rain') || lower.includes('cyclone')) {
      return {
        status: 'Verify Before Use',
        explanation:
          'Parks are often low-lying and exposed to wind, lightning, and water accumulation. A park is NOT a safe flood or cyclone shelter unless officially designated as elevated high ground.',
      };
    }
    if (lower.includes('fire')) {
      return {
        status: 'Conditionally Suitable',
        explanation:
          'Suitable as an emergency assembly area ONLY if positioned upwind of the smoke plume and clear of fire-fighting vehicle access lanes.',
      };
    }
    return {
      status: 'Verify Before Use',
      explanation:
        'Open space availability depends on wind direction, overhead hazards, and official local guidance. Confirm safe clearance before gathering.',
    };
  }

  if (lower.includes('earthquake')) {
    return {
      status: 'Verify Before Use',
      explanation:
        'Schools and community halls are only suitable as shelters AFTER structural inspection confirms no earthquake damage. Do not enter enclosed buildings if aftershocks are ongoing.',
    };
  }
  if (lower.includes('flood') || lower.includes('rain') || lower.includes('cyclone')) {
    return {
      status: 'Verify Before Use',
      explanation:
        'Civic halls and schools are commonly used as official relief camps, provided they sit above flood level and are officially opened by local disaster authorities.',
    };
  }
  return {
    status: 'Verify Before Use',
    explanation:
      'Public facilities require verification from local municipal or disaster authorities before being used as an active evacuation shelter.',
  };
}

async function fetchRealNearbyFacilities(
  lat: number,
  lng: number,
  emergencyType: string
): Promise<SaferPlaceCandidate[]> {
  const query = `
    [out:json][timeout:6];
    (
      node(around:3500,${lat},${lng})["amenity"="hospital"]["name"];
      way(around:3500,${lat},${lng})["amenity"="hospital"]["name"];
      node(around:3000,${lat},${lng})["leisure"="park"]["name"];
      way(around:3000,${lat},${lng})["leisure"="park"]["name"];
      node(around:3500,${lat},${lng})["amenity"~"community_centre|townhall|shelter"]["name"];
      way(around:3500,${lat},${lng})["amenity"~"community_centre|townhall|shelter"]["name"];
    );
    out center 24;
  `;

  try {
    const res = await fetchWithTimeout(
      'https://overpass-api.de/api/interpreter',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'User-Agent': 'ThinkLabX-SituationAI/2.0',
        },
        body: `data=${encodeURIComponent(query)}`,
      },
      7000
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      elements?: Array<{
        id: number;
        type: string;
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }>;
    };

    const elements = json.elements ?? [];
    const seen = new Set<string>();
    const results: SaferPlaceCandidate[] = [];

    for (const el of elements) {
      const name = el.tags?.name?.trim();
      if (!name) continue;
      const itemLat = el.lat ?? el.center?.lat;
      const itemLng = el.lon ?? el.center?.lon;
      if (typeof itemLat !== 'number' || typeof itemLng !== 'number') continue;

      const dedupKey = `${name.toLowerCase()}-${itemLat.toFixed(3)}-${itemLng.toFixed(3)}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);

      let category: SaferPlaceCandidate['category'] = 'Community / Civic Facility';
      if (el.tags?.amenity === 'hospital') {
        category = 'Hospital / Medical';
      } else if (el.tags?.leisure === 'park') {
        category = 'Open Space / Park';
      }

      const suitability = buildSuitabilityForPlace(category, emergencyType);
      const addrParts = [el.tags?.['addr:street'], el.tags?.['addr:suburb'], el.tags?.['addr:city']].filter(Boolean);

      results.push({
        id: `${el.type}-${el.id}`,
        name,
        category,
        lat: itemLat,
        lng: itemLng,
        distanceKm: haversineKm(lat, lng, itemLat, itemLng),
        suitabilityStatus: suitability.status,
        suitabilityExplanation: suitability.explanation,
        address: addrParts.length > 0 ? addrParts.join(', ') : undefined,
      });
    }

    results.sort((a, b) => a.distanceKm - b.distanceKm);

    const parks = results.filter((r) => r.category === 'Open Space / Park').slice(0, 3);
    const hospitals = results.filter((r) => r.category === 'Hospital / Medical').slice(0, 3);
    const civic = results.filter((r) => r.category === 'Community / Civic Facility').slice(0, 3);
    return [...parks, ...civic, ...hospitals].sort((a, b) => a.distanceKm - b.distanceKm);
  } catch {
    return [];
  }
}

function wmoWeatherDescription(code: number | null): string {
  if (code === null) return 'Weather code unavailable';
  const map: Record<number, string> = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Depositing rime fog',
    51: 'Light drizzle',
    53: 'Moderate drizzle',
    55: 'Dense drizzle',
    61: 'Slight rain',
    63: 'Moderate rain',
    65: 'Heavy rain',
    71: 'Slight snow fall',
    73: 'Moderate snow fall',
    75: 'Heavy snow fall',
    80: 'Slight rain showers',
    81: 'Moderate rain showers',
    82: 'Violent rain showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm with slight hail',
    99: 'Thunderstorm with heavy hail',
  };
  return map[code] ?? `WMO weather code ${code}`;
}

function stripJsonFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

app.use(express.json({ limit: '1mb' }));
app.use('/api', apiRateLimiter);

app.get('/api/ai/health', (_req: Request, res: Response) => {
  const config = validateAiConfiguration();
  res.status(config.ok ? 200 : 503).json({
    ok: config.ok,
    model: config.model,
    fastModel: config.fastModel,
    supportedPreferences: ['auto', 'fast', 'standard', 'deep'],
    error: config.ok ? undefined : config.reason,
  });
});

// Layer 1 – Fast Input Intelligence & Clarification Engine
app.post('/api/ai/clarify', async (req: Request, res: Response) => {
  try {
    const body = req.body as Partial<ScenarioInput> & { modelPreference?: ModelPreference };
    const emergencyType = (body.emergencyType ?? '').trim().slice(0, 100);
    const location = (body.location ?? '').trim().slice(0, 200);
    const description = (body.description ?? '').trim().slice(0, 2500);
    const additionalInfo = (body.additionalInfo ?? '').trim().slice(0, 1500);

    if (!emergencyType || !location || !description) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        retryable: false,
        error: 'Provide Emergency Type, Location, and Situation Description for Input Intelligence check.',
      });
      return;
    }

    const ai = getAiClient();
    const routing = resolveModelRouting(body.modelPreference === 'deep' ? 'auto' : body.modelPreference, 'simple');

    const response = await withTimeout(
      ai.models.generateContent({
        model: routing.model,
        contents: `Inspect this hypothetical scenario input for completeness and missing critical details:
Emergency Type: ${emergencyType}
Location: ${location}
Description: ${description}
Additional Info: ${additionalInfo || 'None'}`,
        config: {
          systemInstruction:
            'You are Layer 1 (Input Intelligence) of THINKLAB X. Detect key entities, list critical missing operational details (without inventing facts), and ask 2-4 crisp clarification questions that would improve risk assessment accuracy.',
          thinkingConfig: { thinkingLevel: routing.thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedDetails: {
                type: Type.OBJECT,
                properties: {
                  emergencyType: { type: Type.STRING },
                  location: { type: Type.STRING },
                  keyEntities: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['emergencyType', 'location', 'keyEntities'],
              },
              missingInformation: { type: Type.ARRAY, items: { type: Type.STRING } },
              clarificationQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
              readinessAssessment: {
                type: Type.STRING,
                description: 'Must be either "Ready for Analysis" or "Needs Clarification"',
              },
            },
            required: [
              'detectedDetails',
              'missingInformation',
              'clarificationQuestions',
              'readinessAssessment',
            ],
          },
        },
      }),
      20_000,
      'Input Intelligence check'
    );

    const parsed = JSON.parse(stripJsonFences(response.text ?? '')) as Omit<
      InputClarificationResult,
      'modelUsed'
    >;

    const result: InputClarificationResult = {
      modelUsed: routing.model,
      detectedDetails: parsed.detectedDetails ?? {
        emergencyType,
        location,
        keyEntities: [],
      },
      missingInformation: Array.isArray(parsed.missingInformation) ? parsed.missingInformation : [],
      clarificationQuestions: Array.isArray(parsed.clarificationQuestions)
        ? parsed.clarificationQuestions
        : [],
      readinessAssessment:
        parsed.readinessAssessment === 'Needs Clarification'
          ? 'Needs Clarification'
          : 'Ready for Analysis',
    };

    res.json(result);
  } catch (err) {
    console.error('Error in /api/ai/clarify:', err);
    const parsed = parseUpstreamGeminiError(err);
    res.status(parsed.httpStatus).json({
      error: parsed.userMessage,
      code: parsed.code,
      retryable: parsed.retryable,
      status: parsed.httpStatus,
    });
  }
});

// POST /api/simulate/analyze — Full 5-Layer AI Intelligence Engine & Simulation Lab
app.post('/api/simulate/analyze', async (req: Request, res: Response) => {
  try {
    const body = req.body as Partial<ScenarioInput> & { modelPreference?: ModelPreference };
    const emergencyType = (body.emergencyType ?? '').trim().slice(0, 100);
    const location = (body.location ?? '').trim().slice(0, 200);
    const description = (body.description ?? '').trim().slice(0, 2500);
    const additionalInfo = (body.additionalInfo ?? '').trim().slice(0, 1500);
    const modelPreference: ModelPreference =
      body.modelPreference === 'fast' ||
      body.modelPreference === 'standard' ||
      body.modelPreference === 'deep' ||
      body.modelPreference === 'auto'
        ? body.modelPreference
        : 'auto';

    const parameters: SimulationParameters = {
      severityAssumption: body.parameters?.severityAssumption ?? 'Conservative / Unknown',
      populationDensity: body.parameters?.populationDensity ?? 'Urban Dense',
      timeOfDay: body.parameters?.timeOfDay ?? 'Daytime',
      infrastructureResilience: body.parameters?.infrastructureResilience ?? 'Standard',
    };

    if (!emergencyType || !location || !description) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        retryable: false,
        error: 'Please provide Emergency Type, Location, and Situation Description before running analysis.',
      });
      return;
    }

    const cacheKey = JSON.stringify({
      emergencyType: emergencyType.toLowerCase(),
      location: location.toLowerCase(),
      description: description.toLowerCase(),
      additionalInfo: additionalInfo.toLowerCase(),
      modelPreference,
      parameters,
    });

    const cached = getCached(simulationCache, cacheKey);
    if (cached) {
      res.json({ ...cached, cached: true });
      return;
    }

    const ai = getAiClient();
    const routing = resolveModelRouting(modelPreference, 'complex');
    const coords = await geocodeLocation(location);
    const nearbyPromise = fetchRealNearbyFacilities(coords.lat, coords.lng, emergencyType);

    const systemInstruction = `You are THINKLAB X (powered by SITUATION AI), an advanced 5-layer scientific emergency intelligence and decision-support system.

CRITICAL OPERATING & SAFETY RULES:
1. HYPOTHETICAL SIMULATION: Always treat this scenario as a hypothetical simulation. Never present simulated outcomes as real-world live alerts.
2. EPISTEMIC HONESTY (MANDATORY):
   - NEVER invent earthquake magnitudes, casualty figures, fatalities, wind speeds, rainfall totals, or fake statistics/citations.
   - If key severity metrics are NOT stated in the input, explicitly mark them as "Unknown (not specified in scenario)" and set known=false in dangerAssessment.factors.
   - Distinguish strictly between Stated Facts, Assumptions, and Unsupported Claims.
   - For Risk Likelihood: only provide a qualitative estimate if scenario parameters/facts justify it; otherwise explicitly state "Insufficient evidence to estimate likelihood."
3. FIVE-LAYER INTELLIGENCE ARCHITECTURE:
   - Layer 1 (Input Intelligence): Identify important facts, assumptions detected, missing information, and 2-3 useful clarification prompts.
   - Layer 2 (Situation Analysis): Summarize scenario, explain reasoning behind conclusions, list potential hazards, impacts, and cascading consequences tailored specifically to ${emergencyType} and ${coords.displayName}.
   - Layer 3 (Safety Intelligence):
     * For Earthquakes: include action groups "IF YOU ARE INDOORS" (Drop, Cover and Hold On; protect head and neck; stay away from windows/heavy objects; do not run outside while shaking; do not use elevators), "IF YOU ARE OUTDOORS" (move away from buildings, walls, trees, power lines; open area; official instructions), and "AFTER THE SHAKING STOPS" (check injuries, evacuate damaged structures carefully, expect aftershocks, avoid damaged structures, follow official instructions).
     * For other hazards (Flood, Cyclone, Fire, Infrastructure Failure, Environmental Emergency, Technology Disruption): create 3 hazard-specific action groups.
     * Include safetyVerification prioritizing official guidance, flagging potentially unsafe assumptions/suggestions, and communicating uncertainty clearly.
   - Layer 4 (Decision Intelligence):
     * Provide 3 concrete strategic decision options users/responders can compare, with advantages, disadvantages, possible consequences, safety considerations, supporting evidence, and remaining uncertainties. Emphasize informed human judgment rather than guaranteeing outcomes.
   - Layer 5 (Report & Evidence Intelligence):
     * Provide 4-5 riskDimensions across Life Safety, Infrastructure & Utilities, Evacuation & Access, Secondary Hazards, and Information Reliability (severityLevelNumeric 1..4 for qualitative visualization only).
     * Provide trustedSources naming relevant real government/scientific agencies (e.g., NDMA, IMD, USGS, WHO, FEMA, local municipal disaster management) WITHOUT fabricating fake URLs or fake publication dates—if live publication dates aren't queried in simulation mode, write "Standing official preparedness guidance (live bulletin not queried in simulation mode)".
     * Provide a 3-phase scenarioProgression timeline (Immediate Onset, Short-Term Escalation/Stabilization, Recovery & Official Coordination) reflecting the simulation parameters.
     * Provide 6 sequential rescueActionPlan steps and a concise executiveReport (title, executiveSummary, limitations, conclusion).`;

    const prompt = `Execute a full 5-Layer Intelligence Analysis for this hypothetical scenario:
- Emergency Type: ${emergencyType}
- Location: ${location} (Resolved Coordinates: ${coords.displayName}, Lat ${coords.lat.toFixed(4)}, Lng ${coords.lng.toFixed(4)})
- Situation Description: ${description}
- Additional Information: ${additionalInfo || 'None provided by user.'}
- Simulation Parameters:
  * Severity Assumption: ${parameters.severityAssumption}
  * Population Density: ${parameters.populationDensity}
  * Time of Day: ${parameters.timeOfDay}
  * Infrastructure Resilience: ${parameters.infrastructureResilience}`;

    const runAnalysisWithModel = (targetModel: string, targetThinking: ThinkingLevel) =>
      withTimeout(
        ai.models.generateContent({
          model: targetModel,
          contents: prompt,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: targetThinking },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                sixQuestions: {
                  type: Type.OBJECT,
                  properties: {
                    whatIsHappening: { type: Type.STRING },
                    howSeriousCouldItBe: { type: Type.STRING },
                    whatShouldPeopleDo: { type: Type.STRING },
                    whatShouldPeopleNotDo: { type: Type.STRING },
                    whereCanPeopleFindSaferLocation: { type: Type.STRING },
                    whatShouldHappenNext: { type: Type.STRING },
                  },
                  required: [
                    'whatIsHappening',
                    'howSeriousCouldItBe',
                    'whatShouldPeopleDo',
                    'whatShouldPeopleNotDo',
                    'whereCanPeopleFindSaferLocation',
                    'whatShouldHappenNext',
                  ],
                },
                layer1InputIntelligence: {
                  type: Type.OBJECT,
                  properties: {
                    importantFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
                    assumptionsDetected: { type: Type.ARRAY, items: { type: Type.STRING } },
                    missingInformation: { type: Type.ARRAY, items: { type: Type.STRING } },
                    clarificationPrompts: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: [
                    'importantFacts',
                    'assumptionsDetected',
                    'missingInformation',
                    'clarificationPrompts',
                  ],
                },
                situationOverview: { type: Type.STRING },
                reasoningBehindConclusions: { type: Type.STRING },
                potentialHazards: { type: Type.ARRAY, items: { type: Type.STRING } },
                possibleImpact: { type: Type.ARRAY, items: { type: Type.STRING } },
                possibleConsequences: { type: Type.ARRAY, items: { type: Type.STRING } },
                immediateActionGroups: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      contextTitle: { type: Type.STRING },
                      instructions: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                    required: ['contextTitle', 'instructions'],
                  },
                },
                whatNotToDo: { type: Type.ARRAY, items: { type: Type.STRING } },
                safetyVerification: {
                  type: Type.OBJECT,
                  properties: {
                    officialGuidancePriority: { type: Type.STRING },
                    unsafeSuggestionsFlagged: { type: Type.ARRAY, items: { type: Type.STRING } },
                    uncertaintyCommunication: { type: Type.STRING },
                  },
                  required: [
                    'officialGuidancePriority',
                    'unsafeSuggestionsFlagged',
                    'uncertaintyCommunication',
                  ],
                },
                saferLocationGuidance: {
                  type: Type.OBJECT,
                  properties: {
                    summary: { type: Type.STRING },
                    criteria: { type: Type.ARRAY, items: { type: Type.STRING } },
                    avoidZones: { type: Type.ARRAY, items: { type: Type.STRING } },
                    disclaimer: { type: Type.STRING },
                  },
                  required: ['summary', 'criteria', 'avoidZones', 'disclaimer'],
                },
                decisionIntelligence: {
                  type: Type.OBJECT,
                  properties: {
                    humanDecisionReminder: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          id: { type: Type.STRING },
                          title: { type: Type.STRING },
                          recommendedFor: { type: Type.STRING },
                          riskProfile: {
                            type: Type.STRING,
                            description: 'One of: Lower Risk, Moderate Tradeoff, Higher Risk',
                          },
                          advantages: { type: Type.ARRAY, items: { type: Type.STRING } },
                          disadvantages: { type: Type.ARRAY, items: { type: Type.STRING } },
                          possibleConsequences: { type: Type.ARRAY, items: { type: Type.STRING } },
                          safetyConsiderations: { type: Type.ARRAY, items: { type: Type.STRING } },
                          supportingEvidence: { type: Type.ARRAY, items: { type: Type.STRING } },
                          remainingUncertainties: { type: Type.ARRAY, items: { type: Type.STRING } },
                        },
                        required: [
                          'id',
                          'title',
                          'recommendedFor',
                          'riskProfile',
                          'advantages',
                          'disadvantages',
                          'possibleConsequences',
                          'safetyConsiderations',
                          'supportingEvidence',
                          'remainingUncertainties',
                        ],
                      },
                    },
                  },
                  required: ['humanDecisionReminder', 'options'],
                },
                dangerAssessment: {
                  type: Type.OBJECT,
                  properties: {
                    riskLevel: {
                      type: Type.STRING,
                      description: 'Must be exactly one of: LOW RISK, MEDIUM RISK, HIGH RISK, CRITICAL',
                    },
                    reasoning: { type: Type.STRING },
                    factors: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          factor: { type: Type.STRING },
                          status: { type: Type.STRING },
                          known: { type: Type.BOOLEAN },
                          assessment: { type: Type.STRING },
                        },
                        required: ['factor', 'status', 'known', 'assessment'],
                      },
                    },
                    unknownDetails: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['riskLevel', 'reasoning', 'factors', 'unknownDetails'],
                },
                riskDimensions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      category: { type: Type.STRING },
                      severity: {
                        type: Type.STRING,
                        description: 'One of: LOW, MEDIUM, HIGH, CRITICAL',
                      },
                      severityLevelNumeric: {
                        type: Type.INTEGER,
                        description: '1 for LOW, 2 for MEDIUM, 3 for HIGH, 4 for CRITICAL',
                      },
                      likelihood: { type: Type.STRING },
                      potentialConsequences: { type: Type.STRING },
                      recommendedPrecautions: { type: Type.STRING },
                      informationReliability: {
                        type: Type.STRING,
                        description: 'One of: Verified, Partial, Unverified / Hypothetical',
                      },
                    },
                    required: [
                      'category',
                      'severity',
                      'severityLevelNumeric',
                      'likelihood',
                      'potentialConsequences',
                      'recommendedPrecautions',
                      'informationReliability',
                    ],
                  },
                },
                evidenceEngine: {
                  type: Type.OBJECT,
                  properties: {
                    confidenceLevel: {
                      type: Type.STRING,
                      description: 'One of: Low, Moderate, High',
                    },
                    confidenceExplanation: { type: Type.STRING },
                    claimsAudit: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          statement: { type: Type.STRING },
                          classification: {
                            type: Type.STRING,
                            description:
                              'One of: Stated Fact, Assumption, Unsupported Claim, Missing Evidence',
                          },
                          explanation: { type: Type.STRING },
                        },
                        required: ['statement', 'classification', 'explanation'],
                      },
                    },
                    trustedSources: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          organization: { type: Type.STRING },
                          publicationOrGuidance: { type: Type.STRING },
                          publicationDateOrStatus: { type: Type.STRING },
                          relevance: { type: Type.STRING },
                        },
                        required: [
                          'organization',
                          'publicationOrGuidance',
                          'publicationDateOrStatus',
                          'relevance',
                        ],
                      },
                    },
                    unavailableEvidenceNote: { type: Type.STRING },
                  },
                  required: [
                    'confidenceLevel',
                    'confidenceExplanation',
                    'claimsAudit',
                    'trustedSources',
                    'unavailableEvidenceNote',
                  ],
                },
                scenarioProgression: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      phaseNumber: { type: Type.INTEGER },
                      timeframe: { type: Type.STRING },
                      title: { type: Type.STRING },
                      projectedConditions: { type: Type.STRING },
                      criticalTrigger: { type: Type.STRING },
                      priorityFocus: { type: Type.STRING },
                      relativeImpactIndex: { type: Type.INTEGER },
                    },
                    required: [
                      'phaseNumber',
                      'timeframe',
                      'title',
                      'projectedConditions',
                      'criticalTrigger',
                      'priorityFocus',
                      'relativeImpactIndex',
                    ],
                  },
                },
                rescueActionPlan: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      stepNumber: { type: Type.INTEGER },
                      title: { type: Type.STRING },
                      action: { type: Type.STRING },
                      priority: {
                        type: Type.STRING,
                        description: 'One of: Immediate, Short-Term, Ongoing',
                      },
                    },
                    required: ['stepNumber', 'title', 'action', 'priority'],
                  },
                },
                executiveReport: {
                  type: Type.OBJECT,
                  properties: {
                    scenarioTitle: { type: Type.STRING },
                    executiveSummary: { type: Type.STRING },
                    limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
                    conclusion: { type: Type.STRING },
                  },
                  required: ['scenarioTitle', 'executiveSummary', 'limitations', 'conclusion'],
                },
              },
              required: [
                'sixQuestions',
                'layer1InputIntelligence',
                'situationOverview',
                'reasoningBehindConclusions',
                'potentialHazards',
                'possibleImpact',
                'possibleConsequences',
                'immediateActionGroups',
                'whatNotToDo',
                'safetyVerification',
                'saferLocationGuidance',
                'decisionIntelligence',
                'dangerAssessment',
                'riskDimensions',
                'evidenceEngine',
                'scenarioProgression',
                'rescueActionPlan',
                'executiveReport',
              ],
            },
          },
        }),
        45_000,
        '5-Layer AI Scenario Analysis'
      );

    let activeModel = routing.model;
    let activeRoutingReason = routing.routingReason;
    let response;
    try {
      response = await runAnalysisWithModel(routing.model, routing.thinkingLevel);
    } catch (primaryErr) {
      if (routing.model !== FAST_AI_MODEL && isQuotaOrOverloadError(primaryErr)) {
        if (isDailyQuotaError(primaryErr)) {
          primaryQuotaCooldownUntil = Date.now() + 15 * 60_000;
        }
        console.warn(
          `Primary model ${routing.model} hit quota/capacity limit; automatically falling back to ${FAST_AI_MODEL}.`
        );
        activeModel = FAST_AI_MODEL;
        activeRoutingReason =
          'Automatically switched to Gemini 3.1 Flash Lite because Gemini 4 Hydrogen reached its temporary capacity or daily free-tier quota.';
        response = await runAnalysisWithModel(FAST_AI_MODEL, ThinkingLevel.MINIMAL);
      } else {
        throw primaryErr;
      }
    }

    const rawText = stripJsonFences(response.text ?? '');
    if (!rawText) {
      throw new Error('AI returned an empty response while analysing the scenario.');
    }

    const parsed = JSON.parse(rawText) as Partial<SimulationAnalysis>;

    if (!parsed || typeof parsed !== 'object' || !parsed.dangerAssessment || !parsed.sixQuestions) {
      throw new Error('AI response structure was incomplete. Please retry the analysis.');
    }

    const allowedRisks: RiskLevel[] = ['LOW RISK', 'MEDIUM RISK', 'HIGH RISK', 'CRITICAL'];
    const rawRisk = parsed.dangerAssessment.riskLevel;
    const normalizedRisk: RiskLevel =
      rawRisk && allowedRisks.includes(rawRisk) ? rawRisk : 'MEDIUM RISK';

    const nearbyCandidates = await nearbyPromise;

    const payload: SimulationAnalysis = {
      isSimulation: true,
      bannerLabel: 'SIMULATION – THIS IS A HYPOTHETICAL EMERGENCY SCENARIO.',
      generatedAt: new Date().toISOString(),
      modelUsed: activeModel,
      modelRoutingReason: activeRoutingReason,
      cached: false,
      scenarioInput: { emergencyType, location, description, additionalInfo, parameters },
      emergencyType,
      resolvedLocation: coords,
      sixQuestions: {
        whatIsHappening: parsed.sixQuestions.whatIsHappening ?? '',
        howSeriousCouldItBe: parsed.sixQuestions.howSeriousCouldItBe ?? '',
        whatShouldPeopleDo: parsed.sixQuestions.whatShouldPeopleDo ?? '',
        whatShouldPeopleNotDo: parsed.sixQuestions.whatShouldPeopleNotDo ?? '',
        whereCanPeopleFindSaferLocation: parsed.sixQuestions.whereCanPeopleFindSaferLocation ?? '',
        whatShouldHappenNext: parsed.sixQuestions.whatShouldHappenNext ?? '',
      },
      layer1InputIntelligence: parsed.layer1InputIntelligence ?? {
        importantFacts: [],
        assumptionsDetected: [],
        missingInformation: [],
        clarificationPrompts: [],
      },
      situationOverview: parsed.situationOverview ?? '',
      reasoningBehindConclusions: parsed.reasoningBehindConclusions ?? '',
      potentialHazards: Array.isArray(parsed.potentialHazards) ? parsed.potentialHazards : [],
      possibleImpact: Array.isArray(parsed.possibleImpact) ? parsed.possibleImpact : [],
      possibleConsequences: Array.isArray(parsed.possibleConsequences) ? parsed.possibleConsequences : [],
      immediateActionGroups: Array.isArray(parsed.immediateActionGroups)
        ? parsed.immediateActionGroups
        : [],
      whatNotToDo: Array.isArray(parsed.whatNotToDo) ? parsed.whatNotToDo : [],
      safetyVerification: parsed.safetyVerification ?? {
        officialGuidancePriority: 'Follow verified national and local emergency management directives.',
        unsafeSuggestionsFlagged: [],
        uncertaintyCommunication: 'Simulated outputs represent educational estimates, not live sensor readings.',
      },
      saferLocationGuidance: parsed.saferLocationGuidance ?? {
        summary: '',
        criteria: [],
        avoidZones: [],
        disclaimer:
          'Do not assume nearby parks, buildings, or hospitals are verified safe shelters without local authority confirmation.',
      },
      nearbyCandidates,
      decisionIntelligence: parsed.decisionIntelligence ?? {
        humanDecisionReminder:
          'AI decision analysis supports informed human judgment and cannot guarantee outcomes under rapidly changing field conditions.',
        options: [],
      },
      dangerAssessment: {
        riskLevel: normalizedRisk,
        reasoning: parsed.dangerAssessment.reasoning ?? '',
        factors: Array.isArray(parsed.dangerAssessment.factors)
          ? parsed.dangerAssessment.factors
          : [],
        unknownDetails: Array.isArray(parsed.dangerAssessment.unknownDetails)
          ? parsed.dangerAssessment.unknownDetails
          : [],
      },
      riskDimensions: Array.isArray(parsed.riskDimensions) ? parsed.riskDimensions : [],
      evidenceEngine: parsed.evidenceEngine ?? {
        confidenceLevel: 'Low',
        confidenceExplanation: 'Confidence depends on missing scenario measurements.',
        claimsAudit: [],
        trustedSources: [],
        unavailableEvidenceNote: 'Live real-world telemetry is only queried in Real-World Mode.',
      },
      scenarioProgression: Array.isArray(parsed.scenarioProgression) ? parsed.scenarioProgression : [],
      rescueActionPlan: Array.isArray(parsed.rescueActionPlan) ? parsed.rescueActionPlan : [],
      executiveReport: parsed.executiveReport ?? {
        scenarioTitle: `${emergencyType} in ${location}`,
        executiveSummary: parsed.situationOverview ?? '',
        limitations: ['Hypothetical simulation with incomplete physical measurements.'],
        conclusion: 'Follow official local emergency directives and verify conditions on the ground.',
      },
    };

    setCached(simulationCache, cacheKey, payload, 5 * 60_000);
    res.json(payload);
  } catch (err) {
    console.error('Error in /api/simulate/analyze:', err);
    const parsed = parseUpstreamGeminiError(err);
    res.status(parsed.httpStatus).json({
      error: parsed.userMessage,
      code: parsed.code,
      retryable: parsed.retryable,
      status: parsed.httpStatus,
    });
  }
});

// GET /api/realworld/status — Live Verified Real-World Conditions & Official Alerts
app.get('/api/realworld/status', async (req: Request, res: Response) => {
  try {
    const locationQuery = typeof req.query.location === 'string' ? req.query.location.trim().slice(0, 200) : '';
    const latParam = typeof req.query.lat === 'string' ? Number(req.query.lat) : NaN;
    const lngParam = typeof req.query.lng === 'string' ? Number(req.query.lng) : NaN;

    const rwCacheKey =
      !Number.isNaN(latParam) && !Number.isNaN(lngParam)
        ? `coords:${latParam.toFixed(2)},${lngParam.toFixed(2)}`
        : `loc:${locationQuery.toLowerCase()}`;

    const cachedRw = rwCacheKey ? getCached(realWorldCache, rwCacheKey) : null;
    if (cachedRw) {
      res.json(cachedRw);
      return;
    }

    let coords: GeoCoords;
    if (!Number.isNaN(latParam) && !Number.isNaN(lngParam) && Math.abs(latParam) <= 90 && Math.abs(lngParam) <= 180) {
      coords = await reverseGeocode(latParam, lngParam);
    } else if (locationQuery) {
      coords = await geocodeLocation(locationQuery);
    } else {
      res.status(400).json({ error: 'Provide either a location name or GPS coordinates.' });
      return;
    }

    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const weatherPromise = fetchWithTimeout(
      `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lng}&current=temperature_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m&timezone=auto`,
      {},
      6000
    )
      .then(async (r) => (r.ok ? r.json() : null))
      .catch(() => null);

    const usgsPromise = fetchWithTimeout(
      `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${sevenDaysAgo}&latitude=${coords.lat}&longitude=${coords.lng}&maxradiuskm=500&minmagnitude=2.5&limit=8`,
      {},
      6500
    )
      .then(async (r) => (r.ok ? r.json() : null))
      .catch(() => null);

    const facilitiesPromise = fetchRealNearbyFacilities(coords.lat, coords.lng, 'General Preparedness');

    const ai = getAiClient();
    const advisoryModel = Date.now() < primaryQuotaCooldownUntil ? FAST_AI_MODEL : PRIMARY_AI_MODEL;
    const advisoriesPromise = withTimeout(
      ai.models.generateContent({
        model: advisoryModel,
        contents: `Check current verified official emergency, weather, flood, cyclone, or seismic alerts/warnings active right now for "${coords.displayName}" (lat ${coords.lat.toFixed(3)}, lng ${coords.lng.toFixed(3)}).
Rules:
1. Only report verified official emergency alerts or advisories from recognized meteorological or disaster authorities (e.g., IMD, NDMA, USGS, NWS, local disaster authorities).
2. If there are NO verified active emergency alerts right now, explicitly state: "No verified active emergency alerts were found in current official public feeds for this location."
3. NEVER invent or exaggerate an emergency event. Keep the response concise and factual (3-5 sentences).`,
        config: {
          tools: [{ googleSearch: {} }],
        },
      }),
      20_000,
      'Live advisory lookup'
    ).catch(async (err) => {
      if (advisoryModel !== FAST_AI_MODEL && isQuotaOrOverloadError(err)) {
        if (isDailyQuotaError(err)) {
          primaryQuotaCooldownUntil = Date.now() + 15 * 60_000;
        }
        return withTimeout(
          ai.models.generateContent({
            model: FAST_AI_MODEL,
            contents: `Check current verified official emergency, weather, flood, cyclone, or seismic alerts/warnings active right now for "${coords.displayName}" (lat ${coords.lat.toFixed(3)}, lng ${coords.lng.toFixed(3)}). If there are NO verified active emergency alerts right now, explicitly state: "No verified active emergency alerts were found in current official public feeds for this location." Keep the response concise and factual (3-5 sentences).`,
            config: {
              tools: [{ googleSearch: {} }],
            },
          }),
          20_000,
          'Live advisory fallback lookup'
        ).catch(() => null);
      }
      console.error('Search grounding error:', err);
      return null;
    });

    const [weatherJson, usgsJson, nearbyCandidates, advisoryResponse] = await Promise.all([
      weatherPromise,
      usgsPromise,
      facilitiesPromise,
      advisoriesPromise,
    ]);

    const currentWeather = (weatherJson as {
      current?: {
        time?: string;
        temperature_2m?: number;
        precipitation?: number;
        weather_code?: number;
        wind_speed_10m?: number;
        wind_gusts_10m?: number;
      };
    } | null)?.current;

    const weatherData = {
      summary: wmoWeatherDescription(currentWeather?.weather_code ?? null),
      temperatureC: typeof currentWeather?.temperature_2m === 'number' ? currentWeather.temperature_2m : null,
      windSpeedKmh: typeof currentWeather?.wind_speed_10m === 'number' ? currentWeather.wind_speed_10m : null,
      windGustsKmh: typeof currentWeather?.wind_gusts_10m === 'number' ? currentWeather.wind_gusts_10m : null,
      precipitationMm: typeof currentWeather?.precipitation === 'number' ? currentWeather.precipitation : null,
      observedAt: currentWeather?.time ?? null,
      source: 'Open-Meteo Live Meteorological Feed',
    };

    const usgsFeatures =
      (usgsJson as {
        features?: Array<{
          id: string;
          properties: { mag: number | null; place: string; time: number; title: string; url: string };
          geometry: { coordinates: [number, number, number] };
        }>;
      } | null)?.features ?? [];

    const earthquakes: RealWorldEarthquake[] = usgsFeatures.map((f) => {
      const [eqLng, eqLat, depth] = f.geometry.coordinates;
      return {
        id: f.id,
        title: f.properties.title,
        magnitude: f.properties.mag,
        place: f.properties.place,
        timeUtc: new Date(f.properties.time).toISOString(),
        distanceKm: haversineKm(coords.lat, coords.lng, eqLat, eqLng),
        depthKm: typeof depth === 'number' ? Math.round(depth * 10) / 10 : null,
        url: f.properties.url,
      };
    });

    const groundingChunks = advisoryResponse?.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const sources: Array<{ title: string; url: string }> = [];
    const seenUrls = new Set<string>();
    for (const chunk of groundingChunks) {
      const web = (chunk as { web?: { uri?: string; title?: string } }).web;
      if (web?.uri && !seenUrls.has(web.uri)) {
        seenUrls.add(web.uri);
        sources.push({
          title: web.title || web.uri,
          url: web.uri,
        });
      }
    }

    const advisoryText =
      advisoryResponse?.text?.trim() ||
      'Live web advisory lookup was temporarily unavailable. Consult your local disaster management authority or national meteorological agency directly.';

    const lowerAdvisory = advisoryText.toLowerCase();
    const activeAlertDetected =
      !lowerAdvisory.includes('no verified active emergency alerts') &&
      !lowerAdvisory.includes('no active emergency alerts') &&
      !lowerAdvisory.includes('no active warnings') &&
      (lowerAdvisory.includes('red alert') ||
        lowerAdvisory.includes('orange alert') ||
        lowerAdvisory.includes('cyclone warning') ||
        lowerAdvisory.includes('flood warning') ||
        lowerAdvisory.includes('evacuation order') ||
        lowerAdvisory.includes('severe weather warning'));

    const payload: RealWorldData = {
      isSimulation: false,
      bannerLabel: 'REAL-WORLD MODE – LIVE VERIFIED PUBLIC FEEDS ONLY (NO SIMULATED ALERTS).',
      retrievedAt: now.toISOString(),
      resolvedLocation: coords,
      weather: weatherData,
      earthquakes: {
        radiusKm: 500,
        windowDays: 7,
        source: 'USGS Earthquake Hazards Program (Live GeoJSON Feed)',
        retrievedAt: now.toISOString(),
        events: earthquakes,
      },
      officialAdvisories: {
        summary: advisoryText,
        activeAlertDetected,
        sources: sources.slice(0, 6),
        retrievedAt: now.toISOString(),
      },
      safetyGuidance: {
        immediateGuidance: [
          'Verify local advisories directly through official municipal, state disaster management (SDMA/NDMA), and meteorological channels.',
          'Keep emergency contacts, portable power banks, drinking water, and essential medications prepared in case conditions change.',
          'Use the interactive map below to inspect nearby public infrastructure while noting suitability limits.',
        ],
        doNotDo: [
          'Do not rely on unverified social media rumors as official evacuation orders.',
          'Do not treat uninspected parks or private buildings as official emergency shelters.',
          'Do not enter flooded roadways or downed-power-line areas if severe weather develops.',
        ],
        saferLocationCriteria: [
          'Prioritise officially designated relief centers announced by local civil authorities.',
          'For medical emergencies, verify road passability to the nearest hospital before traveling.',
          'For seismic events, identify open ground away from multi-storey facades and overhead electrical lines.',
        ],
      },
      nearbyCandidates,
    };

    if (rwCacheKey) {
      setCached(realWorldCache, rwCacheKey, payload, 2 * 60_000);
    }
    res.json(payload);
  } catch (err) {
    console.error('Error in /api/realworld/status:', err);
    const parsed = parseUpstreamGeminiError(err);
    res.status(parsed.httpStatus).json({
      error: parsed.userMessage,
      code: parsed.code,
      retryable: parsed.retryable,
      status: parsed.httpStatus,
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`THINKLAB X / SITUATION AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
