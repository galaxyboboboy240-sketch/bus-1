import { useState } from 'react';
import { ISLAND_PATHS } from '../game/constants';

interface StartScreenProps {
  hasSavedGame: boolean;
  savedCompanyName?: string;
  onStartNew: (companyName: string) => void;
  onContinue: () => void;
}

export function StartScreen({
  hasSavedGame,
  savedCompanyName,
  onStartNew,
  onContinue,
}: StartScreenProps) {
  const [name, setName] = useState(savedCompanyName || 'PO Nusantara Jaya');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartNew(name.trim() || 'PO Nusantara Jaya');
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex flex-col justify-between px-6 py-8 lg:px-14 lg:py-10">
      {/* Header minimalis 1 baris */}
      <div className="flex items-center justify-between max-w-6xl w-full mx-auto">
        <div className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
          Nusantara Transit
        </div>
        <div className="text-xs text-slate-500">Simulasi Operasional AKAP</div>
      </div>

      {/* Konten Utama 2 Kolom Seimbang */}
      <main className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center my-10">
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <h1
              className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.12]"
              style={{ textWrap: 'balance' }}
            >
              Kelola armada bus antar kota lintas Nusantara.
            </h1>
            <p className="text-[15px] text-slate-600 leading-relaxed max-w-md">
              Bangun perusahaan otobus dari Jakarta menuju Sumatera, Bali, Kalimantan, dan
              Sulawesi. Atur tarif, tangani kejadian jalan raya langsung, dan tingkatkan mesin,
              tangki BBM, serta suspensi setiap unit.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 max-w-sm">
            <div>
              <label
                htmlFor="company-name"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Nama perusahaan otobus (PO)
              </label>
              <input
                id="company-name"
                type="text"
                maxLength={32}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: PO Nusantara Jaya"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-[#0369A1]"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-semibold bg-[#0369A1] text-white rounded-lg hover:bg-[#075985] transition-colors whitespace-nowrap"
              >
                {hasSavedGame ? 'Mulai PO Baru' : 'Mulai Operasi'}
              </button>
              {hasSavedGame && (
                <button
                  type="button"
                  onClick={onContinue}
                  className="px-5 py-2.5 text-sm font-semibold bg-white text-slate-900 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  Lanjutkan {savedCompanyName ? `(${savedCompanyName})` : ''}
                </button>
              )}
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 pt-2 border-t border-slate-200 max-w-sm tabular-nums">
            <span>66 kota Indonesia</span>
            <span aria-hidden="true">·</span>
            <span>7 wilayah pulau</span>
            <span aria-hidden="true">·</span>
            <span>Rute bebas gratis</span>
          </div>
        </div>

        {/* Visual Peta Nusantara + Foto Armada Nyata */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-2">
            <img
              src="/src/assets/images/bus_executive_hdd_studio_1798318900920.jpg"
              alt="Bus Eksekutif High Deck Nusantara Transit"
              referrerPolicy="no-referrer"
              className="w-full h-44 sm:h-48 object-cover block border-b sm:border-b-0 sm:border-r border-slate-200"
            />
            <img
              src="/src/assets/images/bus_double_decker_studio_1798318902173.jpg"
              alt="Bus Double Decker Nusantara Transit"
              referrerPolicy="no-referrer"
              className="w-full h-44 sm:h-48 object-cover block"
            />
          </div>

          <div className="bg-[#E6EEF5] border border-slate-200 rounded-xl p-4 sm:p-5">
            <svg
              viewBox="60 40 820 365"
              className="w-full h-auto block"
              aria-label="Pratinjau jaringan rute bus Nusantara"
            >
              <path d={ISLAND_PATHS.malukuPapuaContext} fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1" />
              <path d={ISLAND_PATHS.lombokNtt} fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
              <path d={ISLAND_PATHS.sumatera} fill="#FFFFFF" stroke="#B8C7D9" strokeWidth="1.2" />
              <path d={ISLAND_PATHS.jawa} fill="#FFFFFF" stroke="#B8C7D9" strokeWidth="1.2" />
              <path d={ISLAND_PATHS.bali} fill="#FFFFFF" stroke="#B8C7D9" strokeWidth="1.2" />
              <path d={ISLAND_PATHS.kalimantan} fill="#FFFFFF" stroke="#B8C7D9" strokeWidth="1.2" />
              <path d={ISLAND_PATHS.sulawesi} fill="#FFFFFF" stroke="#B8C7D9" strokeWidth="1.2" />

              {/* Jalur koridor preview */}
              <path
                d="M 146 104 L 184 204 L 266 244 L 292 294 L 332 318 L 422 332 L 496 338 L 544 352 L 582 358"
                fill="none"
                stroke="#0369A1"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.85"
              />
              <path
                d="M 332 318 L 374 176 L 538 196 L 612 274 L 626 178 L 726 112"
                fill="none"
                stroke="#0369A1"
                strokeWidth="1.6"
                strokeDasharray="4 4"
                opacity="0.7"
              />

              {[
                [146, 104, 'Medan'],
                [266, 244, 'Palembang'],
                [332, 318, 'Jakarta'],
                [422, 332, 'Semarang'],
                [496, 338, 'Surabaya'],
                [582, 358, 'Denpasar'],
                [374, 176, 'Pontianak'],
                [538, 196, 'Balikpapan'],
                [612, 274, 'Makassar'],
                [726, 112, 'Manado'],
              ].map(([x, y, label]) => (
                <g key={String(label)}>
                  <circle cx={Number(x)} cy={Number(y)} r="4" fill="#FFFFFF" stroke="#0369A1" strokeWidth="2" />
                  <text
                    x={Number(x)}
                    y={Number(y) - 9}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="600"
                    fill="#0F172A"
                    style={{ paintOrder: 'stroke', stroke: '#FFFFFF', strokeWidth: 2.5 }}
                  >
                    {label}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </div>
      </main>

      {/* Footer sederhana */}
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between text-xs text-slate-500 border-t border-slate-200 pt-4">
        <span>Progres tersimpan otomatis di peramban Anda.</span>
        <span className="tabular-nums">Modal awal Rp 4.000.000.000 · Harga bus realistis OTR</span>
      </div>
    </div>
  );
}
