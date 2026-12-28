import { signal } from "@preact/signals";

export type FaviconTab = "appearance" | "manifest";
export type CornerRadiusShape = "none" | "squircle" | "rounded" | "circle";
export type DisplayMode = "standalone" | "fullscreen" | "minimal-ui" | "browser";
export type SimulatorTab = "browser" | "mobile" | "serp";
export type BrowserTheme = "dark" | "light";
export type MobilePlatform = "ios" | "android";
export type CodeSnippetFramework = "html" | "astro" | "next" | "vite";

export interface FaviconAppearanceConfig {
  hasBackground: boolean;
  backgroundColor: string;
  padding: number; // 0 to 40 (%)
  cornerRadius: number; // 0 to 50 (%)
}

export interface PwaManifestConfig {
  name: string;
  shortName: string;
  themeColor: string;
  backgroundColor: string;
  display: DisplayMode;
  startUrl: string;
}

export interface FaviconPackageOptions {
  includeIco: boolean;
  includePng16: boolean;
  includePng32: boolean;
  includePng48: boolean;
  includeAppleTouch: boolean;
  includePwa192: boolean;
  includePwa512: boolean;
  includeCustomSize: boolean;
  customSize: number; // px, e.g. 256
  includeManifest: boolean;
  includeReadme: boolean;
}

export interface FaviconSimulatorsConfig {
  activeTab: SimulatorTab;
  browserTheme: BrowserTheme;
  mobilePlatform: MobilePlatform;
  serpDevice: "mobile" | "desktop";
  pageTitle: string;
  siteUrl: string;
}

// ── Default Values ────────────────────────────────────────────────

export const DEFAULT_APPEARANCE_CONFIG: FaviconAppearanceConfig = {
  hasBackground: false,
  backgroundColor: "#0f172a",
  padding: 0,
  cornerRadius: 0,
};

export const DEFAULT_MANIFEST_CONFIG: PwaManifestConfig = {
  name: "Mi Proyecto Web",
  shortName: "Proyecto",
  themeColor: "#3dbb9a",
  backgroundColor: "#0d1117",
  display: "standalone",
  startUrl: "/",
};

export const DEFAULT_PACKAGE_OPTIONS: FaviconPackageOptions = {
  includeIco: true,
  includePng16: true,
  includePng32: true,
  includePng48: true,
  includeAppleTouch: true,
  includePwa192: true,
  includePwa512: true,
  includeCustomSize: false,
  customSize: 256,
  includeManifest: true,
  includeReadme: false,
};

export const DEFAULT_SIMULATORS_CONFIG: FaviconSimulatorsConfig = {
  activeTab: "browser",
  browserTheme: "dark",
  mobilePlatform: "android",
  serpDevice: "mobile",
  pageTitle: "Mi Sitio Web — Rápido y Moderno",
  siteUrl: "https://miproyecto.com",
};

// ── Signals ───────────────────────────────────────────────────────

export const activeFaviconTab = signal<FaviconTab>("appearance");
export const faviconAppearance = signal<FaviconAppearanceConfig>({ ...DEFAULT_APPEARANCE_CONFIG });
export const faviconManifest = signal<PwaManifestConfig>({ ...DEFAULT_MANIFEST_CONFIG });
export const faviconPackageOptions = signal<FaviconPackageOptions>({ ...DEFAULT_PACKAGE_OPTIONS });
export const faviconSimulators = signal<FaviconSimulatorsConfig>({ ...DEFAULT_SIMULATORS_CONFIG });
export const activeCodeFramework = signal<CodeSnippetFramework>("html");

// Processing & Cache
export const isGeneratingFavicons = signal<boolean>(false);
export const generatedPreviews = signal<Record<string, string>>({}); // size/id -> dataUrl

// ── Store Actions ─────────────────────────────────────────────────

export function setActiveFaviconTab(tab: FaviconTab) {
  activeFaviconTab.value = tab;
}

export function updateFaviconAppearance(partial: Partial<FaviconAppearanceConfig>) {
  faviconAppearance.value = {
    ...faviconAppearance.value,
    ...partial,
  };
}

export function updateFaviconManifest(partial: Partial<PwaManifestConfig>) {
  faviconManifest.value = {
    ...faviconManifest.value,
    ...partial,
  };
}

export function updateFaviconPackageOptions(partial: Partial<FaviconPackageOptions>) {
  faviconPackageOptions.value = {
    ...faviconPackageOptions.value,
    ...partial,
  };
}

export function updateFaviconSimulators(partial: Partial<FaviconSimulatorsConfig>) {
  faviconSimulators.value = {
    ...faviconSimulators.value,
    ...partial,
  };
}

export function setActiveCodeFramework(framework: CodeSnippetFramework) {
  activeCodeFramework.value = framework;
}

export function resetFaviconSettings() {
  faviconAppearance.value = { ...DEFAULT_APPEARANCE_CONFIG };
  faviconManifest.value = { ...DEFAULT_MANIFEST_CONFIG };
  faviconPackageOptions.value = { ...DEFAULT_PACKAGE_OPTIONS };
  faviconSimulators.value = { ...DEFAULT_SIMULATORS_CONFIG };
}
