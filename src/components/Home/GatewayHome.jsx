import React from "react";
import { useNavigate } from "react-router-dom";
import {
  GraduationCap,
  School,
  Landmark,
  ArrowRight,
  Check,
} from "lucide-react";
import { PORTAL_DEFINITIONS } from "../../utils/portalConfig";
import { useERPStore } from "../../contexts/ERPStoreContext";
import { useUI } from "../../contexts/UIContext";
import { t } from "../../utils/i18n";

const PORTAL_ICONS = {
  university: GraduationCap,
  school: School,
  college: Landmark,
};

const GatewayHome = () => {
  const navigate = useNavigate();
  const { switchTenant } = useERPStore();
  const { language, setLanguage } = useUI();

  const handleLaunchPortal = (portal) => {
    switchTenant(portal.tenantId);
    navigate(portal.route);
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
      </header>

      {/* Main Centered Gateway Selector */}
      <main className="flex-1 flex flex-col justify-center max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <div className="text-center max-w-2xl mx-auto space-y-2.5 mb-10">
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
                {/* Institutional Top Accent Bar */}
                <div
                  className="h-1.5 w-full shrink-0"
                  style={{ backgroundColor: portal.accentHex }}
                />

                <div className="p-6 flex-1 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    {/* Icon & Regulatory Badge */}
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

                    {/* Title & Active Institution */}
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

                    {/* 3 Concise Highlights */}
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

                  {/* Primary CTA */}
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
      </main>
    </div>
  );
};

export default GatewayHome;
