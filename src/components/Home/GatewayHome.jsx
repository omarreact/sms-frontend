import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  GraduationCap,
  School,
  Landmark,
  ArrowRight,
  Check,
  Plus,
  X,
  Building2,
} from "lucide-react";
import {
  PORTAL_DEFINITIONS,
  getPortalByTenantId,
} from "../../utils/portalConfig";
import { useERPStore } from "../../contexts/ERPStoreContext";
import { useUI } from "../../contexts/UIContext";
import { t } from "../../utils/i18n";

const PORTAL_ICONS = {
  university: GraduationCap,
  school: School,
  college: Landmark,
};

const BUILTIN_IDS = new Set(["dmu", "gmhs", "umsc"]);

const BD_BOARDS = [
  "Dhaka Education Board (NCTB)",
  "Rajshahi Education Board (NCTB)",
  "Chattogram Education Board (NCTB)",
  "Cumilla Education Board (NCTB)",
  "Jashore Education Board (NCTB)",
  "Sylhet Education Board (NCTB)",
  "Barishal Education Board (NCTB)",
  "Dinajpur Education Board (NCTB)",
  "Mymensingh Education Board (NCTB)",
  "Bangladesh Madrasah Education Board",
  "Bangladesh Technical Education Board",
  "National University (NU Bangladesh)",
  "University Grants Commission (UGC Bangladesh)",
];

