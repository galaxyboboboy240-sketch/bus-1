import { useMemo, useState } from 'react';
import {
  Bus as BusIcon,
  Check,
  Droplets,
  Eye,
  Fuel,
  Gauge,
  Search,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  Volume2,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  ACCESSORY_PRICES,
  BUS_TIER_LABELS,
  BUS_WASH_COST,
  CHASSIS_ORDER,
  CHASSIS_SPECS,
  DRIVING_STYLE_META,
  ENGINE_TIERS,
  FUEL_TANK_TIERS,
  LIVERY_PRESETS,
  RIM_PRESETS,
  SUSPENSION_TIERS,
} from '../game/constants';
import { playBasuriHorn, playBusHorn } from '../game/audio';
import {
  computeBusStats,
  formatDriveDuration,
  formatRupiah,
  getAllRoutes,
  getRouteLabel,
  getServicePartCost,
  getStaminaStatus,
} from '../game/engine';
import { Bus, BusTier, ChassisId, DrivingStyle, GameStateSnapshot, ServicePart } from '../game/types';
import { BusSchematicSvg } from './BusSchematicSvg';
import type { TutorialStepId } from './StarterTutorial';

export type AccessoryKind = 'strobo' | 'wingSpoiler' | 'uprightExhaust' | 'basuriHorn';

interface FleetWorkshopViewProps {
  state: GameStateSnapshot;
  selectedBusId: string | null;
  onSelectBus: (busId: string) => void;
  onWatchBus: (busId: string) => void;
  onUpgradeBus: (busId: string, kind: 'engine' | 'fuelTank' | 'suspension') => void;
  onServiceBus: (busId: string, part?: ServicePart) => void;
  onChangeDrivingStyle: (busId: string, style: DrivingStyle) => void;
  onRefuelBus: (busId: string) => void;
  onWashBus: (busId: string) => void;
  onUpdateLivery: (busId: string, baseColor: string, stripeColor: string) => void;
  onUpdateRimColor: (busId: string, rimColor: string) => void;
  onBuyAccessory: (busId: string, kind: AccessoryKind) => void;
  onRenameBus: (busId: string, name: string, hullNumber: string) => void;
  onAssignRoute: (busId: string, routeId: string | null) => void;
  onAssignDriver: (busId: string, driverId: string | null) => void;
  onHireDriver: (driverId: string) => void;
  onBuyBus: (chassisId: ChassisId, liveryColor: string, liveryStripe: string) => void;
  subTab?: 'bengkel' | 'kru' | 'dealer';
  onSubTabChange?: (tab: 'bengkel' | 'kru' | 'dealer') => void;
  tutorialStep?: TutorialStepId | null;
}

