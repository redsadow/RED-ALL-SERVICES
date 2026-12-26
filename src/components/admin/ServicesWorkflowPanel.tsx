import React from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Send,
  Eye,
  RotateCcw,
  CheckCircle2,
  Upload,
  Sparkles,
  Link2,
  X,
  Settings,
  Rocket,
  Printer,
  Copy,
  FileText,
  Scan,
  Layers,
  IdCard,
  Camera,
  Image as ImageIcon,
  Landmark,
  Map as MapIcon,
  ExternalLink,
} from 'lucide-react';
import { AdminServiceCard, PopSubServiceItem, ServiceActionType } from '../../types/portal';
import { sanitizeExternalUrl } from '../../utils/portalLogic';

const SERVICE_CATEGORIES = [
  'AI Service',
  'Government',
  'Aadhaar Card',
  'PAN Card',
  'Voter ID Card',
  'Bihar RTPS',
  'Bihar Land',
  'Document',
  'PDF',
  'Image',
  'Education',
  'Banking & Finance',
  'Utility & Bills',
  'Other',
];

export function renderServiceIcon(key: AdminServiceCard['iconKey']) {
  switch (key) {
    case 'printer':
      return <Printer className="h-8 w-8 text-[#0052CC]" />;
    case 'copy':
      return <Copy className="h-8 w-8 text-[#1d4ed8]" />;
    case 'pdf':
      return <FileText className="h-8 w-8 text-[#e11d48]" />;
    case 'scan':
      return <Scan className="h-8 w-8 text-[#2563eb]" />;
    case 'layers':
      return <Layers className="h-8 w-8 text-[#0f172a]" />;
    case 'idcard':
      return <IdCard className="h-8 w-8 text-[#0044CC]" />;
    case 'camera':
      return <Camera className="h-8 w-8 text-[#1e3a8a]" />;
    case 'image':
      return <ImageIcon className="h-8 w-8 text-[#0284c7]" />;
    case 'landmark':
      return <Landmark className="h-8 w-8 text-[#ea580c]" />;
    case 'map':
      return <MapIcon className="h-8 w-8 text-[#16a34a]" />;
  }
}

