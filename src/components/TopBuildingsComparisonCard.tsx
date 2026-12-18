import React from 'react';
import { Award } from 'lucide-react';
import { ScoredCampusSite } from '../types/gis';

interface TopBuildingsComparisonCardProps {
  sites: ScoredCampusSite[];
  selectedSiteId: string | null;
  onSelectSite: (siteId: string) => void;
}

function getShortSuitabilityLabel(site: ScoredCampusSite): string {
  if (site.weighteClass === 4) return 'عالية جداً';
  if (site.weighteClass === 3) return 'عالية';
  if (site.weighteClass === 2) return 'متوسطة';
  return 'منخفضة';
}

export const TopBuildingsComparisonCard: React.FC<TopBuildingsComparisonCardProps> = ({
  sites,
  selectedSiteId,
  onSelectSite,
}) => {
  if (sites.length === 0) return null;

  const swMapsCount = sites.filter((s) => s.sourceType === 'sw_maps').length;
  const gisCount = sites.length - swMapsCount;

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Award className="w-4 h-4 text-amber-600 shrink-0 mt-1" />
          <div>
            <h2 className="text-base font-bold text-slate-900">
              أعلى المواقع والمباني أولوية وكفاءة للطاقة الشمسية بجامعة قنا
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              مقارنة المواقع المرصودة ميدانياً عبر SW Maps والمواقع المقترحة من التحليل المكاني (GIS) داخل حدود الحرم الجامعي
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold whitespace-nowrap">
          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
            {swMapsCount} رصد ميداني (SW Maps)
          </span>
          <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
            {gisCount} مقترح (GIS)
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-right border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
              <th className="py-3 px-4 whitespace-nowrap">ترتيب الأولوية</th>
              <th className="py-3 px-4 whitespace-nowrap">اسم الموقع / المبنى ومصدر الرصد</th>
              <th className="py-3 px-4 whitespace-nowrap text-left">الإحداثيات (WGS84 / UTM 36N)</th>
              <th className="py-3 px-4 whitespace-nowrap text-left">المساحة المتاحة للألواح (م²)</th>
              <th className="py-3 px-4 whitespace-nowrap">درجة الملاءمة المكانية</th>
              <th className="py-3 px-4 whitespace-nowrap text-left">الإنتاج السنوي المتوقع (kWh)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {sites.map((site, idx) => {
              const priorityRank = idx + 1;
              const isTopRank = priorityRank === 1;
              const isSelected = site.id === selectedSiteId;
              const isSwMaps = site.sourceType === 'sw_maps';
              const annualKwh = Math.round(site.annualOutputMwh * 1000);
              const suitabilityLabel = getShortSuitabilityLabel(site);

              return (
                <tr
                  key={site.id}
                  onClick={() => onSelectSite(site.id)}
                  className={`transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-amber-50/70'
                      : isTopRank
                      ? 'bg-emerald-50/50 hover:bg-emerald-50/80'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="py-3 px-4 whitespace-nowrap font-mono-tabular font-bold text-slate-900">
                    #{priorityRank}
                  </td>
                  <td className="py-3 px-4 min-w-[270px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{site.name}</span>
                      {isTopRank && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-bold">
                          <Award className="w-3 h-3" />
                          <span>الأفضل للمحطة · الاختيار الأول</span>
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                          isSwMaps
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-sky-50 text-sky-800 border-sky-200'
                        }`}
                      >
                        {isSwMaps
                          ? 'رصد ميداني (SW Maps)'
                          : 'موقع مقترح من التحليل المكاني (GIS)'}
                      </span>
                      <span className="font-mono-tabular text-slate-500">{site.code}</span>
                    </div>
                    {isTopRank && site.recommendationReason && (
                      <p className="mt-1 text-[10.5px] text-emerald-900 leading-relaxed max-w-md">
                        {site.recommendationReason}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-[11px] text-slate-700 text-left whitespace-nowrap">
                    <div>
                      {site.lat.toFixed(6)}° N, {site.lng.toFixed(6)}° E
                    </div>
                    <div className="text-slate-500">
                      {site.utmX.toFixed(2)} E, {site.utmY.toFixed(2)} N
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono-tabular font-medium text-slate-800 text-left whitespace-nowrap">
                    {site.usableAreaSqm.toLocaleString('en-US')} م²
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`font-semibold ${
                        site.weighteClass === 4
                          ? 'text-emerald-700'
                          : site.weighteClass === 3
                          ? 'text-sky-700'
                          : site.weighteClass === 2
                          ? 'text-amber-700'
                          : 'text-red-700'
                      }`}
                    >
                      {suitabilityLabel}
                    </span>
                    <span className="text-slate-400 mx-1.5" aria-hidden="true">·</span>
                    <span className="font-mono-tabular text-slate-600">
                      {site.suitabilityScore}/100
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono-tabular font-bold text-emerald-700 text-left whitespace-nowrap">
                    {annualKwh.toLocaleString('en-US')} kWh
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
