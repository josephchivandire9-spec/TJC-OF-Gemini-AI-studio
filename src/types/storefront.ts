import { DEFAULT_PRICING_CONFIG, type PricingConfig } from "@/config/currency";
import { externalMediaProvider, isDirectMediaUrl, resolveMedia } from "@/lib/media";
import type { ContentRecord } from "@/types";

export const STOREFRONT_PRICING_SLUG = "storefront-pricing";
export const MEMBERSHIP_TIERS_SLUG = "membership-tiers";

export type LicenseTierId = "basic" | "premium" | "exclusive";

export interface BeatLicenseTier {
  id: LicenseTierId;
  name: string;
  priceUsd: number;
  formats: string;
  distributionLimit: string;
  rights: string[];
  includesLyrics: boolean;
  includesStems: boolean;
  recommended?: boolean;
}

export interface BeatPreviewSegment {
  label: string;
  startSec: number;
  endSec: number;
  /** Optional custom uploaded clip URL overriding the time window on the main audio file. */
  clipUrl: string | null;
}

export interface StorefrontBeat {
  id: string;
  title: string;
  producer: string;
  genre: string;
  mood: string;
  bpm: number;
  musicalKey: string;
  tags: string[];
  durationSec: number;
  cover: string | null;
  audioUrl: string | null;
  description: string;
  lyricsSheet: string;
  previews: [BeatPreviewSegment, BeatPreviewSegment];
  licenses: BeatLicenseTier[];
  publishedAt: string | null;
  featured: boolean;
}

export interface StorefrontSong {
  id: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  bpm: number | null;
  musicalKey: string | null;
  durationSec: number | null;
  cover: string | null;
  audioUrl: string | null;
  description: string;
  downloadPriceUsd: number | null;
  featured: boolean;
  isHot: boolean;
  publishedAt: string | null;
}

export interface MembershipTier {
  id: string;
  name: string;
  tagline: string;
  monthlyUsd: number;
  annualUsd: number;
  perks: string[];
  highlighted: boolean;
  enabled: boolean;
  position: number;
}

export interface ActivityFeedItem {
  id: string;
  kind: "song" | "beat" | "video" | "post";
  label: string;
  title: string;
  timestamp: string;
  dateValue: number;
  cover: string | null;
  to: "/music" | "/beats" | "/videos" | "/blog";
}

export const BEAT_GENRES = [
  "All",
  "Afrobeats",
  "Amapiano",
  "Hip-Hop",
  "Trap",
  "R&B / Soul",
  "Gospel / Inspo",
  "Drill",
  "Pop",
] as const;

export const BEAT_MOODS = [
  "All",
  "Energetic",
  "Dark",
  "Chill",
  "Soulful",
  "Uplifting",
  "Emotional",
  "Confident",
] as const;

export const BPM_RANGES = [
  { id: "all", label: "Any BPM", min: 0, max: 300 },
  { id: "slow", label: "70–95", min: 70, max: 95 },
  { id: "mid", label: "96–118", min: 96, max: 118 },
  { id: "fast", label: "119–145", min: 119, max: 145 },
  { id: "high", label: "146+", min: 146, max: 300 },
] as const;