const GatewayHome = () => {
  const navigate = useNavigate();
  const { allTenants = [], switchTenant, createCustomInstitution } = useERPStore();
  const { language, setLanguage, addToast } = useUI();

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [instForm, setInstForm] = useState({
    name: "",
    bengaliName: "",
    shortCode: "",
    eiin: "",
    mode: "School",
    boardOrAuthority: "Dhaka Education Board (NCTB)",
    activeTerm: "Annual Session 2026",
    campusAddress: "",
    districtUpazila: "",
    departments: "Class 6, Class 7, Class 8, Class 9, Class 10",
    adminName: "",
  });

  const customPortals = useMemo(() => {
    return allTenants
      .filter((item) => !BUILTIN_IDS.has(item.id))
      .map((item) => getPortalByTenantId(item.id, allTenants));
  }, [allTenants]);

  const handleLaunchPortal = (portal) => {
    switchTenant(portal.tenantId);
    navigate(portal.route);
  };

  const handleModePreset = (mode) => {
    const presets = {
      School: {
        boardOrAuthority: "Dhaka Education Board (NCTB)",
        activeTerm: "Annual Session 2026",
        departments: "Class 6, Class 7, Class 8, Class 9, Class 10",
      },
      College: {
        boardOrAuthority: "Board of Intermediate & Secondary Education (NCTB)",
        activeTerm: "HSC Academic Year 2025–2026",
        departments: "Science, Business Studies, Humanities",
      },
      University: {
        boardOrAuthority: "University Grants Commission (UGC Bangladesh)",
        activeTerm: "Spring 2026",
        departments: "CSE, EEE, BBA, English",
      },
    };
    setInstForm((prev) => ({ ...prev, mode, ...(presets[mode] || {}) }));
  };

  const handleCreateInstitution = async (e) => {
    e.preventDefault();
    if (!instForm.name.trim()) return;
    setCreating(true);
    try {
      const created = await createCustomInstitution(instForm);
      setCreateModalOpen(false);
      addToast({
        title: "Institution Workspace Provisioned",
        description: `${created.name} (${created.shortCode}) ready for operations.`,
        variant: "success",
      });
      navigate(`/portal/${created.id}`);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-slate-50 text-slate-900 flex flex-col"
      data-testid="gateway-home"
    >
      {/* Minimal Top Header */}
      <header className="h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-2xs">
            <svg
              viewBox="0 0 24 24"
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3 2 8l10 5 10-5-10-5Z" />
              <path d="M6 10.5V16c0 1.8 2.7 3 6 3s6-1.2 6-3v-5.5" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 tracking-tight truncate">
              {t(language, "home.brand")}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {language === "bn"
                ? "মাল্টি-টেন্যান্ট শিক্ষা ব্যবস্থাপনা পোর্টাল"
                : "Multi-Tenant Bangladesh Education ERP"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            data-testid="create-institution-btn"
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {language === "bn" ? "নতুন প্রতিষ্ঠান যোগ করুন" : "New Institution"}
            </span>
            <span className="sm:hidden">New</span>
          </button>

          {/* Bilingual EN | বাং Segmented Toggle */}
          <div
            className="inline-flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5 shrink-0"
            role="group"
            aria-label="Language toggle"
          >
            <button
              type="button"
              data-testid="home-lang-en"
              onClick={() => setLanguage("en")}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                language === "en"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              data-testid="home-lang-bn"
              onClick={() => setLanguage("bn")}
              className={`px-2.5 py-1 text-xs font-semibold font-bn rounded-md transition-colors cursor-pointer ${
                language === "bn"
                  ? "bg-white text-teal-800 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              বাং
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered Gateway Selector */}
      <main className="flex-1 flex flex-col justify-center max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-2.5">
          <h1
            className={`text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 ${
              language === "bn" ? "font-bn leading-snug" : ""
            }`}
          >
            {t(language, "home.headline")}
          </h1>
          <p
            className={`text-sm sm:text-base text-slate-600 leading-relaxed ${
              language === "bn" ? "font-bn" : ""
            }`}
          >
            {t(language, "home.subtitle")}
          </p>
        </div>

        {/* 3 Side-by-Side Portal Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {PORTAL_DEFINITIONS.map((portal) => {
            const Icon = PORTAL_ICONS[portal.slug] || GraduationCap;
            const copy = portal[language] || portal.en;

            return (
              <button
                key={portal.slug}
                type="button"
                data-testid={`portal-card-${portal.slug}`}
                onClick={() => handleLaunchPortal(portal)}
                style={{
                  "--card-accent": portal.accentHex,
                  "--card-tint": portal.tintBg,
                  "--card-border-soft": portal.borderSoft,
                }}
                className="group relative text-left bg-white border border-slate-200 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.05)] hover:shadow-lg hover:-translate-y-1 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-900 transition-all duration-200 overflow-hidden flex flex-col justify-between cursor-pointer"
              >
                <div
                  className="h-1.5 w-full shrink-0"
                  style={{ backgroundColor: portal.accentHex }}
                />

                <div className="p-6 flex-1 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2.5">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                        style={{
                          backgroundColor: portal.tintBg,
                          borderColor: portal.borderSoft,
                          color: portal.accentHex,
                        }}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-md text-[10.5px] font-semibold border leading-tight ${
                          language === "bn" ? "font-bn" : "font-mono tabular-nums whitespace-nowrap"
                        }`}
                        style={{
                          backgroundColor: portal.tintBg,
                          borderColor: portal.borderSoft,
                          color: portal.accentHex,
                        }}
                      >
                        {copy.badge}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h2
                        className={`text-lg font-bold text-slate-900 tracking-tight ${
                          language === "bn" ? "font-bn" : ""
                        }`}
                      >
                        {copy.title}
                      </h2>
                      <p
                        className={`text-xs font-medium text-slate-500 ${
                          language === "bn" ? "font-bn" : ""
                        }`}
                      >
                        {copy.institutionName}
                      </p>
                    </div>

                    <ul className="space-y-2.5 pt-1">
                      {copy.highlights.map((item) => (
                        <li
                          key={item}
                          className={`flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed ${
                            language === "bn" ? "font-bn" : ""
                          }`}
                        >
                          <Check
                            className="w-4 h-4 shrink-0 mt-0.5"
                            style={{ color: portal.accentHex }}
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-slate-100">
                    <span
                      className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-white transition-opacity group-hover:opacity-95 ${
                        language === "bn" ? "font-bn" : ""
                      }`}
                      style={{ backgroundColor: portal.accentHex }}
                    >
                      <span>{copy.cta}</span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Onboarded Institutions */}
        {customPortals.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {language === "bn"
                ? "কাস্টম নিবন্ধিত প্রতিষ্ঠানসমূহ"
                : "Your Onboarded Institutions"}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {customPortals.map((portal) => {
                const copy = portal[language] || portal.en;
                return (
                  <button
                    key={portal.tenantId}
                    type="button"
                    data-testid={`custom-portal-${portal.tenantId}`}
                    onClick={() => handleLaunchPortal(portal)}
                    className="text-left p-4 bg-white border border-slate-200 hover:border-slate-300 rounded-xl shadow-2xs flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 text-white font-bold text-xs"
                        style={{ backgroundColor: portal.accentHex }}
                      >
                        <Building2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {copy.institutionName}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {portal.mode} · {copy.badge}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Create New Institution Modal */}
      {createModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Create New Institution"
        >
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden animate-fade-up">
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Onboard New Bangladeshi Institution
                </h3>
                <p className="text-[11px] text-slate-500">
                  Provisions isolated tenant workspace with UGC 4.00 or NCTB 5.00 grading
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                aria-label="Close institution onboarding modal"
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateInstitution} className="p-5 space-y-3.5">
              <div className="grid grid-cols-3 gap-2">
                {["School", "College", "University"].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleModePreset(m)}
                    className={`py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                      instForm.mode === m
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Institution Name
                  </label>
                  <input
                    type="text"
                    value={instForm.name}
                    onChange={(e) =>
                      setInstForm({ ...instForm, name: e.target.value })
                    }
                    placeholder="e.g. Rajshahi Ideal School"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Short Code
                  </label>
                  <input
                    type="text"
                    value={instForm.shortCode}
                    onChange={(e) =>
                      setInstForm({ ...instForm, shortCode: e.target.value })
                    }
                    placeholder="RIS"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    EIIN Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={instForm.eiin}
                    onChange={(e) =>
                      setInstForm({ ...instForm, eiin: e.target.value })
                    }
                    placeholder="108452"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Active Academic Term
                  </label>
                  <input
                    type="text"
                    value={instForm.activeTerm}
                    onChange={(e) =>
                      setInstForm({ ...instForm, activeTerm: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Board / UGC Affiliation
                  </label>
                  <select
                    value={instForm.boardOrAuthority}
                    onChange={(e) =>
                      setInstForm({ ...instForm, boardOrAuthority: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {BD_BOARDS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    District / Upazila
                  </label>
                  <input
                    type="text"
                    value={instForm.districtUpazila}
                    onChange={(e) =>
                      setInstForm({ ...instForm, districtUpazila: e.target.value })
                    }
                    placeholder="e.g. Rajshahi Sadar, Rajshahi"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Classes / Academic Groups / Departments (comma-separated)
                </label>
                <input
                  type="text"
                  value={instForm.departments}
                  onChange={(e) =>
                    setInstForm({ ...instForm, departments: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Campus Address
                  </label>
                  <input
                    type="text"
                    value={instForm.campusAddress}
                    onChange={(e) =>
                      setInstForm({ ...instForm, campusAddress: e.target.value })
                    }
                    placeholder="Dhaka, Bangladesh"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Principal / Admin Name
                  </label>
                  <input
                    type="text"
                    value={instForm.adminName}
                    onChange={(e) =>
                      setInstForm({ ...instForm, adminName: e.target.value })
                    }
                    placeholder="Prof. Habibur Rahman"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  data-testid="submit-create-institution"
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {creating ? "Provisioning..." : "Create & Launch Portal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GatewayHome;
