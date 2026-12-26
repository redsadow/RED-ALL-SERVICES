import React from 'react';
import {
  SlidersHorizontal,
  Palette,
  FileCheck2,
  Rocket,
  Save,
  Pencil,
  Trash2,
  Send,
  Eye,
  RotateCcw,
  CheckCircle2,
  X,
  GripVertical,
  ArrowUp,
  ArrowDown,
  ImagePlus,
  Move,
  AlignLeft,
  AlignCenter,
  AlignRight,
} from 'lucide-react';
import { HomePageConfig, HomeSectionKey, WebsiteSettings } from '../../types/portal';
import { DEFAULT_HOME_CONFIG } from '../../utils/storage';
import { reorderItems, sanitizeExternalUrl } from '../../utils/portalLogic';
import { PORTAL_HERO_IMAGE } from '../../data/constants';

interface WebsiteSettingsPanelProps {
  settings: WebsiteSettings;
  homeDraftA3: HomePageConfig | null;
  homeSubmitted: HomePageConfig | null;
  homePublished: HomePageConfig;
  onUpdateSettings: (next: WebsiteSettings) => void;
  onSaveHomeDraftA3: (cfg: HomePageConfig | null) => void;
  onSaveHomeSubmitted: (cfg: HomePageConfig | null) => void;
  onPublishHome: (cfg: HomePageConfig) => void;
  onNotify: (msg: string) => void;
}

const SECTION_LABELS: Record<HomeSectionKey, string> = {
  banner: 'Announcement & Promo Banner',
  hero: 'Hero & Website Name',
  stats: 'Quick Stats Row',
  cards: 'Service Pop Cards Grid',
  directory: 'All Services Directory',
  features: 'Features Ribbon',
};

const HERO_PRESET_CLASSES: Record<NonNullable<HomePageConfig['heroBgPreset']>, string> = {
  rose: 'from-[#fff5f5] via-[#ffeae8] to-[#fff1f2]',
  navy: 'from-[#071A3D] via-[#0B2D6E] to-[#1e3a8a]',
  emerald: 'from-[#ecfdf5] via-[#d1fae5] to-[#f0fdfa]',
  sunset: 'from-[#fff7ed] via-[#ffedd5] to-[#fef2f2]',
  midnight: 'from-[#0f172a] via-[#1e293b] to-[#312e81]',
};

const HERO_PRESET_SWATCHES: { id: NonNullable<HomePageConfig['heroBgPreset']>; label: string; bg: string; defaultTheme: 'dark' | 'light' }[] = [
  { id: 'rose', label: 'Classic Rose', bg: 'linear-gradient(135deg,#fff5f5,#ffeae8)', defaultTheme: 'dark' },
  { id: 'navy', label: 'Royal Navy', bg: 'linear-gradient(135deg,#071A3D,#1e3a8a)', defaultTheme: 'light' },
  { id: 'emerald', label: 'Emerald', bg: 'linear-gradient(135deg,#ecfdf5,#d1fae5)', defaultTheme: 'dark' },
  { id: 'sunset', label: 'Sunset Gold', bg: 'linear-gradient(135deg,#fff7ed,#ffedd5)', defaultTheme: 'dark' },
  { id: 'midnight', label: 'Midnight', bg: 'linear-gradient(135deg,#0f172a,#312e81)', defaultTheme: 'light' },
];

function readFileAsCompressedDataUrl(file: File, maxWidth = 1000, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result || ''));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function getNormalizedCfg(cfg: HomePageConfig): HomePageConfig {
  const defaultOrder = DEFAULT_HOME_CONFIG.sectionOrder!;
  const defaultCards = DEFAULT_HOME_CONFIG.cardOrder!;
  return {
    ...DEFAULT_HOME_CONFIG,
    ...cfg,
    sectionOrder: cfg.sectionOrder?.length ? cfg.sectionOrder : defaultOrder,
    cardOrder: cfg.cardOrder?.length ? cfg.cardOrder : defaultCards,
    brandTitlePosition: cfg.brandTitlePosition || { x: 0, y: 0 },
    subtitlePosition: cfg.subtitlePosition || { x: 0, y: 0 },
    showFeaturesRibbon: cfg.showFeaturesRibbon !== false,
    heroBgPreset: cfg.heroBgPreset || 'rose',
    heroTextTheme: cfg.heroTextTheme || 'dark',
    accentColor: cfg.accentColor || '#d3121d',
    pageBgColor: cfg.pageBgColor || '#f1f5f9',
    wallpaperOpacity: typeof cfg.wallpaperOpacity === 'number' ? cfg.wallpaperOpacity : 25,
    heroAlign: cfg.heroAlign || 'left',
  };
}