export const DEFAULT_LICENSE_TIERS: BeatLicenseTier[] = [
  {
    id: "basic",
    name: "Basic",
    priceUsd: 29,
    formats: "Untagged MP3 (320kbps)",
    distributionLimit: "Up to 5,000 streams · Non-profit / demo use",
    rights: [
      "1 music release",
      "Up to 5,000 audio streams",
      "Credit required: Prod. by TJC",
    ],
    includesLyrics: false,
    includesStems: false,
  },
  {
    id: "premium",
    name: "Premium",
    priceUsd: 79,
    formats: "WAV + Untagged MP3",
    distributionLimit: "Up to 250,000 streams · Commercial release",
    rights: [
      "Commercial streaming & sales",
      "1 music video allowed",
      "Reference lyrics / notes included",
      "Credit required: Prod. by TJC",
    ],
    includesLyrics: true,
    includesStems: false,
    recommended: true,
  },
  {
    id: "exclusive",
    name: "Exclusive",
    priceUsd: 299,
    formats: "WAV + Trackout Stems + MP3",
    distributionLimit: "Unlimited streams & commercial rights",
    rights: [
      "Full exclusive ownership transfer",
      "Unlimited streams, radio & live shows",
      "Tracked-out stems included",
      "Reference lyrics / notes included",
      "Beat removed from public store after clearance",
    ],
    includesLyrics: true,
    includesStems: true,
  },
];

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }
  const safe = Math.floor(seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function isBeatRecord(record: Pick<ContentRecord, "metadata">): boolean {
  const meta = (record.metadata ?? {}) as Record<string, unknown>;
  return meta["item_type"] === "beat";
}

/**
 * Automatically computes two ~30-second preview segments from a track duration.
 * Preview 1: Opening window (0s → min(30, duration)).
 * Preview 2: Midpoint/drop window (starts around 45% in, capped cleanly to track end).
 */
export function computeAutoBeatPreviews(durationSec: number): {
  preview1Start: number;
  preview1End: number;
  preview2Start: number;
  preview2End: number;
} {
  const safeDur = Number.isFinite(durationSec) && durationSec > 0 ? Math.round(durationSec) : 120;
  const p1Start = 0;
  const p1End = Math.min(30, safeDur);

  if (safeDur <= 30) {
    const half = Math.max(1, Math.floor(safeDur / 2));
    return {
      preview1Start: 0,
      preview1End: safeDur,
      preview2Start: Math.min(half, safeDur - 1),
      preview2End: safeDur,
    };
  }

  if (safeDur < 60) {
    const p2Start = Math.max(0, safeDur - 30);
    return {
      preview1Start: p1Start,
      preview1End: p1End,
      preview2Start: p2Start,
      preview2End: safeDur,
    };
  }

  const candidateStart = Math.round(safeDur * 0.45);
  const p2Start = Math.max(30, Math.min(safeDur - 30, candidateStart));
  const p2End = Math.min(safeDur, p2Start + 30);

  return {
    preview1Start: p1Start,
    preview1End: p1End,
    preview2Start: p2Start,
    preview2End: p2End,
  };
}

function asNumber(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function asNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function asStringArray(value: unknown, fallback: string[]): string[] {
  if (Array.isArray(value)) {
    const clean = value.map((v) => String(v).trim()).filter(Boolean);
    return clean.length > 0 ? clean : fallback;
  }
  if (typeof value === "string" && value.trim()) {
    const clean = value
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);
    return clean.length > 0 ? clean : fallback;
  }
  return fallback;
}

function resolveDirectAudioUrl(item: ContentRecord, key: string): string | null {
  const meta = (item.metadata ?? {}) as Record<string, unknown>;
  const uploaded = resolveMedia(meta, key, key === "audio" ? item.url : null);
  const external = meta[`${key}_url`];
  if (uploaded && !externalMediaProvider(uploaded)) {
    return uploaded;
  }
  if (isDirectMediaUrl(external)) {
    return external as string;
  }
  return null;
}

export function recordToSong(item: ContentRecord): StorefrontSong {
  const meta = (item.metadata ?? {}) as Record<string, unknown>;
  const artist =
    typeof meta["artist"] === "string" && meta["artist"].trim()
      ? meta["artist"].trim()
      : "Thulani Joseph";
  const album =
    typeof meta["album"] === "string" && meta["album"].trim()
      ? meta["album"].trim()
      : "Single";
  const musicalKey =
    typeof meta["musical_key"] === "string" && meta["musical_key"].trim()
      ? meta["musical_key"].trim()
      : null;

  return {
    id: item.id,
    title: item.title?.trim() || "Untitled",
    artist,
    album,
    genre: item.category?.trim() || "Original",
    bpm: asNullableNumber(meta["bpm"]),
    musicalKey,
    durationSec: asNullableNumber(meta["duration_sec"]),
    cover: resolveMedia(meta, "cover", item.thumbnail_url),
    audioUrl: resolveDirectAudioUrl(item, "audio"),
    description: item.description?.trim() ?? "",
    downloadPriceUsd: asNullableNumber(meta["download_price_usd"]),
    featured: Boolean(meta["featured"]),
    isHot: Boolean(meta["is_hot"]) || Boolean(meta["featured"]),
    publishedAt: item.published_at,
  };
}

export function recordToBeat(item: ContentRecord): StorefrontBeat {
  const meta = (item.metadata ?? {}) as Record<string, unknown>;
  const durationSec = Math.max(0, Math.round(asNumber(meta["duration_sec"], 0)));
  const auto = computeAutoBeatPreviews(durationSec > 0 ? durationSec : 120);

  const p1Start = Math.max(0, asNumber(meta["preview_1_start"], auto.preview1Start));
  const p1EndRaw = asNumber(meta["preview_1_end"], auto.preview1End);
  const p1End = p1EndRaw > p1Start ? p1EndRaw : p1Start + 30;

  const p2Start = Math.max(0, asNumber(meta["preview_2_start"], auto.preview2Start));
  const p2EndRaw = asNumber(meta["preview_2_end"], auto.preview2End);
  const p2End = p2EndRaw > p2Start ? p2EndRaw : p2Start + 30;

  const p1Clip = resolveDirectAudioUrl(item, "preview_1_clip");
  const p2Clip = resolveDirectAudioUrl(item, "preview_2_clip");

  const basicPrice = Math.max(1, asNumber(meta["basic_price_usd"], DEFAULT_LICENSE_TIERS[0]!.priceUsd));
  const premiumPrice = Math.max(1, asNumber(meta["premium_price_usd"], DEFAULT_LICENSE_TIERS[1]!.priceUsd));
  const exclusivePrice = Math.max(1, asNumber(meta["exclusive_price_usd"], DEFAULT_LICENSE_TIERS[2]!.priceUsd));

  const tags = Array.isArray(item.tags)
    ? item.tags.filter(Boolean)
    : typeof meta["tags_text"] === "string"
      ? meta["tags_text"].split(",").map((t) => t.trim()).filter(Boolean)
      : [];

  return {
    id: item.id,
    title: item.title?.trim() || "Untitled Beat",
    producer:
      typeof meta["artist"] === "string" && meta["artist"].trim()
        ? meta["artist"].trim()
        : "TJC",
    genre: item.category?.trim() || "Instrumental",
    mood: typeof meta["mood"] === "string" && meta["mood"].trim() ? meta["mood"].trim() : "Energetic",
    bpm: Math.max(40, Math.round(asNumber(meta["bpm"], 110))),
    musicalKey:
      typeof meta["musical_key"] === "string" && meta["musical_key"].trim()
        ? meta["musical_key"].trim()
        : "C minor",
    tags,
    durationSec,
    cover: resolveMedia(meta, "cover", item.thumbnail_url),
    audioUrl: resolveDirectAudioUrl(item, "audio"),
    description: item.description?.trim() ?? "",
    lyricsSheet:
      (typeof item.body === "string" && item.body.trim()) ||
      (typeof meta["lyrics_sheet"] === "string" ? meta["lyrics_sheet"].trim() : ""),
    previews: [
      {
        label: "Preview 1",
        startSec: p1Start,
        endSec: p1End,
        clipUrl: p1Clip,
      },
      {
        label: "Preview 2",
        startSec: p2Start,
        endSec: p2End,
        clipUrl: p2Clip,
      },
    ],
    licenses: [
      {
        ...DEFAULT_LICENSE_TIERS[0]!,
        priceUsd: basicPrice,
        formats:
          typeof meta["basic_formats"] === "string" && meta["basic_formats"].trim()
            ? meta["basic_formats"].trim()
            : DEFAULT_LICENSE_TIERS[0]!.formats,
        distributionLimit:
          typeof meta["basic_limit"] === "string" && meta["basic_limit"].trim()
            ? meta["basic_limit"].trim()
            : DEFAULT_LICENSE_TIERS[0]!.distributionLimit,
        rights: asStringArray(meta["basic_rights"], DEFAULT_LICENSE_TIERS[0]!.rights),
      },
      {
        ...DEFAULT_LICENSE_TIERS[1]!,
        priceUsd: premiumPrice,
        formats:
          typeof meta["premium_formats"] === "string" && meta["premium_formats"].trim()
            ? meta["premium_formats"].trim()
            : DEFAULT_LICENSE_TIERS[1]!.formats,
        distributionLimit:
          typeof meta["premium_limit"] === "string" && meta["premium_limit"].trim()
            ? meta["premium_limit"].trim()
            : DEFAULT_LICENSE_TIERS[1]!.distributionLimit,
        rights: asStringArray(meta["premium_rights"], DEFAULT_LICENSE_TIERS[1]!.rights),
      },
      {
        ...DEFAULT_LICENSE_TIERS[2]!,
        priceUsd: exclusivePrice,
        formats:
          typeof meta["exclusive_formats"] === "string" && meta["exclusive_formats"].trim()
            ? meta["exclusive_formats"].trim()
            : DEFAULT_LICENSE_TIERS[2]!.formats,
        distributionLimit:
          typeof meta["exclusive_limit"] === "string" && meta["exclusive_limit"].trim()
            ? meta["exclusive_limit"].trim()
            : DEFAULT_LICENSE_TIERS[2]!.distributionLimit,
        rights: asStringArray(meta["exclusive_rights"], DEFAULT_LICENSE_TIERS[2]!.rights),
      },
    ],
    publishedAt: item.published_at,
    featured: Boolean(meta["featured"]),
  };
}

export function readMembershipTiers(record: ContentRecord | null): MembershipTier[] {
  if (!record) return [];
  const meta = (record.metadata ?? {}) as Record<string, unknown>;
  const raw = meta["tiers"];
  if (!Array.isArray(raw)) return [];

  return raw
    .map((entry, idx): MembershipTier | null => {
      if (typeof entry !== "object" || entry === null) return null;
      const obj = entry as Record<string, unknown>;
      const id = String(obj["id"] ?? "").trim();
      const name = String(obj["name"] ?? "").trim();
      if (!id || !name) return null;
      return {
        id,
        name,
        tagline: String(obj["tagline"] ?? "").trim(),
        monthlyUsd: Math.max(0, asNumber(obj["monthlyUsd"], 0)),
        annualUsd: Math.max(0, asNumber(obj["annualUsd"], 0)),
        perks: Array.isArray(obj["perks"])
          ? obj["perks"].map((p) => String(p).trim()).filter(Boolean)
          : [],
        highlighted: Boolean(obj["highlighted"]),
        enabled: obj["enabled"] !== false,
        position: asNumber(obj["position"], idx),
      };
    })
    .filter((t): t is MembershipTier => t !== null)
    .sort((a, b) => a.position - b.position);
}

export function readStorefrontPricing(record: ContentRecord | null): PricingConfig {
  if (!record) return DEFAULT_PRICING_CONFIG;
  const meta = (record.metadata ?? {}) as Record<string, unknown>;
  const songDownloadUsdRaw = Number(meta["song_download_usd"]);
  const rawRates =
    typeof meta["rates"] === "object" && meta["rates"] !== null
      ? (meta["rates"] as Record<string, unknown>)
      : {};

  const mergedRates: Record<string, number> = { ...DEFAULT_PRICING_CONFIG.rates };
  for (const [code, val] of Object.entries(rawRates)) {
    const n = Number(val);
    if (Number.isFinite(n) && n > 0) {
      mergedRates[code] = n;
    }
  }

  return {
    songDownloadUsd:
      Number.isFinite(songDownloadUsdRaw) && songDownloadUsdRaw > 0
        ? songDownloadUsdRaw
        : DEFAULT_PRICING_CONFIG.songDownloadUsd,
    rates: mergedRates,
  };
}