function makeEmptySubService(): PopSubServiceItem {
  return {
    id: `sub-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    serviceName: '',
    actionType: 'ai',
    aiPrompt: '',
    externalUrl: '',
  };
}

interface ServicesWorkflowPanelProps {
  services: AdminServiceCard[];
  openAddSignal: number;
  onUpdateServices: (next: AdminServiceCard[]) => void;
  onNotify: (msg: string) => void;
}

export function ServicesWorkflowPanel({
  services,
  openAddSignal,
  onUpdateServices,
  onNotify,
}: ServicesWorkflowPanelProps) {
  const [subView, setSubView] = React.useState<'management' | 'publish'>('management');
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AdminServiceCard | null>(null);
  const [previewSrv, setPreviewSrv] = React.useState<AdminServiceCard | null>(null);

  // Modal fields
  const [dashboardName, setDashboardName] = React.useState('');
  const [highlightName, setHighlightName] = React.useState('');
  const [category, setCategory] = React.useState('AI Service');
  const [otherCategory, setOtherCategory] = React.useState('');
  const [priceLabel, setPriceLabel] = React.useState('Free / Online');
  const [iconKey, setIconKey] = React.useState<AdminServiceCard['iconKey']>('landmark');
  const [customIconImage, setCustomIconImage] = React.useState('');
  const [subServices, setSubServices] = React.useState<PopSubServiceItem[]>([makeEmptySubService()]);
  const [formError, setFormError] = React.useState('');

  const openAdd = React.useCallback(() => {
    setEditing(null);
    setDashboardName('');
    setHighlightName('NEW');
    setCategory('AI Service');
    setOtherCategory('');
    setPriceLabel('Free / Online');
    setIconKey('landmark');
    setCustomIconImage('');
    setSubServices([makeEmptySubService()]);
    setFormError('');
    setModalOpen(true);
  }, []);

  React.useEffect(() => {
    if (openAddSignal > 0) {
      openAdd();
    }
  }, [openAddSignal, openAdd]);

  const openEdit = (srv: AdminServiceCard) => {
    setEditing(srv);
    setDashboardName(srv.name);
    setHighlightName(srv.highlightName || '');
    if (SERVICE_CATEGORIES.includes(srv.category)) {
      setCategory(srv.category);
      setOtherCategory('');
    } else {
      setCategory('Other');
      setOtherCategory(srv.category);
    }
    setPriceLabel(srv.priceLabel);
    setIconKey(srv.iconKey);
    setCustomIconImage(srv.customIconImage || '');
    if (srv.subServices && srv.subServices.length > 0) {
      setSubServices(srv.subServices.map((x) => ({ ...x })));
    } else {
      setSubServices([
        {
          id: `sub-${Date.now()}`,
          serviceName: srv.name,
          actionType: srv.actionType || 'ai',
          aiPrompt: srv.aiPrompt || '',
          externalUrl: srv.externalUrl || '',
        },
      ]);
    }
    setFormError('');
    setModalOpen(true);
  };

  const handleIconUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Please upload a valid image file (PNG, JPG, WebP, SVG).');
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      setFormError('Icon image should be smaller than 1.5 MB.');
      return;
    }
    setFormError('');
    const reader = new FileReader();
    reader.onload = () => setCustomIconImage(String(reader.result));
    reader.readAsDataURL(file);
  };

  const updateSubService = (id: string, patch: Partial<PopSubServiceItem>) => {
    setSubServices((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!dashboardName.trim()) {
      setFormError('Please enter Icon Dashboard Name.');
      return;
    }
    const finalCat = category === 'Other' ? otherCategory.trim() || 'Other' : category;
    const normalizedSubs: PopSubServiceItem[] = [];

    for (let i = 0; i < subServices.length; i++) {
      const sub = subServices[i];
      if (!sub.serviceName.trim()) {
        setFormError(`Please enter Service Name for row #${i + 1}.`);
        return;
      }
      if (sub.actionType === 'ai') {
        if (!sub.aiPrompt?.trim()) {
          setFormError(`Please enter AI Prompt for "${sub.serviceName.trim()}".`);
          return;
        }
        normalizedSubs.push({
          id: sub.id,
          serviceName: sub.serviceName.trim(),
          actionType: 'ai',
          aiPrompt: sub.aiPrompt.trim(),
        });
      } else {
        const safe = sanitizeExternalUrl(sub.externalUrl || '');
        if (!safe) {
          setFormError(`Please enter a valid http/https URL for "${sub.serviceName.trim()}".`);
          return;
        }
        normalizedSubs.push({
          id: sub.id,
          serviceName: sub.serviceName.trim(),
          actionType: 'link',
          externalUrl: safe,
        });
      }
    }

    const first = normalizedSubs[0];
    const nextCard: AdminServiceCard = {
      id: editing ? editing.id : `srv-${Date.now()}`,
      name: dashboardName.trim(),
      highlightName: highlightName.trim() || undefined,
      category: finalCat,
      description: `${normalizedSubs.length} service${normalizedSubs.length === 1 ? '' : 's'} configured`,
      iconKey,
      customIconImage: customIconImage || undefined,
      showInPopDashboard: true,
      actionType: first.actionType,
      aiPrompt: first.actionType === 'ai' ? first.aiPrompt : undefined,
      externalUrl: first.actionType === 'link' ? first.externalUrl : undefined,
      subServices: normalizedSubs,
      workflowStatus: 'draft',
      active: false,
      priceLabel: priceLabel.trim() || 'Free / Online',
    };

    if (editing) {
      onUpdateServices(services.map((s) => (s.id === editing.id ? nextCard : s)));
      onNotify(`Draft updated for "${nextCard.name}".`);
    } else {
      onUpdateServices([nextCard, ...services]);
      onNotify(`Saved "${nextCard.name}" as Draft in Services Management.`);
    }
    setSubView('management');
    setModalOpen(false);
  };

  const handleDelete = (srv: AdminServiceCard) => {
    onUpdateServices(services.filter((s) => s.id !== srv.id));
    onNotify(`Deleted "${srv.name}".`);
  };

  const handleSubmitForPublish = (srv: AdminServiceCard) => {
    onUpdateServices(
      services.map((s) =>
        s.id === srv.id ? { ...s, workflowStatus: 'submitted', active: false } : s
      )
    );
    setSubView('publish');
    onNotify(`"${srv.name}" submitted to Services Publish!`);
  };

  const handleBackToDraft = (srv: AdminServiceCard) => {
    onUpdateServices(
      services.map((s) =>
        s.id === srv.id ? { ...s, workflowStatus: 'draft', active: false } : s
      )
    );
    setSubView('management');
    onNotify(`"${srv.name}" moved back to Services Management (Draft).`);
  };

  const handlePublish = (srv: AdminServiceCard) => {
    onUpdateServices(
      services.map((s) =>
        s.id === srv.id ? { ...s, workflowStatus: 'published', active: true, showInPopDashboard: true } : s
      )
    );
    onNotify(`"${srv.name}" is now LIVE on the Public Home Page!`);
  };

  const draftList = services.filter((s) => !s.workflowStatus || s.workflowStatus === 'draft');
  const publishQueue = services.filter(
    (s) => s.workflowStatus === 'submitted' || s.workflowStatus === 'published'
  );

  return (
    <div className="space-y-4">
      {/* Sub-dashboard switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setSubView('management')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-extrabold transition-colors ${
              subView === 'management'
                ? 'bg-[#0044CC] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            <span>Services Management ({draftList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('publish')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-extrabold transition-colors ${
              subView === 'publish'
                ? 'bg-[#E11D2E] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Rocket className="h-3.5 w-3.5" />
            <span>Services Publish ({publishQueue.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#E11D2E] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#b91c1c]"
        >
          <Plus className="h-4 w-4" /> Add New Service
        </button>
      </div>

      {/* SERVICES MANAGEMENT (Drafts) */}
      {subView === 'management' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-[#0044CC]">
              <Settings className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Services Management</h2>
              <p className="text-xs text-slate-500">
                Save drafts here. Click Submit to move a Pop Icon Dashboard into Services Publish.
              </p>
            </div>
          </div>

          {draftList.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
              <Plus className="h-9 w-9 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700">No draft services yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Click &ldquo;Add New Service&rdquo; to create a Pop Icon Dashboard and save it as a draft.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {draftList.map((srv) => (
                <div
                  key={srv.id}
                  className="relative rounded-xl border border-slate-200 bg-slate-50/60 p-4 flex flex-col items-center text-center shadow-xs"
                >
                  {srv.highlightName && (
                    <span className="absolute top-2.5 left-2.5 rounded-md bg-[#E11D2E] px-2 py-0.5 text-[10px] font-black uppercase text-white">
                      {srv.highlightName}
                    </span>
                  )}
                  <span className="absolute top-2.5 right-2.5 rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    Draft
                  </span>
                  <div className="h-16 w-16 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-center mb-3 overflow-hidden mt-5">
                    {srv.customIconImage ? (
                      <img src={srv.customIconImage} alt={srv.name} className="h-full w-full object-cover" />
                    ) : (
                      renderServiceIcon(srv.iconKey)
                    )}
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900 leading-snug mb-1">{srv.name}</h3>
                  <p className="text-[11px] text-slate-500 mb-3">
                    {srv.category} · {srv.priceLabel} · {srv.subServices?.length || 1} service(s)
                  </p>
                  <div className="w-full grid grid-cols-3 gap-1.5 mt-auto">
                    <button
                      type="button"
                      onClick={() => openEdit(srv)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#0052CC] py-1.5 text-[11px] font-bold text-white hover:bg-[#003d99]"
                    >
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(srv)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#E11D2E] py-1.5 text-[11px] font-bold text-white hover:bg-[#b91c1c]"
                    >
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubmitForPublish(srv)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#16A34A] py-1.5 text-[11px] font-bold text-white hover:bg-[#15803d]"
                    >
                      <Send className="h-3 w-3" /> Submit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SERVICES PUBLISH */}
      {subView === 'publish' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-100 text-[#E11D2E]">
              <Rocket className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Services Publish</h2>
              <p className="text-xs text-slate-500">
                Preview submitted dashboards, send Back Draft to edit, or Publish live to the Public Home Page.
              </p>
            </div>
          </div>

          {publishQueue.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
              <Rocket className="h-9 w-9 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700">No services submitted for publish</p>
              <p className="text-xs text-slate-500 mt-1">
                Go to Services Management and click Submit on a draft service card.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {publishQueue.map((srv) => {
                const isLive = srv.workflowStatus === 'published' && srv.active;
                return (
                  <div
                    key={srv.id}
                    className="relative rounded-xl border border-slate-200 bg-slate-50/60 p-4 flex flex-col items-center text-center shadow-xs"
                  >
                    {srv.highlightName && (
                      <span className="absolute top-2.5 left-2.5 rounded-md bg-[#E11D2E] px-2 py-0.5 text-[10px] font-black uppercase text-white">
                        {srv.highlightName}
                      </span>
                    )}
                    <span
                      className={`absolute top-2.5 right-2.5 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        isLive
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {isLive ? 'Published Live' : 'Ready to Publish'}
                    </span>
                    <div className="h-16 w-16 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-center mb-3 overflow-hidden mt-5">
                      {srv.customIconImage ? (
                        <img src={srv.customIconImage} alt={srv.name} className="h-full w-full object-cover" />
                      ) : (
                        renderServiceIcon(srv.iconKey)
                      )}
                    </div>
                    <h3 className="text-sm font-extrabold text-slate-900 leading-snug mb-1">{srv.name}</h3>
                    <p className="text-[11px] text-slate-500 mb-3">
                      {srv.category} · {srv.priceLabel} · {srv.subServices?.length || 1} service(s)
                    </p>
                    <div className="w-full grid grid-cols-3 gap-1.5 mt-auto">
                      <button
                        type="button"
                        onClick={() => setPreviewSrv(srv)}
                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#071A3D] py-1.5 text-[11px] font-bold text-white hover:bg-[#0e2d66]"
                      >
                        <Eye className="h-3 w-3" /> Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBackToDraft(srv)}
                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-amber-500 py-1.5 text-[11px] font-bold text-white hover:bg-amber-600"
                      >
                        <RotateCcw className="h-3 w-3" /> Back Draft
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePublish(srv)}
                        disabled={isLive}
                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#16A34A] py-1.5 text-[11px] font-bold text-white hover:bg-[#15803d] disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-3 w-3" /> {isLive ? 'Live' : 'Publish'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ADD / EDIT SERVICE (Pop Icon Dashboard) MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-5">
          <form
            onSubmit={handleSaveDraft}
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                  {editing ? 'Edit Service (Pop Icon Dashboard)' : 'Add New Service (Pop Icon Dashboard)'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Configure Icon Dashboard &amp; multiple services with independent Auto AI or Link modes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close"
                className="rounded-full p-1.5 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Icon Dashboard Name *
                </label>
                <input
                  value={dashboardName}
                  onChange={(e) => setDashboardName(e.target.value)}
                  required
                  placeholder="e.g. Education Services"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Highlight Name (Badge)
                </label>
                <input
                  value={highlightName}
                  onChange={(e) => setHighlightName(e.target.value)}
                  placeholder="e.g. NEW / HOT / OFFICIAL"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {SERVICE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {category === 'Other' && (
                  <input
                    value={otherCategory}
                    onChange={(e) => setOtherCategory(e.target.value)}
                    placeholder="Enter custom category name"
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Price / Label</label>
                <input
                  value={priceLabel}
                  onChange={(e) => setPriceLabel(e.target.value)}
                  placeholder="e.g. Free / Online"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Pop Icon Image Upload */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">Pop Icon Image Upload</span>
                {customIconImage && (
                  <button
                    type="button"
                    onClick={() => setCustomIconImage('')}
                    className="text-[11px] font-bold text-[#E11D2E] hover:underline"
                  >
                    Remove Image
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3">
                <div className="h-14 w-14 rounded-2xl bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                  {customIconImage ? (
                    <img src={customIconImage} alt="Icon preview" className="h-full w-full object-cover" />
                  ) : (
                    renderServiceIcon(iconKey)
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#0044CC] px-3 py-2 text-xs font-bold text-white cursor-pointer hover:bg-[#003399]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{customIconImage ? 'Change Icon Image' : 'Upload Icon Image'}</span>
                    <input type="file" accept="image/*" onChange={handleIconUpload} className="hidden" />
                  </label>
                  <select
                    aria-label="Fallback icon preset"
                    value={iconKey}
                    onChange={(e) => setIconKey(e.target.value as AdminServiceCard['iconKey'])}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="landmark">Fallback: Govt Icon</option>
                    <option value="printer">Fallback: Printer Icon</option>
                    <option value="copy">Fallback: Photocopy Icon</option>
                    <option value="pdf">Fallback: PDF Icon</option>
                    <option value="scan">Fallback: Scan Icon</option>
                    <option value="layers">Fallback: Lamination Icon</option>
                    <option value="idcard">Fallback: ID Card Icon</option>
                    <option value="camera">Fallback: Camera Icon</option>
                    <option value="image">Fallback: Image Icon</option>
                    <option value="map">Fallback: Land Map Icon</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Multiple Service Name * Entries with Independent Click Options */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-900">
                  Services Inside This Pop Icon Dashboard ({subServices.length})
                </span>
                <button
                  type="button"
                  onClick={() => setSubServices((prev) => [...prev, makeEmptySubService()])}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#071A3D] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#0f2d63]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Service
                </button>
              </div>

              {subServices.map((sub, idx) => (
                <div
                  key={sub.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-[#0044CC]">
                      Service #{idx + 1}
                    </span>
                    {subServices.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setSubServices((prev) => prev.filter((x) => x.id !== sub.id))}
                        className="text-[11px] font-bold text-[#E11D2E] hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Service Name *
                    </label>
                    <input
                      value={sub.serviceName}
                      onChange={(e) => updateSubService(sub.id, { serviceName: e.target.value })}
                      required
                      placeholder="e.g. Scholarship Form Apply"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-bold text-slate-700 mb-1">
                      Service Click Option (Choose Mode) *
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => updateSubService(sub.id, { actionType: 'ai' as ServiceActionType })}
                        className={`flex items-start gap-2 rounded-lg border p-2.5 text-left text-xs ${
                          sub.actionType === 'ai'
                            ? 'border-[#d3121d] bg-rose-50 font-bold text-slate-900'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        <Sparkles className="h-4 w-4 shrink-0 text-[#d3121d] mt-0.5" />
                        <span>Auto AI (Prompt Mode)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSubService(sub.id, { actionType: 'link' as ServiceActionType })}
                        className={`flex items-start gap-2 rounded-lg border p-2.5 text-left text-xs ${
                          sub.actionType === 'link'
                            ? 'border-[#0044CC] bg-blue-50 font-bold text-slate-900'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        <Link2 className="h-4 w-4 shrink-0 text-[#0044CC] mt-0.5" />
                        <span>External Link (URL Mode)</span>
                      </button>
                    </div>
                  </div>

                  {sub.actionType === 'ai' ? (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        AI Prompt *
                      </label>
                      <textarea
                        rows={2}
                        value={sub.aiPrompt || ''}
                        onChange={(e) => updateSubService(sub.id, { aiPrompt: e.target.value })}
                        placeholder="Describe what the Auto AI tool should generate..."
                        className="w-full rounded-lg border border-rose-200 bg-white p-2 text-xs"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Target Link URL *
                      </label>
                      <input
                        value={sub.externalUrl || ''}
                        onChange={(e) => updateSubService(sub.id, { externalUrl: e.target.value })}
                        placeholder="https://example.gov.in/"
                        className="w-full rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-[#0044CC] py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#003399]"
            >
              Save Draft
            </button>
          </form>
        </div>
      )}

      {/* PREVIEW MODAL (Home Page Card + Pop List Preview) */}
      {previewSrv && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewSrv(null);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="bg-[#071A3D] px-5 py-3.5 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold">Home Page Preview: {previewSrv.name}</h3>
                <p className="text-[11px] text-slate-300">
                  {previewSrv.category} · {previewSrv.priceLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSrv(null)}
                aria-label="Close preview"
                className="rounded-full p-1 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="rounded-2xl border border-slate-200 p-4 flex items-center gap-4 bg-slate-50">
                <div className="h-14 w-14 rounded-full bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                  {previewSrv.customIconImage ? (
                    <img src={previewSrv.customIconImage} alt={previewSrv.name} className="h-full w-full object-cover" />
                  ) : (
                    renderServiceIcon(previewSrv.iconKey)
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-base font-extrabold text-slate-900">{previewSrv.name}</h4>
                    {previewSrv.highlightName && (
                      <span className="rounded bg-[#E11D2E] px-2 py-0.5 text-[10px] font-black uppercase text-white">
                        {previewSrv.highlightName}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    Clicking opens all {previewSrv.subServices?.length || 1} services in a pop modal.
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                {(previewSrv.subServices || []).map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs"
                  >
                    <span className="font-bold text-slate-900">{sub.serviceName}</span>
                    <span className="inline-flex items-center gap-1 font-bold text-[#0044CC]">
                      {sub.actionType === 'ai' ? (
                        <>
                          <Sparkles className="h-3.5 w-3.5 text-[#d3121d]" /> Auto AI
                        </>
                      ) : (
                        <>
                          <ExternalLink className="h-3.5 w-3.5" /> Direct Link
                        </>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