export function WebsiteSettingsPanel({
  settings,
  homeDraftA3,
  homeSubmitted,
  homePublished,
  onUpdateSettings,
  onSaveHomeDraftA3,
  onSaveHomeSubmitted,
  onPublishHome,
  onNotify,
}: WebsiteSettingsPanelProps) {
  const [subTab, setSubTab] = React.useState<'a1' | 'a2' | 'a3' | 'publish'>('a1');
  const [settingsDraft, setSettingsDraft] = React.useState(settings);
  const [a2Draft, setA2Draft] = React.useState<HomePageConfig>(() =>
    getNormalizedCfg(homeDraftA3 || homeSubmitted || homePublished || DEFAULT_HOME_CONFIG)
  );
  const [previewCfg, setPreviewCfg] = React.useState<HomePageConfig | null>(null);

  // Drag state for Hero Canvas (website name & subtitle)
  const dragRef = React.useRef<{
    target: 'brand' | 'subtitle';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const [activeDragTarget, setActiveDragTarget] = React.useState<'brand' | 'subtitle' | null>(null);

  // Drag state for Section & Card lists
  const [dragSectionIdx, setDragSectionIdx] = React.useState<number | null>(null);
  const [dragCardIdx, setDragCardIdx] = React.useState<number | null>(null);

  React.useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  const nowStamp = () =>
    new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const handleImagePick = async (
    e: React.ChangeEvent<HTMLInputElement>,
    onDone: (dataUrl: string) => void,
    maxWidth = 1100
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Please select a valid image file.');
      return;
    }
    try {
      const dataUrl = await readFileAsCompressedDataUrl(file, maxWidth, 0.8);
      onDone(dataUrl);
      onNotify('Image uploaded to Home Customizer!');
    } catch {
      onNotify('Could not read the selected image.');
    }
  };

  // Pointer drag handlers for website name & subtitle inside Hero Canvas
  const beginCanvasDrag = (
    target: 'brand' | 'subtitle',
    e: React.PointerEvent<HTMLElement>
  ) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const current =
      target === 'brand'
        ? a2Draft.brandTitlePosition || { x: 0, y: 0 }
        : a2Draft.subtitlePosition || { x: 0, y: 0 };
    dragRef.current = {
      target,
      startX: e.clientX,
      startY: e.clientY,
      origX: current.x,
      origY: current.y,
    };
    setActiveDragTarget(target);
  };

  const moveCanvasDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const nextX = Math.max(-220, Math.min(220, Math.round(dragRef.current.origX + dx)));
    const nextY = Math.max(-80, Math.min(100, Math.round(dragRef.current.origY + dy)));
    if (dragRef.current.target === 'brand') {
      setA2Draft((prev) => ({ ...prev, brandTitlePosition: { x: nextX, y: nextY } }));
    } else {
      setA2Draft((prev) => ({ ...prev, subtitlePosition: { x: nextX, y: nextY } }));
    }
  };

  const endCanvasDrag = () => {
    dragRef.current = null;
    setActiveDragTarget(null);
  };

  const orderedCards = React.useMemo(() => {
    const order = a2Draft.cardOrder || DEFAULT_HOME_CONFIG.cardOrder!;
    const byId = new Map(a2Draft.cards.map((c) => [c.id, c]));
    const result = order.map((id) => byId.get(id)).filter(Boolean) as HomePageConfig['cards'];
    a2Draft.cards.forEach((c) => {
      if (!result.some((r) => r.id === c.id)) result.push(c);
    });
    return result;
  }, [a2Draft.cardOrder, a2Draft.cards]);

  const sectionOrder = a2Draft.sectionOrder || DEFAULT_HOME_CONFIG.sectionOrder!;

  const handleMoveSection = (from: number, to: number) => {
    setA2Draft((prev) => ({
      ...prev,
      sectionOrder: reorderItems(prev.sectionOrder || DEFAULT_HOME_CONFIG.sectionOrder!, from, to),
    }));
  };

  const handleMoveCard = (from: number, to: number) => {
    const ids = orderedCards.map((c) => c.id);
    setA2Draft((prev) => ({
      ...prev,
      cardOrder: reorderItems(ids, from, to),
    }));
  };

  const handleSaveA2Draft = (e: React.FormEvent) => {
    e.preventDefault();
    const safeBannerLink = a2Draft.bannerLinkUrl?.trim()
      ? sanitizeExternalUrl(a2Draft.bannerLinkUrl) || ''
      : '';
    const saved: HomePageConfig = {
      ...a2Draft,
      bannerLinkUrl: safeBannerLink,
      cardOrder: orderedCards.map((c) => c.id),
      updatedAt: nowStamp(),
    };
    onSaveHomeDraftA3(saved);
    setSubTab('a3');
    onNotify('Home customization saved as draft in A3!');
  };

  const handleA3Delete = () => {
    onSaveHomeDraftA3(null);
    setA2Draft(getNormalizedCfg(homePublished || DEFAULT_HOME_CONFIG));
    onNotify('A3 draft deleted.');
  };

  const handleA3Submit = () => {
    if (!homeDraftA3) return;
    onSaveHomeSubmitted({ ...homeDraftA3, updatedAt: nowStamp() });
    setSubTab('publish');
    onNotify('Draft submitted to Home Publish!');
  };

  const handleBackToA3 = () => {
    if (!homeSubmitted) return;
    onSaveHomeDraftA3({ ...homeSubmitted });
    onSaveHomeSubmitted(null);
    setSubTab('a3');
    onNotify('Moved back to Website Settings A3!');
  };

  const handlePublishLive = () => {
    if (!homeSubmitted) return;
    const live: HomePageConfig = { ...homeSubmitted, updatedAt: nowStamp() };
    onPublishHome(live);
    onNotify('Customized Home Page is now LIVE for all citizens!');
  };

  const heroIsLight = a2Draft.heroTextTheme === 'light';
  const heroPresetClass = HERO_PRESET_CLASSES[a2Draft.heroBgPreset || 'rose'];
  const brandPos = a2Draft.brandTitlePosition || { x: 0, y: 0 };
  const subPos = a2Draft.subtitlePosition || { x: 0, y: 0 };

  return (
    <div className="space-y-4">
      {/* Sub-dashboard Tabs: A1, A2, A3, Home Publish */}
      <div className="flex flex-wrap gap-2 rounded-2xl bg-white border border-slate-200 p-2 shadow-xs">
        {([
          { id: 'a1', label: 'A1 · General Settings', icon: <SlidersHorizontal className="h-3.5 w-3.5" /> },
          { id: 'a2', label: 'A2 · Customize Home', icon: <Palette className="h-3.5 w-3.5" /> },
          { id: 'a3', label: `A3 · Draft Review${homeDraftA3 ? ' (1)' : ''}`, icon: <FileCheck2 className="h-3.5 w-3.5" /> },
          { id: 'publish', label: `Home Publish${homeSubmitted ? ' (1)' : ''}`, icon: <Rocket className="h-3.5 w-3.5" /> },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition-colors ${
              subTab === t.id
                ? 'bg-[#071A3D] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* A1: Existing Website Settings */}
      {subTab === 'a1' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onUpdateSettings(settingsDraft);
            onNotify('A1 Website Settings saved!');
          }}
          className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4 max-w-2xl"
        >
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">A1 — Website Settings</h2>
            <p className="text-xs text-slate-500">Portal branding, helpline contact, and copyright.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Portal Name</label>
              <input value={settingsDraft.portalName} onChange={(e) => setSettingsDraft({ ...settingsDraft, portalName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Tagline</label>
              <input value={settingsDraft.tagline} onChange={(e) => setSettingsDraft({ ...settingsDraft, tagline: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Support Phone</label>
              <input value={settingsDraft.supportPhone} onChange={(e) => setSettingsDraft({ ...settingsDraft, supportPhone: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Official Handle</label>
              <input value={settingsDraft.supportHandle} onChange={(e) => setSettingsDraft({ ...settingsDraft, supportHandle: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="@redsadow_official" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Support Email</label>
              <input value={settingsDraft.supportEmail} onChange={(e) => setSettingsDraft({ ...settingsDraft, supportEmail: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Copyright Text</label>
              <input value={settingsDraft.copyrightText} onChange={(e) => setSettingsDraft({ ...settingsDraft, copyrightText: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <button type="submit" className="rounded-xl bg-[#0044CC] px-5 py-2.5 text-xs font-bold text-white">
            Save A1 Settings
          </button>
        </form>
      )}

      {/* A2: Visual Drag-and-Drop Home Page Customizer */}
      {subTab === 'a2' && (
        <form onSubmit={handleSaveA2Draft} className="space-y-5">
          {/* Interactive Hero Drag-and-Drop Canvas */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  A2 — Visual Home Page Customizer
                </h2>
                <p className="text-xs text-slate-500">
                  Drag the Website Name or Subtitle directly inside the preview below, add wallpaper/banner photos, and reorder sections or services.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setA2Draft((prev) => ({
                      ...prev,
                      brandTitlePosition: { x: 0, y: 0 },
                      subtitlePosition: { x: 0, y: 0 },
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                >
                  <Move className="h-3.5 w-3.5" /> Reset Drag Position
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setA2Draft(getNormalizedCfg(DEFAULT_HOME_CONFIG));
                    onNotify('Reset Home Customizer to defaults.');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-bold text-[#d3121d] hover:bg-rose-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset All
                </button>
              </div>
            </div>

            {/* Live Drag Canvas */}
            <div
              className={`relative overflow-hidden rounded-2xl border-2 border-dashed ${
                activeDragTarget ? 'border-[#0044CC]' : 'border-slate-300'
              } bg-gradient-to-br ${heroPresetClass} p-6 sm:p-8 min-h-[240px] select-none`}
              data-testid="home-drag-canvas"
            >
              {a2Draft.wallpaperImage && (
                <img
                  src={a2Draft.wallpaperImage}
                  alt="Hero wallpaper preview"
                  className="absolute inset-0 h-full w-full object-cover pointer-events-none"
                  style={{ opacity: (a2Draft.wallpaperOpacity ?? 25) / 100 }}
                />
              )}

              <div
                className={`relative z-10 flex flex-col gap-2 ${
                  a2Draft.heroAlign === 'center'
                    ? 'items-center text-center'
                    : a2Draft.heroAlign === 'right'
                    ? 'items-end text-right'
                    : 'items-start text-left'
                }`}
              >
                <span
                  className={`text-[10px] font-bold uppercase tracking-[0.2em] ${
                    heroIsLight ? 'text-slate-200' : 'text-slate-600'
                  }`}
                >
                  {a2Draft.welcomeLabel.trim() || 'WELCOME, CITIZEN USER'}
                </span>

                {/* Draggable Website Name */}
                <div
                  role="button"
                  tabIndex={0}
                  data-testid="draggable-brand-title"
                  aria-label="Drag website name"
                  onPointerDown={(e) => beginCanvasDrag('brand', e)}
                  onPointerMove={moveCanvasDrag}
                  onPointerUp={endCanvasDrag}
                  onPointerCancel={endCanvasDrag}
                  style={{ transform: `translate(${brandPos.x}px, ${brandPos.y}px)` }}
                  className={`inline-flex items-center gap-2 rounded-xl border border-dashed px-3 py-1.5 cursor-grab active:cursor-grabbing transition-shadow touch-none ${
                    activeDragTarget === 'brand'
                      ? 'border-[#0044CC] ring-2 ring-[#0044CC]/30 bg-white/30'
                      : heroIsLight
                      ? 'border-white/50 bg-white/10 hover:bg-white/20'
                      : 'border-slate-400/70 bg-white/50 hover:bg-white/80'
                  }`}
                >
                  <GripVertical className={`h-4 w-4 shrink-0 ${heroIsLight ? 'text-white/80' : 'text-slate-500'}`} />
                  <span
                    className={`text-2xl sm:text-3xl font-black tracking-tight ${
                      heroIsLight ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    {a2Draft.heroTitle || 'RED ALL SERVICE'}
                  </span>
                </div>

                {/* Draggable Subtitle */}
                <div
                  role="button"
                  tabIndex={0}
                  data-testid="draggable-subtitle"
                  aria-label="Drag hero subtitle"
                  onPointerDown={(e) => beginCanvasDrag('subtitle', e)}
                  onPointerMove={moveCanvasDrag}
                  onPointerUp={endCanvasDrag}
                  onPointerCancel={endCanvasDrag}
                  style={{ transform: `translate(${subPos.x}px, ${subPos.y}px)` }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border border-dashed px-2.5 py-1 cursor-grab active:cursor-grabbing touch-none ${
                    activeDragTarget === 'subtitle'
                      ? 'border-[#0044CC] ring-2 ring-[#0044CC]/30 bg-white/30'
                      : heroIsLight
                      ? 'border-white/40 bg-white/10'
                      : 'border-slate-400/60 bg-white/45'
                  }`}
                >
                  <GripVertical className={`h-3.5 w-3.5 shrink-0 ${heroIsLight ? 'text-white/70' : 'text-slate-500'}`} />
                  <span
                    className={`text-xs sm:text-sm font-semibold ${
                      heroIsLight ? 'text-slate-100' : 'text-slate-700'
                    }`}
                  >
                    {a2Draft.heroSubtitle}
                  </span>
                </div>

                <p className={`text-[10px] font-bold mt-2 ${heroIsLight ? 'text-slate-300' : 'text-slate-500'}`}>
                  Title Offset: ({brandPos.x}px, {brandPos.y}px) · Subtitle Offset: ({subPos.x}px, {subPos.y}px)
                </p>
              </div>
            </div>

            {/* Text Inputs & Alignment */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Website Name / Hero Title</label>
                <input
                  value={a2Draft.heroTitle}
                  onChange={(e) => setA2Draft({ ...a2Draft, heroTitle: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Welcome Label (Optional)</label>
                <input
                  value={a2Draft.welcomeLabel}
                  onChange={(e) => setA2Draft({ ...a2Draft, welcomeLabel: e.target.value })}
                  placeholder="WELCOME, USER"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Hero Alignment</label>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
                  {([
                    { id: 'left', icon: <AlignLeft className="h-3.5 w-3.5" />, label: 'Left' },
                    { id: 'center', icon: <AlignCenter className="h-3.5 w-3.5" />, label: 'Center' },
                    { id: 'right', icon: <AlignRight className="h-3.5 w-3.5" />, label: 'Right' },
                  ] as const).map((al) => (
                    <button
                      key={al.id}
                      type="button"
                      onClick={() => setA2Draft({ ...a2Draft, heroAlign: al.id })}
                      className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-bold ${
                        a2Draft.heroAlign === al.id ? 'bg-[#071A3D] text-white' : 'text-slate-600'
                      }`}
                    >
                      {al.icon} {al.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-xs font-bold text-slate-700 mb-1">Hero Subtitle</label>
                <input
                  value={a2Draft.heroSubtitle}
                  onChange={(e) => setA2Draft({ ...a2Draft, heroSubtitle: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Top Announcement Banner Text</label>
                <input
                  value={a2Draft.announcementBanner}
                  onChange={(e) => setA2Draft({ ...a2Draft, announcementBanner: e.target.value })}
                  placeholder="e.g. Fast RTPS & PAN services available 24x7!"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Banner Click Link (Optional)</label>
                <input
                  value={a2Draft.bannerLinkUrl || ''}
                  onChange={(e) => setA2Draft({ ...a2Draft, bannerLinkUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Wallpaper, Photos, Colors & Theme */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900">
              Wallpaper, Photos &amp; Theme Colors
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Wallpaper Upload */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                <p className="text-xs font-extrabold text-slate-800">Hero Wallpaper Photo</p>
                {a2Draft.wallpaperImage ? (
                  <img
                    src={a2Draft.wallpaperImage}
                    alt="Wallpaper"
                    className="h-20 w-full rounded-lg object-cover border border-slate-200"
                  />
                ) : (
                  <div className="h-20 rounded-lg border border-dashed border-slate-300 bg-white flex items-center justify-center text-[11px] text-slate-400">
                    No wallpaper uploaded
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <label className="flex-1 cursor-pointer inline-flex items-center justify-center gap-1 rounded-lg bg-[#071A3D] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#0e2d66]">
                    <ImagePlus className="h-3.5 w-3.5" /> Add Wallpaper
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) =>
                        handleImagePick(e, (url) =>
                          setA2Draft((prev) => ({ ...prev, wallpaperImage: url }))
                        )
                      }
                    />
                  </label>
                  {a2Draft.wallpaperImage && (
                    <button
                      type="button"
                      onClick={() => setA2Draft((prev) => ({ ...prev, wallpaperImage: '' }))}
                      className="rounded-lg bg-rose-100 px-2.5 py-1.5 text-[11px] font-bold text-[#d3121d]"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <label className="block text-[10px] font-bold text-slate-600">
                  Opacity: {a2Draft.wallpaperOpacity ?? 25}%
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={a2Draft.wallpaperOpacity ?? 25}
                    onChange={(e) =>
                      setA2Draft((prev) => ({ ...prev, wallpaperOpacity: Number(e.target.value) }))
                    }
                    className="w-full accent-[#0044CC]"
                  />
                </label>
              </div>

              {/* Hero Side Photo Upload */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                <p className="text-xs font-extrabold text-slate-800">Hero Side Photo</p>
                <img
                  src={a2Draft.heroCustomImage || PORTAL_HERO_IMAGE}
                  alt="Hero side preview"
                  className="h-20 w-full rounded-lg object-cover border border-slate-200"
                />
                <div className="flex items-center gap-2">
                  <label className="flex-1 cursor-pointer inline-flex items-center justify-center gap-1 rounded-lg bg-[#0044CC] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#003399]">
                    <ImagePlus className="h-3.5 w-3.5" /> Add Photo
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) =>
                        handleImagePick(e, (url) =>
                          setA2Draft((prev) => ({ ...prev, heroCustomImage: url, showHeroImage: true }))
                        )
                      }
                    />
                  </label>
                  {a2Draft.heroCustomImage && (
                    <button
                      type="button"
                      onClick={() => setA2Draft((prev) => ({ ...prev, heroCustomImage: '' }))}
                      className="rounded-lg bg-rose-100 px-2.5 py-1.5 text-[11px] font-bold text-[#d3121d]"
                    >
                      Default
                    </button>
                  )}
                </div>
                <label className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={a2Draft.showHeroImage}
                    onChange={(e) => setA2Draft({ ...a2Draft, showHeroImage: e.target.checked })}
                    className="h-3.5 w-3.5 accent-[#0044CC]"
                  />
                  Show Hero Side Photo
                </label>
              </div>

              {/* Promo Banner Photo Upload */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                <p className="text-xs font-extrabold text-slate-800">Promo Banner Photo</p>
                {a2Draft.bannerImage ? (
                  <img
                    src={a2Draft.bannerImage}
                    alt="Promo banner"
                    className="h-20 w-full rounded-lg object-cover border border-slate-200"
                  />
                ) : (
                  <div className="h-20 rounded-lg border border-dashed border-slate-300 bg-white flex items-center justify-center text-[11px] text-slate-400">
                    No banner photo
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <label className="flex-1 cursor-pointer inline-flex items-center justify-center gap-1 rounded-lg bg-[#d3121d] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#b00e17]">
                    <ImagePlus className="h-3.5 w-3.5" /> Add Banner
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) =>
                        handleImagePick(e, (url) =>
                          setA2Draft((prev) => ({ ...prev, bannerImage: url }))
                        )
                      }
                    />
                  </label>
                  {a2Draft.bannerImage && (
                    <button
                      type="button"
                      onClick={() => setA2Draft((prev) => ({ ...prev, bannerImage: '' }))}
                      className="rounded-lg bg-rose-100 px-2.5 py-1.5 text-[11px] font-bold text-[#d3121d]"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Color Presets & Theme Controls */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <div className="space-y-1">
                <p className="text-[11px] font-bold text-slate-600">Hero Background Theme</p>
                <div className="flex flex-wrap gap-1.5">
                  {HERO_PRESET_SWATCHES.map((sw) => (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() =>
                        setA2Draft((prev) => ({
                          ...prev,
                          heroBgPreset: sw.id,
                          heroTextTheme: sw.defaultTheme,
                        }))
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                        a2Draft.heroBgPreset === sw.id
                          ? 'border-[#0044CC] bg-blue-50 text-[#071A3D]'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-slate-300"
                        style={{ background: sw.bg }}
                      />
                      {sw.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="space-y-1">
                <span className="block text-[11px] font-bold text-slate-600">Text Theme</span>
                <select
                  value={a2Draft.heroTextTheme || 'dark'}
                  onChange={(e) =>
                    setA2Draft({ ...a2Draft, heroTextTheme: e.target.value as 'dark' | 'light' })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="dark">Dark Text</option>
                  <option value="light">Light Text</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="block text-[11px] font-bold text-slate-600">Accent Color</span>
                <input
                  type="color"
                  value={a2Draft.accentColor || '#d3121d'}
                  onChange={(e) => setA2Draft({ ...a2Draft, accentColor: e.target.value })}
                  className="h-8 w-14 cursor-pointer rounded border border-slate-300 bg-white"
                />
              </label>

              <label className="space-y-1">
                <span className="block text-[11px] font-bold text-slate-600">Page Background</span>
                <input
                  type="color"
                  value={a2Draft.pageBgColor || '#f1f5f9'}
                  onChange={(e) => setA2Draft({ ...a2Draft, pageBgColor: e.target.value })}
                  className="h-8 w-14 cursor-pointer rounded border border-slate-300 bg-white"
                />
              </label>
            </div>
          </div>

          {/* Drag-and-Drop Section Order & Toggles */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900">
                Drag &amp; Drop Home Page Sections
              </h3>
              <div className="flex flex-wrap gap-3 text-xs font-bold text-slate-700">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={a2Draft.showStatsRow}
                    onChange={(e) => setA2Draft({ ...a2Draft, showStatsRow: e.target.checked })}
                    className="h-4 w-4 accent-[#0044CC]"
                  />
                  Quick Stats
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={a2Draft.showDirectoryPreview}
                    onChange={(e) =>
                      setA2Draft({ ...a2Draft, showDirectoryPreview: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#0044CC]"
                  />
                  Directory
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={a2Draft.showFeaturesRibbon !== false}
                    onChange={(e) =>
                      setA2Draft({ ...a2Draft, showFeaturesRibbon: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#0044CC]"
                  />
                  Features Ribbon
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {sectionOrder.map((key, idx) => (
                <div
                  key={key}
                  draggable
                  onDragStart={() => setDragSectionIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragSectionIdx !== null) handleMoveSection(dragSectionIdx, idx);
                    setDragSectionIdx(null);
                  }}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 cursor-move hover:border-[#0044CC]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <GripVertical className="h-4 w-4 text-slate-400 shrink-0" />
                    <span className="text-xs font-extrabold text-slate-800 truncate">
                      {idx + 1}. {SECTION_LABELS[key]}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={`Move ${SECTION_LABELS[key]} up`}
                      onClick={() => handleMoveSection(idx, idx - 1)}
                      className="rounded p-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sectionOrder.length - 1}
                      aria-label={`Move ${SECTION_LABELS[key]} down`}
                      onClick={() => handleMoveSection(idx, idx + 1)}
                      className="rounded p-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Drag-and-Drop Service Cards Editor + Custom Photo Upload */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">
              Drag &amp; Drop Service Cards (Reorder, Rename, Badge &amp; Add Photo)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {orderedCards.map((card, idx) => (
                <div
                  key={card.id}
                  draggable
                  onDragStart={() => setDragCardIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragCardIdx !== null) handleMoveCard(dragCardIdx, idx);
                    setDragCardIdx(null);
                  }}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5 cursor-move hover:border-[#0044CC]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <GripVertical className="h-4 w-4 text-slate-400 shrink-0" />
                      <label className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={card.visible}
                          onChange={(e) =>
                            setA2Draft({
                              ...a2Draft,
                              cards: a2Draft.cards.map((c) =>
                                c.id === card.id ? { ...c, visible: e.target.checked } : c
                              ),
                            })
                          }
                          className="h-4 w-4 accent-[#E11D2E]"
                        />
                        #{idx + 1} Visible
                      </label>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        aria-label={`Move ${card.title} up`}
                        onClick={() => handleMoveCard(idx, idx - 1)}
                        className="rounded p-1 bg-white border border-slate-200 text-slate-600 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === orderedCards.length - 1}
                        aria-label={`Move ${card.title} down`}
                        onClick={() => handleMoveCard(idx, idx + 1)}
                        className="rounded p-1 bg-white border border-slate-200 text-slate-600 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    {card.customIconImage ? (
                      <img
                        src={card.customIconImage}
                        alt={card.title}
                        className="h-10 w-10 rounded-full object-cover border border-slate-300 shrink-0"
                      />
                    ) : (
                      <span className="h-10 w-10 rounded-full bg-white border border-dashed border-slate-300 text-xs font-black text-slate-500 flex items-center justify-center shrink-0">
                        {card.title.charAt(0)}
                      </span>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 flex-1">
                      <label className="cursor-pointer inline-flex items-center gap-1 rounded-md bg-white border border-slate-300 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100">
                        <ImagePlus className="h-3 w-3" /> Icon Photo
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) =>
                            handleImagePick(
                              e,
                              (url) =>
                                setA2Draft((prev) => ({
                                  ...prev,
                                  cards: prev.cards.map((c) =>
                                    c.id === card.id ? { ...c, customIconImage: url } : c
                                  ),
                                })),
                              256
                            )
                          }
                        />
                      </label>
                      {card.customIconImage && (
                        <button
                          type="button"
                          onClick={() =>
                            setA2Draft((prev) => ({
                              ...prev,
                              cards: prev.cards.map((c) =>
                                c.id === card.id ? { ...c, customIconImage: '' } : c
                              ),
                            }))
                          }
                          className="text-[10px] font-bold text-[#d3121d]"
                        >
                          Clear
                        </button>
                      )}
                      <input
                        value={card.badgeText || ''}
                        onChange={(e) =>
                          setA2Draft({
                            ...a2Draft,
                            cards: a2Draft.cards.map((c) =>
                              c.id === card.id ? { ...c, badgeText: e.target.value } : c
                            ),
                          })
                        }
                        placeholder="Badge (HOT)"
                        className="w-24 rounded border border-slate-300 bg-white px-2 py-1 text-[10px]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={card.title}
                      onChange={(e) =>
                        setA2Draft({
                          ...a2Draft,
                          cards: a2Draft.cards.map((c) =>
                            c.id === card.id ? { ...c, title: e.target.value } : c
                          ),
                        })
                      }
                      placeholder="Card Title"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    />
                    <input
                      value={card.titleHindi}
                      onChange={(e) =>
                        setA2Draft({
                          ...a2Draft,
                          cards: a2Draft.cards.map((c) =>
                            c.id === card.id ? { ...c, titleHindi: e.target.value } : c
                          ),
                        })
                      }
                      placeholder="Hindi Label"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPreviewCfg({ ...a2Draft, cardOrder: orderedCards.map((c) => c.id) })}
              className="inline-flex items-center gap-2 rounded-xl bg-[#071A3D] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#0e2d66]"
            >
              <Eye className="h-4 w-4" /> Live Preview
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0044CC] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#003399]"
            >
              <Save className="h-4 w-4" /> Save Draft (Send to A3)
            </button>
          </div>
        </form>
      )}

      {/* A3: Draft Review (Edit, Delete, Submit) */}
      {subTab === 'a3' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">A3 — Home Customization Draft</h2>
            <p className="text-xs text-slate-500">
              Review the draft saved from A2. Edit, Delete, or Submit to move it into Home Publish.
            </p>
          </div>

          {!homeDraftA3 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
              <FileCheck2 className="h-9 w-9 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700">No A3 draft saved</p>
              <p className="text-xs text-slate-500 mt-1">
                Customize the Home Page inside A2 and click Save Draft.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <p><strong>Hero Title:</strong> {homeDraftA3.heroTitle}</p>
                <p><strong>Updated:</strong> {homeDraftA3.updatedAt}</p>
                <p><strong>Theme:</strong> {homeDraftA3.heroBgPreset || 'rose'} ({homeDraftA3.heroTextTheme || 'dark'} text)</p>
                <p><strong>Wallpaper:</strong> {homeDraftA3.wallpaperImage ? 'Custom Uploaded' : 'None'}</p>
                <p className="sm:col-span-2"><strong>Hero Subtitle:</strong> {homeDraftA3.heroSubtitle}</p>
                <p className="sm:col-span-2">
                  <strong>Banner:</strong> {homeDraftA3.announcementBanner || 'None'}
                  {homeDraftA3.bannerImage ? ' + Custom Banner Photo' : ''}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setA2Draft(getNormalizedCfg(homeDraftA3));
                    setSubTab('a2');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0052CC] px-4 py-2 text-xs font-bold text-white"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={handleA3Delete}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E11D2E] px-4 py-2 text-xs font-bold text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
                <button
                  type="button"
                  onClick={handleA3Submit}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-bold text-white"
                >
                  <Send className="h-3.5 w-3.5" /> Submit
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* HOME PUBLISH */}
      {subTab === 'publish' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Home Publish</h2>
            <p className="text-xs text-slate-500">
              Preview the full customized Home Page, send Back Draft to A3, or Publish live.
            </p>
          </div>

          {!homeSubmitted ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center space-y-2">
              <Rocket className="h-9 w-9 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">No Home Page draft submitted yet</p>
              <p className="text-xs text-slate-500">
                Submit a draft from Website Settings A3 to preview and publish it live.
              </p>
              <button
                type="button"
                onClick={() => setPreviewCfg(getNormalizedCfg(homePublished))}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#071A3D] px-4 py-2 text-xs font-bold text-white mt-2"
              >
                <Eye className="h-3.5 w-3.5" /> Preview Current Live Home
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <p><strong>Hero Title:</strong> {homeSubmitted.heroTitle}</p>
                <p><strong>Submitted:</strong> {homeSubmitted.updatedAt}</p>
                <p className="sm:col-span-2"><strong>Subtitle:</strong> {homeSubmitted.heroSubtitle}</p>
                <p className="sm:col-span-2">
                  <strong>Visible Cards ({homeSubmitted.cards.filter((c) => c.visible).length}):</strong>{' '}
                  {homeSubmitted.cards.filter((c) => c.visible).map((c) => c.title).join(', ')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewCfg(getNormalizedCfg(homeSubmitted))}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#071A3D] px-4 py-2 text-xs font-bold text-white"
                >
                  <Eye className="h-3.5 w-3.5" /> Preview
                </button>
                <button
                  type="button"
                  onClick={handleBackToA3}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Back Draft
                </button>
                <button
                  type="button"
                  onClick={handlePublishLive}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-bold text-white"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Publish
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* FULL HOME PAGE PREVIEW MODAL */}
      {previewCfg && (() => {
        const pCfg = getNormalizedCfg(previewCfg);
        const pLight = pCfg.heroTextTheme === 'light';
        const pOrder = pCfg.cardOrder || DEFAULT_HOME_CONFIG.cardOrder!;
        const pById = new Map(pCfg.cards.map((c) => [c.id, c]));
        const pCards = pOrder.map((id) => pById.get(id)).filter((c): c is NonNullable<typeof c> => Boolean(c && c.visible));
        const pSections = pCfg.sectionOrder || DEFAULT_HOME_CONFIG.sectionOrder!;

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-6"
            onClick={(e) => {
              if (e.target === e.currentTarget) setPreviewCfg(null);
            }}
          >
            <div
              className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl border border-slate-200"
              style={{ backgroundColor: pCfg.pageBgColor || '#f1f5f9' }}
            >
              <div className="sticky top-0 z-20 bg-[#071A3D] text-white px-5 py-3 flex items-center justify-between">
                <span className="text-sm font-extrabold">Full Public Home Page Preview</span>
                <button
                  type="button"
                  onClick={() => setPreviewCfg(null)}
                  aria-label="Close home preview"
                  className="rounded-full p-1 hover:bg-white/15"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {pSections.map((sec) => {
                if (sec === 'banner' && (pCfg.announcementBanner || pCfg.bannerImage)) {
                  return (
                    <div key="banner">
                      {pCfg.announcementBanner && (
                        <div
                          className="text-white text-center text-xs font-bold px-4 py-2"
                          style={{ backgroundColor: pCfg.accentColor || '#d3121d' }}
                        >
                          {pCfg.announcementBanner}
                        </div>
                      )}
                      {pCfg.bannerImage && (
                        <img
                          src={pCfg.bannerImage}
                          alt="Promo banner preview"
                          className="w-full max-h-40 object-cover"
                        />
                      )}
                    </div>
                  );
                }
                if (sec === 'hero') {
                  return (
                    <div
                      key="hero"
                      className={`relative overflow-hidden bg-gradient-to-br ${
                        HERO_PRESET_CLASSES[pCfg.heroBgPreset || 'rose']
                      } p-8 border-b border-slate-200`}
                    >
                      {pCfg.wallpaperImage && (
                        <img
                          src={pCfg.wallpaperImage}
                          alt="Wallpaper preview"
                          className="absolute inset-0 h-full w-full object-cover pointer-events-none"
                          style={{ opacity: (pCfg.wallpaperOpacity ?? 25) / 100 }}
                        />
                      )}
                      <div
                        className={`relative z-10 ${
                          pCfg.heroAlign === 'center'
                            ? 'text-center'
                            : pCfg.heroAlign === 'right'
                            ? 'text-right'
                            : 'text-left'
                        }`}
                      >
                        <p className={`text-[11px] font-bold tracking-widest uppercase ${pLight ? 'text-slate-200' : 'text-slate-600'}`}>
                          {pCfg.welcomeLabel || 'WELCOME, CITIZEN USER'}
                        </p>
                        <h2
                          style={{
                            transform: `translate(${pCfg.brandTitlePosition?.x || 0}px, ${pCfg.brandTitlePosition?.y || 0}px)`,
                          }}
                          className={`text-3xl font-black mt-1 inline-block ${pLight ? 'text-white' : 'text-slate-900'}`}
                        >
                          {pCfg.heroTitle}
                        </h2>
                        <div className="mt-1">
                          <p
                            style={{
                              transform: `translate(${pCfg.subtitlePosition?.x || 0}px, ${pCfg.subtitlePosition?.y || 0}px)`,
                            }}
                            className={`text-sm font-semibold inline-block ${pLight ? 'text-slate-100' : 'text-slate-700'}`}
                          >
                            {pCfg.heroSubtitle}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                }
                if (sec === 'stats' && pCfg.showStatsRow) {
                  return (
                    <div key="stats" className="px-6 pt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {['My Applications', 'Ready Documents', 'Unread Alerts', 'All Services'].map((lbl) => (
                        <div key={lbl} className="rounded-xl bg-white p-3.5 border border-slate-200 shadow-xs">
                          <p className="text-[10px] font-bold text-slate-500">{lbl}</p>
                          <p className="text-xl font-black text-slate-900 mt-0.5">—</p>
                        </div>
                      ))}
                    </div>
                  );
                }
                if (sec === 'cards') {
                  return (
                    <div key="cards" className="px-6 pt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {pCards.map((c) => (
                        <div
                          key={c.id}
                          className="relative rounded-2xl bg-white p-4 border border-slate-200 text-center shadow-xs"
                        >
                          {c.badgeText && (
                            <span
                              className="absolute top-2 left-2 rounded px-1.5 py-0.5 text-[9px] font-black uppercase text-white"
                              style={{ backgroundColor: pCfg.accentColor || '#d3121d' }}
                            >
                              {c.badgeText}
                            </span>
                          )}
                          {c.customIconImage ? (
                            <img
                              src={c.customIconImage}
                              alt={c.title}
                              className="h-10 w-10 rounded-full object-cover mx-auto mb-2"
                            />
                          ) : (
                            <div
                              className="h-10 w-10 rounded-full text-white font-black mx-auto mb-2 flex items-center justify-center"
                              style={{ backgroundColor: pCfg.accentColor || '#d3121d' }}
                            >
                              {c.title.charAt(0)}
                            </div>
                          )}
                          <h4 className="text-xs font-extrabold text-slate-900">{c.title}</h4>
                          <p className="text-[10px] text-slate-500">{c.titleHindi}</p>
                        </div>
                      ))}
                    </div>
                  );
                }
                if (sec === 'directory' && pCfg.showDirectoryPreview) {
                  return (
                    <div key="directory" className="px-6 pt-5">
                      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-center text-xs font-semibold text-slate-500">
                        Full 108 Services Directory Section Appears Here
                      </div>
                    </div>
                  );
                }
                if (sec === 'features' && pCfg.showFeaturesRibbon !== false) {
                  return (
                    <div key="features" className="px-6 py-5">
                      <div className="rounded-xl bg-white border border-slate-200 p-3 text-center text-[11px] font-bold text-slate-600">
                        FAST SERVICE · SECURE · EASY TO USE · 24x7 SUPPORT · OFFICIAL LINKS
                      </div>
                    </div>
                  );
                }
                return null;
              })}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