export function FleetWorkshopView({
  state,
  selectedBusId,
  onSelectBus,
  onWatchBus,
  onUpgradeBus,
  onServiceBus,
  onChangeDrivingStyle,
  onRefuelBus,
  onWashBus,
  onUpdateLivery,
  onUpdateRimColor,
  onBuyAccessory,
  onRenameBus,
  onAssignRoute,
  onAssignDriver,
  onHireDriver,
  onBuyBus,
  subTab: controlledSubTab,
  onSubTabChange,
  tutorialStep = null,
}: FleetWorkshopViewProps) {
  const [internalSubTab, setInternalSubTab] = useState<'bengkel' | 'kru' | 'dealer'>(
    state.buses.length === 0 ? 'dealer' : 'bengkel'
  );
  const subTab = controlledSubTab ?? internalSubTab;
  const setSubTab = (next: 'bengkel' | 'kru' | 'dealer') => {
    if (onSubTabChange) onSubTabChange(next);
    else setInternalSubTab(next);
  };
  const [highlightPart, setHighlightPart] = useState<'engine' | 'fuelTank' | 'suspension' | null>(
    null
  );
  const [dealerLiveryIdx, setDealerLiveryIdx] = useState(0);
  const [dealerTier, setDealerTier] = useState<'semua' | BusTier>('semua');
  const [dealerQuery, setDealerQuery] = useState('');
  const [dealerSort, setDealerSort] = useState<'harga_asc' | 'harga_desc' | 'kursi' | 'nyaman'>(
    'harga_asc'
  );
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const tierCounts = useMemo(() => {
    const counts: Record<'semua' | BusTier, number> = {
      semua: CHASSIS_ORDER.length,
      ekonomi: 0,
      menengah: 0,
      eksekutif: 0,
    };
    for (const id of CHASSIS_ORDER) {
      counts[CHASSIS_SPECS[id].tier] += 1;
    }
    return counts;
  }, []);

  const filteredDealerChassis = useMemo(() => {
    const q = dealerQuery.trim().toLowerCase();
    const list = CHASSIS_ORDER.filter((id) => {
      const spec = CHASSIS_SPECS[id];
      if (dealerTier !== 'semua' && spec.tier !== dealerTier) return false;
      if (!q) return true;
      return (
        spec.name.toLowerCase().includes(q) ||
        spec.shortLabel.toLowerCase().includes(q) ||
        spec.description.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      const sa = CHASSIS_SPECS[a];
      const sb = CHASSIS_SPECS[b];
      if (dealerSort === 'harga_asc') return sa.purchasePrice - sb.purchasePrice;
      if (dealerSort === 'harga_desc') return sb.purchasePrice - sa.purchasePrice;
      if (dealerSort === 'kursi') return sb.seats - sa.seats;
      return sb.baseComfort - sa.baseComfort;
    });
  }, [dealerTier, dealerQuery, dealerSort]);

  const activeBus: Bus | undefined = useMemo(() => {
    return state.buses.find((b) => b.id === selectedBusId) ?? state.buses[0];
  }, [state.buses, selectedBusId]);

  const unlockedRoutes = useMemo(
    () => getAllRoutes(state.customRoutes),
    [state.customRoutes]
  );

  const selectedDealerLivery = LIVERY_PRESETS[dealerLiveryIdx] ?? LIVERY_PRESETS[0];

  return (
    <div className="space-y-5">
      {/* Sub-Header & Segmented Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Armada & Bengkel</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Tingkatkan mesin, tangki BBM, dan suspensi untuk performa lebih baik di setiap medan.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('bengkel')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              subTab === 'bengkel'
                ? 'bg-white text-slate-900 shadow-xs'
                : tutorialStep === 'assign-driver'
                ? 'bg-[#0369A1] text-white animate-guide-ring'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Garasi &amp; Upgrade ({state.buses.length})</span>
            {tutorialStep === 'assign-driver' && subTab !== 'bengkel' && (
              <span className="text-[10px] font-bold">← Klik</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('kru')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              subTab === 'kru'
                ? 'bg-white text-slate-900 shadow-xs'
                : tutorialStep === 'hire-driver'
                ? 'bg-[#0369A1] text-white animate-guide-ring'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Sopir &amp; Kru ({state.drivers.length})</span>
            {tutorialStep === 'hire-driver' && subTab !== 'kru' && (
              <span className="text-[10px] font-bold">← Klik</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('dealer')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              subTab === 'dealer'
                ? 'bg-white text-slate-900 shadow-xs'
                : tutorialStep === 'buy-bus'
                ? 'bg-[#0369A1] text-white animate-guide-ring'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Dealer Armada Baru</span>
            {tutorialStep === 'buy-bus' && subTab !== 'dealer' && (
              <span className="text-[10px] font-bold">← Klik</span>
            )}
          </button>
        </div>
      </div>

      {subTab === 'bengkel' ? (
        state.buses.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-[#E0F2FE] text-[#0369A1] flex items-center justify-center mx-auto">
              <BusIcon className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Garasi Masih Kosong</h3>
            <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
              Anda memiliki modal awal <strong className="font-mono text-slate-900">{formatRupiah(state.cash)}</strong>.
              Beli unit bus pertama Anda di Dealer Armada Baru, lalu rekrut sopir di tab Sopir &amp; Kru.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSubTab('dealer')}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985]"
              >
                Buka Dealer Armada Baru
              </button>
              <button
                type="button"
                onClick={() => setSubTab('kru')}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Lihat Bursa Sopir
              </button>
            </div>
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Daftar Armada (Kiri) */}
          <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900">Daftar Unit</span>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {state.buses.length} unit
              </span>
            </div>
            <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
              {state.buses.map((bus) => {
                const isSelected = activeBus?.id === bus.id;
                return (
                  <button
                    key={bus.id}
                    type="button"
                    onClick={() => onSelectBus(bus.id)}
                    className={`w-full text-left px-4 py-3 transition-colors ${
                      isSelected ? 'bg-[#E0F2FE]/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <svg viewBox="0 0 46 22" className="w-10 h-5 shrink-0" aria-hidden="true">
                        <rect x="1" y="2" width="44" height="15" rx="3" fill="#FFFFFF" stroke="#475569" strokeWidth="1" />
                        <rect x="1.5" y="10.5" width="43" height="6.5" rx="1.5" fill={bus.liveryColor} />
                        <rect x="1.5" y="9" width="43" height="2" fill={bus.liveryStripe} />
                        <rect x="4" y="4" width="32" height="5" rx="1" fill="#1E293B" />
                        <rect x="38" y="4" width="5.5" height="6" rx="1" fill="#0F172A" />
                        <circle cx="11" cy="17.5" r="3" fill="#0F172A" />
                        <circle cx="35" cy="17.5" r="3" fill="#0F172A" />
                      </svg>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-slate-900">
                            {bus.hullNumber}
                          </span>
                          <span className="text-xs text-slate-700 truncate">{bus.name}</span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 text-[10.5px] text-slate-500 tabular-nums">
                          <span>{CHASSIS_SPECS[bus.chassisId].shortLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span>Kond. {Math.round(bus.condition)}%</span>
                        </div>
                        {(() => {
                          const drv = bus.driverId
                            ? state.drivers.find((d) => d.id === bus.driverId)
                            : undefined;
                          if (!drv) return null;
                          const st = getStaminaStatus(drv.stamina);
                          return (
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className="text-[10px] text-slate-500 shrink-0">Stamina</span>
                              <div className="flex-1 h-1 bg-slate-200 rounded-full overflow-hidden">
                                <div
                                  className={`h-full transition-all ${st.barClass}`}
                                  style={{ width: `${Math.min(100, Math.round(drv.stamina))}%` }}
                                />
                              </div>
                              <span className={`font-mono text-[10px] font-semibold tabular-nums ${st.textClass}`}>
                                {Math.round(drv.stamina)}%
                              </span>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Panel Kustomisasi Teknis (Kanan) */}
          {activeBus && (
            <div className="lg:col-span-9 space-y-5">
              {(() => {
                const stats = computeBusStats(activeBus);
                const fuelPct = Math.round((activeBus.fuelLiters / stats.tankCapacityLiters) * 100);
                const condPct = Math.round(activeBus.condition);
                const engineNext =
                  activeBus.upgrades.engine < 5 ? ENGINE_TIERS[activeBus.upgrades.engine] : null;
                const tankNext =
                  activeBus.upgrades.fuelTank < 5
                    ? FUEL_TANK_TIERS[activeBus.upgrades.fuelTank]
                    : null;
                const suspNext =
                  activeBus.upgrades.suspension < 5
                    ? SUSPENSION_TIERS[activeBus.upgrades.suspension]
                    : null;

                const serviceCost = getServicePartCost(activeBus, 'all');
                const refuelNeeded = Math.max(0, stats.tankCapacityLiters - activeBus.fuelLiters);
                const refuelCost = Math.round(refuelNeeded * state.dieselPricePerLiter);

                const upgradeCards = [
                  {
                    kind: 'engine' as const,
                    title: 'Mesin & Transmisi',
                    icon: Zap,
                    level: activeBus.upgrades.engine,
                    currentTier: ENGINE_TIERS[activeBus.upgrades.engine - 1],
                    nextTier: engineNext,
                    metricLabel: 'Kecepatan jelajah',
                    metricValue: `${stats.maxSpeedKmh} km/j`,
                    nextPreview: engineNext
                      ? `${computeBusStats({
                          ...activeBus,
                          upgrades: { ...activeBus.upgrades, engine: activeBus.upgrades.engine + 1 },
                        }).maxSpeedKmh} km/j`
                      : null,
                    subNote: 'Meningkatkan akselerasi tanjakan & ketepatan waktu.',
                  },
                  {
                    kind: 'fuelTank' as const,
                    title: 'Tangki BBM & Efisiensi',
                    icon: Fuel,
                    level: activeBus.upgrades.fuelTank,
                    currentTier: FUEL_TANK_TIERS[activeBus.upgrades.fuelTank - 1],
                    nextTier: tankNext,
                    metricLabel: 'Kapasitas · Jarak aman',
                    metricValue: `${stats.tankCapacityLiters} L · ${stats.maxRangeKm} km`,
                    nextPreview: tankNext
                      ? `${
                          computeBusStats({
                            ...activeBus,
                            upgrades: {
                              ...activeBus.upgrades,
                              fuelTank: activeBus.upgrades.fuelTank + 1,
                            },
                          }).tankCapacityLiters
                        } L · ${
                          computeBusStats({
                            ...activeBus,
                            upgrades: {
                              ...activeBus.upgrades,
                              fuelTank: activeBus.upgrades.fuelTank + 1,
                            },
                          }).maxRangeKm
                        } km`
                      : null,
                    subNote: `Konsumsi aktual: ${stats.fuelPerKm.toFixed(2)} L/km solar.`,
                  },
                  {
                    kind: 'suspension' as const,
                    title: 'Suspensi & Kaki-Kaki',
                    icon: ShieldCheck,
                    level: activeBus.upgrades.suspension,
                    currentTier: SUSPENSION_TIERS[activeBus.upgrades.suspension - 1],
                    nextTier: suspNext,
                    metricLabel: 'Kenyamanan · Keausan',
                    metricValue: `${stats.comfort}/100 · -${Math.round((1 - stats.wearResistance) * 100)}%`,
                    nextPreview: suspNext
                      ? (() => {
                          const nx = computeBusStats({
                            ...activeBus,
                            upgrades: {
                              ...activeBus.upgrades,
                              suspension: activeBus.upgrades.suspension + 1,
                            },
                          });
                          return `${nx.comfort}/100 · -${Math.round((1 - nx.wearResistance) * 100)}%`;
                        })()
                      : null,
                    subNote: 'Meredam keausan di lintas pegunungan Sumatera & Sulawesi.',
                  },
                ];

                return (
                  <>
                    {/* Kartu Skema Bus & Aksi Dasar */}
                    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="text-xs font-mono text-slate-500">
                            {activeBus.hullNumber} · {CHASSIS_SPECS[activeBus.chassisId].name}
                          </div>
                          <h3 className="text-lg font-bold text-slate-900">{activeBus.name}</h3>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onWatchBus(activeBus.id)}
                            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985] whitespace-nowrap flex items-center gap-1.5"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Lihat di Jalan
                          </button>
                          <button
                            type="button"
                            disabled={refuelNeeded < 5 || state.cash < refuelCost}
                            onClick={() => onRefuelBus(activeBus.id)}
                            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 text-slate-800 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            Isi Solar ({formatRupiah(refuelCost, true)})
                          </button>
                          <button
                            type="button"
                            disabled={activeBus.cleanliness >= 96 || state.cash < BUS_WASH_COST}
                            onClick={() => onWashBus(activeBus.id)}
                            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 text-slate-800 hover:bg-[#E0F2FE] hover:border-[#0369A1] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap flex items-center gap-1.5"
                          >
                            <Droplets className="w-3.5 h-3.5 text-[#0284C7]" />
                            Cuci ({formatRupiah(BUS_WASH_COST, true)})
                          </button>
                          <button
                            type="button"
                            disabled={
                              condPct >= 97 ||
                              activeBus.status === 'perbaikan' ||
                              state.cash < serviceCost
                            }
                            onClick={() => onServiceBus(activeBus.id)}
                            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap flex items-center gap-1.5"
                          >
                            <Wrench className="w-3.5 h-3.5" />
                            Servis ({formatRupiah(serviceCost, true)})
                          </button>
                        </div>
                      </div>

                      {/* Foto Studio Bus Asli + Skema Teknis Upgrade */}
                      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch">
                        <div className="xl:col-span-5 rounded-lg overflow-hidden border border-slate-200 bg-[#F4F6F9] flex flex-col">
                          <img
                            src={CHASSIS_SPECS[activeBus.chassisId].imageUrl}
                            alt={CHASSIS_SPECS[activeBus.chassisId].name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full min-h-[160px] object-cover block flex-1"
                          />
                          <div
                            className="h-2 w-full"
                            style={{
                              background: `linear-gradient(90deg, ${activeBus.liveryColor} 65%, ${activeBus.liveryStripe} 65%)`,
                            }}
                          />
                        </div>
                        <div className="xl:col-span-7 flex items-center">
                          <BusSchematicSvg
                            chassisId={activeBus.chassisId}
                            liveryColor={activeBus.liveryColor}
                            liveryStripe={activeBus.liveryStripe}
                            hullNumber={activeBus.hullNumber}
                            upgrades={activeBus.upgrades}
                            highlightPart={highlightPart}
                          />
                        </div>
                      </div>

                      {/* Strip Spesifikasi Real-Time */}
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-3 border-t border-slate-100 text-xs tabular-nums">
                        <div>
                          <div className="text-slate-500">Kapasitas &amp; Kelas</div>
                          <div className="font-mono font-semibold text-slate-900 mt-0.5">
                            {stats.seats} kursi · {stats.comfort}/100
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">Kecepatan Maks</div>
                          <div className="font-mono font-semibold text-slate-900 mt-0.5">
                            {stats.maxSpeedKmh} km/j
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">Sisa BBM</div>
                          <div className="font-mono font-semibold text-slate-900 mt-0.5">
                            {Math.round(activeBus.fuelLiters)}/{stats.tankCapacityLiters} L ({fuelPct}%)
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">Kondisi Fisik</div>
                          <div className="font-mono font-semibold text-slate-900 mt-0.5 flex items-center gap-1">
                            <Gauge className="w-3.5 h-3.5 text-slate-400" />
                            {condPct}%
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">Kebersihan</div>
                          <div className="font-mono font-semibold text-slate-900 mt-0.5 flex items-center gap-1">
                            <Droplets className="w-3.5 h-3.5 text-[#0284C7]" />
                            {Math.round(activeBus.cleanliness)}%
                          </div>
                        </div>
                      </div>

                      {/* Gaya Mengemudi & Perawatan Komponen (Ban, Rem, Oli) */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-3 border-t border-slate-100">
                        <div className="lg:col-span-5 space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-900">Gaya Mengemudi Kru</span>
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              Tepat {activeBus.onTimeTrips} · Telat {activeBus.lateTrips}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5">
                            {(['hemat', 'normal', 'cepat'] as const).map((style) => {
                              const active = (activeBus.drivingStyle ?? 'normal') === style;
                              return (
                                <button
                                  key={style}
                                  type="button"
                                  onClick={() => onChangeDrivingStyle(activeBus.id, style)}
                                  className={`px-2 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                                    active
                                      ? style === 'cepat'
                                        ? 'border-amber-500 bg-amber-50 text-amber-900'
                                        : 'border-[#0369A1] bg-[#E0F2FE] text-[#0369A1]'
                                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                  }`}
                                >
                                  {DRIVING_STYLE_META[style].label.split(' ')[0]}
                                </button>
                              );
                            })}
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {DRIVING_STYLE_META[activeBus.drivingStyle ?? 'normal'].desc}
                          </p>
                        </div>

                        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          {(
                            [
                              { key: 'tires' as const, label: 'Ban', val: activeBus.components.tires },
                              { key: 'brakes' as const, label: 'Rem', val: activeBus.components.brakes },
                              { key: 'oil' as const, label: 'Oli Mesin', val: activeBus.components.oil },
                            ]
                          ).map((part) => {
                            const pct = Math.round(part.val);
                            const pCost = getServicePartCost(activeBus, part.key);
                            return (
                              <div
                                key={part.key}
                                className="border border-slate-200 rounded-lg p-2.5 flex flex-col justify-between gap-2 bg-slate-50/50"
                              >
                                <div>
                                  <div className="flex justify-between text-[11px] tabular-nums">
                                    <span className="font-medium text-slate-700">{part.label}</span>
                                    <span
                                      className={`font-mono font-semibold ${
                                        pct < 35
                                          ? 'text-[#B91C1C]'
                                          : pct < 60
                                          ? 'text-[#B45309]'
                                          : 'text-[#15803D]'
                                      }`}
                                    >
                                      {pct}%
                                    </span>
                                  </div>
                                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-1">
                                    <div
                                      className={`h-full ${
                                        pct < 35
                                          ? 'bg-[#B91C1C]'
                                          : pct < 60
                                          ? 'bg-[#D97706]'
                                          : 'bg-[#15803D]'
                                      }`}
                                      style={{ width: `${Math.min(100, pct)}%` }}
                                    />
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={pct >= 96 || state.cash < pCost}
                                  onClick={() => onServiceBus(activeBus.id, part.key)}
                                  className="w-full py-1 px-2 text-[10.5px] font-semibold rounded border border-slate-200 bg-white text-slate-700 hover:bg-[#E0F2FE] hover:border-[#0369A1] disabled:opacity-45 disabled:cursor-not-allowed tabular-nums"
                                >
                                  Servis {formatRupiah(pCost, true)}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* 3 Pilar Upgrade Teknis: Mesin, Tangki BBM, Suspensi */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {upgradeCards.map((u) => {
                        const Icon = u.icon;
                        const isMax = !u.nextTier;
                        const cantAfford = u.nextTier ? state.cash < u.nextTier.cost : false;

                        return (
                          <div
                            key={u.kind}
                            onMouseEnter={() => setHighlightPart(u.kind)}
                            onMouseLeave={() => setHighlightPart(null)}
                            className="bg-white border border-slate-200 hover:border-[#0369A1]/60 rounded-xl p-4 flex flex-col justify-between transition-colors"
                          >
                            <div>
                              <div className="flex items-center justify-between">
                                <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                                  <Icon className="w-4 h-4 text-[#0369A1]" />
                                  {u.title}
                                </span>
                                <span className="font-mono text-xs font-semibold text-[#0369A1] tabular-nums">
                                  Lv.{u.level}/5
                                </span>
                              </div>

                              {/* Bar level sederhana */}
                              <div className="grid grid-cols-5 gap-1 mt-2.5">
                                {[1, 2, 3, 4, 5].map((lv) => (
                                  <div
                                    key={lv}
                                    className={`h-1.5 rounded-full ${
                                      lv <= u.level ? 'bg-[#0369A1]' : 'bg-slate-200'
                                    }`}
                                  />
                                ))}
                              </div>

                              <div className="text-xs font-medium text-slate-800 mt-3">
                                {u.currentTier.label}
                              </div>
                              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                {u.subNote}
                              </p>

                              <div className="mt-3 pt-2.5 border-t border-slate-100 text-xs tabular-nums">
                                <div className="text-slate-500">{u.metricLabel}</div>
                                <div className="font-mono font-semibold text-slate-900 mt-0.5">
                                  {u.metricValue}
                                  {u.nextPreview && (
                                    <span className="text-[#15803D] font-medium">
                                      {' '}
                                      → {u.nextPreview}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="mt-4">
                              {isMax ? (
                                <div className="w-full py-2 text-center text-xs font-semibold text-[#15803D] bg-slate-50 border border-slate-200 rounded-lg">
                                  Level Maksimal
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={cantAfford}
                                  onClick={() => onUpgradeBus(activeBus.id, u.kind)}
                                  className="w-full py-2 px-3 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors tabular-nums"
                                >
                                  Upgrade ke Lv.{u.level + 1} · {formatRupiah(u.nextTier!.cost, true)}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Aksesoris Khas Indonesia */}
                    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                            <Sparkles className="w-4 h-4 text-[#0369A1]" />
                            Aksesoris &amp; Variasi Bus Indonesia
                          </h4>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Pasang variasi khas bus Indonesia untuk meningkatkan daya tarik unit Anda.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            activeBus.hornStyle === 'basuri'
                              ? playBasuriHorn(state.soundEnabled)
                              : playBusHorn(state.soundEnabled)
                          }
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 text-slate-800 hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Volume2 className="w-3.5 h-3.5 text-[#0369A1]" />
                          Tes {activeBus.hornStyle === 'basuri' ? 'Basuri' : 'Klakson'}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {(
                          [
                            {
                              kind: 'strobo' as const,
                              title: 'Lampu Strobo LED',
                              desc: 'Strip LED running wave di kaca depan saat siang & malam.',
                              installed: activeBus.hasStrobo,
                              price: ACCESSORY_PRICES.strobo,
                            },
                            {
                              kind: 'wingSpoiler' as const,
                              title: 'Wing Spoiler',
                              desc: 'Sayap atap belakang sporty khas karoseri pariwisata.',
                              installed: activeBus.hasWingSpoiler,
                              price: ACCESSORY_PRICES.wingSpoiler,
                            },
                            {
                              kind: 'uprightExhaust' as const,
                              title: 'Knalpot Tegak Krom',
                              desc: 'Sepasang pipa knalpot tegak mengilap di buritan bus.',
                              installed: activeBus.hasUprightExhaust,
                              price: ACCESSORY_PRICES.uprightExhaust,
                            },
                            {
                              kind: 'basuriHorn' as const,
                              title: 'Klakson Basuri',
                              desc: 'Klakson angin telolet 6 nada yang bisa langsung diuji suaranya di sini.',
                              installed: activeBus.hornStyle === 'basuri',
                              price: ACCESSORY_PRICES.basuriHorn,
                            },
                          ]
                        ).map((acc) => {
                          const cantAfford = state.cash < acc.price;
                          return (
                            <div
                              key={acc.kind}
                              className={`border rounded-lg p-3.5 flex flex-col justify-between gap-3 ${
                                acc.installed
                                  ? 'border-[#0369A1]/40 bg-[#E0F2FE]/25'
                                  : 'border-slate-200 bg-white'
                              }`}
                            >
                              <div>
                                <div className="text-xs font-semibold text-slate-900">
                                  {acc.title}
                                </div>
                                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                                  {acc.desc}
                                </p>
                              </div>
                              {acc.installed ? (
                                <div className="py-1.5 px-2.5 rounded-md bg-white border border-[#0369A1]/30 text-[11px] font-semibold text-[#0369A1] flex items-center justify-center gap-1">
                                  <Check className="w-3.5 h-3.5" /> Terpasang
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={cantAfford}
                                  onClick={() => onBuyAccessory(activeBus.id, acc.kind)}
                                  className="w-full py-1.5 px-2.5 rounded-md text-[11px] font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed tabular-nums"
                                >
                                  Pasang · {formatRupiah(acc.price, true)}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Identitas Livery, Velg & Penugasan Rute / Sopir */}
                    <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-4">
                        <h4 className="text-sm font-semibold text-slate-900">Identitas, Livery &amp; Velg</h4>
                        <div className="grid grid-cols-3 gap-2.5">
                          <div>
                            <label className="block text-[11px] text-slate-500 mb-1">No. Lambung</label>
                            <input
                              type="text"
                              maxLength={8}
                              value={activeBus.hullNumber}
                              onChange={(e) =>
                                onRenameBus(activeBus.id, activeBus.name, e.target.value.toUpperCase())
                              }
                              className="w-full px-2.5 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                            />
                          </div>
                          <div className="col-span-2">
                            <label className="block text-[11px] text-slate-500 mb-1">Nama Julukan</label>
                            <input
                              type="text"
                              maxLength={24}
                              value={activeBus.name}
                              onChange={(e) =>
                                onRenameBus(activeBus.id, e.target.value, activeBus.hullNumber)
                              }
                              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="text-[11px] text-slate-500 mb-1.5">Pilihan Warna Livery</div>
                          <div className="flex flex-wrap gap-2">
                            {LIVERY_PRESETS.map((preset) => {
                              const active = activeBus.liveryColor === preset.base;
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  onClick={() => onUpdateLivery(activeBus.id, preset.base, preset.stripe)}
                                  title={preset.name}
                                  aria-label={`Pilih livery ${preset.name}`}
                                  className={`w-7 h-7 rounded-md border transition-transform ${
                                    active
                                      ? 'border-slate-900 scale-110 ring-2 ring-[#0369A1]/40'
                                      : 'border-slate-300 hover:scale-105'
                                  }`}
                                  style={{
                                    background: `linear-gradient(135deg, ${preset.base} 65%, ${preset.stripe} 65%)`,
                                  }}
                                />
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <div className="text-[11px] text-slate-500 mb-1.5">Warna Velg Alloy (Gratis)</div>
                          <div className="flex flex-wrap gap-2">
                            {RIM_PRESETS.map((rim) => {
                              const active = activeBus.rimColor.toLowerCase() === rim.hex.toLowerCase();
                              return (
                                <button
                                  key={rim.id}
                                  type="button"
                                  onClick={() => onUpdateRimColor(activeBus.id, rim.hex)}
                                  className={`px-2.5 py-1 text-[11px] rounded-md border flex items-center gap-1.5 transition-colors ${
                                    active
                                      ? 'border-[#0369A1] bg-[#E0F2FE]/60 text-slate-900 font-semibold'
                                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                  }`}
                                >
                                  <span
                                    className="w-3 h-3 rounded-full border border-slate-300 shrink-0"
                                    style={{ backgroundColor: rim.hex }}
                                  />
                                  {rim.name}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className="space-y-2">
                          <h4 className="text-sm font-semibold text-slate-900">Penugasan Rute</h4>
                          <label className="block text-[11px] text-slate-500">
                            Pilih rute antar kota yang sudah terbuka untuk unit ini
                          </label>
                          <select
                            value={activeBus.routeId ?? ''}
                            onChange={(e) => onAssignRoute(activeBus.id, e.target.value || null)}
                            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                          >
                            <option value="">Istirahatkan di Garasi</option>
                            {unlockedRoutes.map((r) => (
                              <option key={r.id} value={r.id}>
                                {getRouteLabel(r, 'outbound')} ({r.distanceKm} km)
                              </option>
                            ))}
                          </select>
                        </div>

                        <div
                          className={`space-y-2 pt-3 border-t ${
                            tutorialStep === 'assign-driver' && !activeBus.driverId
                              ? 'border-[#0369A1] bg-[#E0F2FE]/50 p-3 rounded-lg ring-2 ring-[#0369A1]/40'
                              : 'border-slate-100'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <h4 className="text-sm font-semibold text-slate-900">
                              Sopir Ditugaskan
                            </h4>
                            {tutorialStep === 'assign-driver' && !activeBus.driverId && (
                              <span className="text-[11px] font-bold text-[#0369A1]">
                                👇 Pilih sopir di sini
                              </span>
                            )}
                          </div>
                          {tutorialStep === 'assign-driver' &&
                            !activeBus.driverId &&
                            state.drivers.length > 0 && (
                              <button
                                type="button"
                                onClick={() => onAssignDriver(activeBus.id, state.drivers[0].id)}
                                className="w-full py-2 px-3 rounded-lg bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#075985] animate-guide-ring"
                              >
                                Pasang Otomatis: {state.drivers[0].name}
                              </button>
                            )}
                          <select
                            value={activeBus.driverId ?? ''}
                            onChange={(e) => onAssignDriver(activeBus.id, e.target.value || null)}
                            className={`w-full px-3 py-2 text-xs rounded-lg text-slate-900 ${
                              tutorialStep === 'assign-driver' && !activeBus.driverId
                                ? 'bg-white border-2 border-[#0369A1]'
                                : 'bg-slate-50 border border-slate-200'
                            }`}
                          >
                            <option value="">Belum Ada Sopir (Cadangan)</option>
                            {state.drivers.map((d) => {
                              const otherBus =
                                d.assignedBusId && d.assignedBusId !== activeBus.id
                                  ? state.buses.find((b) => b.id === d.assignedBusId)
                                  : null;
                              return (
                                <option key={d.id} value={d.id}>
                                  {d.name} ({d.rank} · Skill {d.skill} · Stamina {Math.round(d.stamina)}%)
                                  {otherBus ? ` — pindah dari ${otherBus.hullNumber}` : ''}
                                </option>
                              );
                            })}
                          </select>
                          {(() => {
                            const assignedDrv = activeBus.driverId
                              ? state.drivers.find((d) => d.id === activeBus.driverId)
                              : undefined;
                            if (!assignedDrv) return null;
                            const st = getStaminaStatus(assignedDrv.stamina);
                            const contMin = assignedDrv.continuousDriveMinutes ?? 0;
                            const dayMin = assignedDrv.dailyDriveMinutes ?? 0;
                            return (
                              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-1.5 text-[11px] tabular-nums">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-slate-600 font-medium">
                                    Stamina {assignedDrv.name.split(' ').slice(0, 2).join(' ')}
                                  </span>
                                  <span className={`font-mono font-semibold ${st.textClass}`}>
                                    {Math.round(assignedDrv.stamina)}% · {st.label}
                                  </span>
                                </div>
                                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full transition-all duration-300 ${st.barClass}`}
                                    style={{
                                      width: `${Math.min(100, Math.round(assignedDrv.stamina))}%`,
                                    }}
                                  />
                                </div>
                                <div className="flex items-center justify-between text-[10.5px] text-slate-500">
                                  <span>
                                    Setir beruntun: <strong className="font-mono text-slate-700">{formatDriveDuration(contMin)}</strong> / 4j
                                  </span>
                                  <span>
                                    Hari ini: <strong className="font-mono text-slate-700">{formatDriveDuration(dayMin)}</strong>
                                  </span>
                                </div>
                                {activeBus.status === 'istirahat' && (
                                  <div className="text-[10.5px] font-semibold text-[#B45309]">
                                    Sedang istirahat di Rest Area untuk memulihkan stamina.
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                          <p className="text-xs text-slate-500 leading-relaxed">
                            Sopir akan menepi otomatis di Rest Area jika sangat lelah atau sudah
                            menyetir 4 jam beruntun (delay perjalanan +35–60 mnt).
                          </p>
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          )}
        </div>
        )
      ) : subTab === 'kru' ? (
        /* Tab Sopir & Kru */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Daftar Sopir Aktif */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#0369A1]" />
                <h3 className="text-sm font-semibold text-slate-900">Sopir Aktif Perusahaan</h3>
              </div>
              <div className="text-xs text-slate-600 tabular-nums">
                Total gaji:{' '}
                <strong className="font-mono text-slate-900">
                  {formatRupiah(
                    state.drivers.reduce((acc, d) => acc + d.dailySalary, 0),
                    true
                  )}
                </strong>
                /hari
              </div>
            </div>

            {state.drivers.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Belum ada sopir aktif. Rekrut kandidat di panel kanan.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {state.drivers.map((drv) => (
                  <div
                    key={drv.id}
                    className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4"
                  >
                      <div className="min-w-[200px] flex-1">
                      <div className="text-sm font-semibold text-slate-900">{drv.name}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        {drv.rank} · Skill{' '}
                        <span className="font-mono font-semibold text-slate-800">{drv.skill}</span> ·
                        Keamanan{' '}
                        <span className="font-mono font-semibold text-slate-800">{drv.safety}</span>
                      </div>
                      {(() => {
                        const st = getStaminaStatus(drv.stamina);
                        const contMin = drv.continuousDriveMinutes ?? 0;
                        const dayMin = drv.dailyDriveMinutes ?? 0;
                        const assignedBus = drv.assignedBusId
                          ? state.buses.find((b) => b.id === drv.assignedBusId)
                          : undefined;
                        return (
                          <div className="mt-2 space-y-1 max-w-[300px]">
                            <div className="flex items-center justify-between gap-2 text-[10.5px] tabular-nums">
                              <span className="text-slate-500 font-medium">Stamina Karyawan</span>
                              <span className={`font-mono font-semibold ${st.textClass}`}>
                                {Math.round(drv.stamina)}% · {st.label}
                              </span>
                            </div>
                            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full transition-all duration-300 ${st.barClass}`}
                                style={{ width: `${Math.min(100, Math.round(drv.stamina))}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[10.5px] text-slate-500 tabular-nums">
                              <span>
                                Setir beruntun{' '}
                                <strong className="font-mono text-slate-700">
                                  {formatDriveDuration(contMin)}
                                </strong>
                                /4j
                              </span>
                              <span>
                                Hari ini{' '}
                                <strong className="font-mono text-slate-700">
                                  {formatDriveDuration(dayMin)}
                                </strong>
                              </span>
                            </div>
                            {assignedBus?.status === 'istirahat' && (
                              <div className="text-[10.5px] font-semibold text-[#B45309]">
                                Istirahat di Rest Area ({assignedBus.hullNumber})
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right tabular-nums">
                        <div className="text-[11px] text-slate-500">Gaji Harian</div>
                        <div className="font-mono text-xs font-semibold text-slate-900">
                          {formatRupiah(drv.dailySalary, true)}
                        </div>
                      </div>
                      <select
                        value={drv.assignedBusId ?? ''}
                        onChange={(e) => {
                          const targetBusId = e.target.value;
                          if (targetBusId) {
                            onAssignDriver(targetBusId, drv.id);
                          } else if (drv.assignedBusId) {
                            onAssignDriver(drv.assignedBusId, null);
                          }
                        }}
                        className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                      >
                        <option value="">Standby di Pool</option>
                        {state.buses.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.hullNumber} · {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Bursa Rekrutmen Sopir */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#0369A1]" />
                <h3 className="text-sm font-semibold text-slate-900">Bursa Rekrutmen</h3>
              </div>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {state.availableDrivers.length} pelamar
              </span>
            </div>

            {state.availableDrivers.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Semua kandidat sopir sudah direkrut ke perusahaan Anda.
              </div>
            ) : (
              <>
                {tutorialStep === 'hire-driver' && (
                  <div className="px-5 py-2.5 bg-[#E0F2FE]/60 border-b border-sky-200 text-xs font-semibold text-[#0369A1]">
                    👇 Klik tombol Rekrut yang menyala untuk merekrut sopir pertama Anda.
                  </div>
                )}
                <div className="divide-y divide-slate-100">
                  {state.availableDrivers.map((cand) => {
                    const cantAfford = state.cash < cand.hireCost;
                    const recommendedDriverId =
                      state.availableDrivers.find((d) => d.id === 'drv-2' && state.cash >= d.hireCost)
                        ?.id ?? state.availableDrivers.find((d) => state.cash >= d.hireCost)?.id;
                    const isGuidedPick =
                      tutorialStep === 'hire-driver' && cand.id === recommendedDriverId;

                    return (
                      <div
                        key={cand.id}
                        className={`px-5 py-3.5 flex items-center justify-between gap-3 ${
                          isGuidedPick ? 'bg-[#E0F2FE]/40' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 truncate flex items-center gap-1.5">
                            <span>{cand.name}</span>
                            {isGuidedPick && (
                              <span className="text-[10px] font-bold text-[#0369A1]">
                                · Disarankan
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                            {cand.rank} · Skill {cand.skill} · Aman {cand.safety}
                          </div>
                          <div className="text-[11px] text-slate-600 font-mono mt-0.5 tabular-nums">
                            Gaji {formatRupiah(cand.dailySalary, true)}/hari
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={cantAfford}
                          onClick={() => {
                            onHireDriver(cand.id);
                            if (tutorialStep === 'hire-driver' && state.buses.length > 0) {
                              setSubTab('bengkel');
                            }
                          }}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed whitespace-nowrap shrink-0 tabular-nums ${
                            isGuidedPick ? 'animate-guide-ring' : ''
                          }`}
                        >
                          {isGuidedPick
                            ? `Rekrut Ini · ${formatRupiah(cand.hireCost, true)}`
                            : `Rekrut · ${formatRupiah(cand.hireCost, true)}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        /* Dealer Armada Baru */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3">
            <div className="text-xs text-slate-600">
              Pilih warna identitas untuk unit baru yang akan dibeli:
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {LIVERY_PRESETS.map((preset, idx) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setDealerLiveryIdx(idx)}
                  className={`px-2.5 py-1 text-xs rounded-md border flex items-center gap-1.5 transition-colors ${
                    dealerLiveryIdx === idx
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: preset.base }}
                  />
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          {tutorialStep === 'buy-bus' && (
            <div className="bg-[#E0F2FE]/65 border border-[#0369A1]/40 rounded-xl px-4 py-3 text-xs text-slate-800 flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong className="text-[#0369A1]">💡 Rekomendasi Pemula:</strong> Pilih{' '}
                <strong>Nusa Runner Ekonomi (Rp 1,25 M)</strong> atau{' '}
                <strong>Artha High Deck HDD (Rp 1,75 M)</strong> agar modal Rp 4 M Anda masih
                menyisakan kas untuk sopir, solar, dan biaya jalan.
              </span>
              <span className="font-semibold text-[#0369A1] whitespace-nowrap">
                👇 Klik &ldquo;Beli Unit&rdquo; di bawah
              </span>
            </div>
          )}

          {/* Filter Kelas, Pencarian & Urutan */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['semua', 'ekonomi', 'menengah', 'eksekutif'] as const).map((tierKey) => {
                const label =
                  tierKey === 'semua' ? 'Semua' : BUS_TIER_LABELS[tierKey];
                const isActive = dealerTier === tierKey;
                return (
                  <button
                    key={tierKey}
                    type="button"
                    onClick={() => setDealerTier(tierKey)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors tabular-nums ${
                      isActive
                        ? 'bg-[#0369A1] text-white border-[#0369A1]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {label} ({tierCounts[tierKey]})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={dealerQuery}
                  onChange={(e) => setDealerQuery(e.target.value)}
                  placeholder="Cari model / sasis bus..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0369A1]/25 focus:border-[#0369A1]"
                />
              </div>

              <select
                value={dealerSort}
                onChange={(e) =>
                  setDealerSort(
                    e.target.value as 'harga_asc' | 'harga_desc' | 'kursi' | 'nyaman'
                  )
                }
                aria-label="Urutkan bus dealer"
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0369A1]/25 focus:border-[#0369A1]"
              >
                <option value="harga_asc">Termurah</option>
                <option value="harga_desc">Termahal</option>
                <option value="kursi">Kursi Terbanyak</option>
                <option value="nyaman">Paling Nyaman</option>
              </select>
            </div>
          </div>

          {filteredDealerChassis.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
              <p className="text-sm font-semibold text-slate-800">
                Tidak ada model bus yang cocok dengan pencarian Anda.
              </p>
              <button
                type="button"
                onClick={() => {
                  setDealerQuery('');
                  setDealerTier('semua');
                }}
                className="mt-3 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985]"
              >
                Tampilkan Semua Bus ({CHASSIS_ORDER.length})
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredDealerChassis.map((id) => {
                const spec = CHASSIS_SPECS[id];
                const cantAfford = state.cash < spec.purchasePrice;
                const imgBroken = Boolean(brokenImages[id]);
                const isStarterPick =
                  tutorialStep === 'buy-bus' && (id === 'ekonomi' || id === 'hdd');
                const tierColorClass =
                  spec.tier === 'ekonomi'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : spec.tier === 'menengah'
                    ? 'bg-sky-50 text-sky-700 border-sky-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200';

                return (
                  <div
                    key={id}
                    className={`bg-white rounded-xl overflow-hidden flex flex-col ${
                      isStarterPick
                        ? 'border-2 border-[#0369A1] ring-2 ring-[#0369A1]/15'
                        : 'border border-slate-200'
                    }`}
                  >
                    <div className="relative aspect-[16/9] bg-[#F4F6F9] border-b border-slate-200 overflow-hidden flex items-center justify-center">
                      {isStarterPick && (
                        <div className="absolute top-2.5 left-2.5 z-10 px-2.5 py-1 rounded-md bg-[#0369A1] text-white text-[10.5px] font-bold shadow-xs">
                          Disarankan Pemula
                        </div>
                      )}
                      <div
                        className={`absolute top-2.5 right-2.5 z-10 px-2 py-0.5 rounded-md border text-[10.5px] font-semibold ${tierColorClass}`}
                      >
                        {BUS_TIER_LABELS[spec.tier]}
                      </div>
                      {imgBroken ? (
                        <div className="flex flex-col items-center gap-2 text-slate-500">
                          <BusIcon className="w-10 h-10" />
                          <span className="text-xs font-medium">{spec.name}</span>
                        </div>
                      ) : (
                        <img
                          src={spec.imageUrl}
                          alt={spec.name}
                          referrerPolicy="no-referrer"
                          onError={() => setBrokenImages((prev) => ({ ...prev, [id]: true }))}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[11px] text-slate-500">{spec.shortLabel}</div>
                            <h3 className="text-sm font-bold text-slate-900 leading-snug">
                              {spec.name}
                            </h3>
                          </div>
                          <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatRupiah(spec.purchasePrice, true)}
                          </div>
                        </div>
                        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                          {spec.description}
                        </p>

                        <div className="grid grid-cols-4 gap-2 mt-3.5 pt-3 border-t border-slate-100 text-[11px] tabular-nums">
                          <div>
                            <div className="text-slate-500">Kursi</div>
                            <div className="font-mono font-semibold text-slate-900">
                              {spec.seats}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Laju</div>
                            <div className="font-mono font-semibold text-slate-900">
                              {spec.baseSpeedKmh} km/j
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Tangki</div>
                            <div className="font-mono font-semibold text-slate-900">
                              {spec.baseTankLiters} L
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Nyaman</div>
                            <div className="font-mono font-semibold text-slate-900">
                              {spec.baseComfort}
                            </div>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={cantAfford}
                        onClick={() => {
                          onBuyBus(id, selectedDealerLivery.base, selectedDealerLivery.stripe);
                          setSubTab(state.drivers.length === 0 ? 'kru' : 'bengkel');
                        }}
                        className={`w-full py-2.5 px-3 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors ${
                          isStarterPick ? 'animate-guide-ring' : ''
                        }`}
                      >
                        {cantAfford
                          ? 'Saldo Belum Mencukupi'
                          : isStarterPick
                          ? `Beli Unit Ini (${formatRupiah(spec.purchasePrice, true)})`
                          : `Beli Unit (${formatRupiah(spec.purchasePrice, true)})`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
