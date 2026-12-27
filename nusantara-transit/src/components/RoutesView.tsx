import { useMemo, useState } from 'react';
import { ArrowRight, Minus, Plus, Route as RouteIcon, Search } from 'lucide-react';
import { AGENT_COMMISSION_RATE, ROAD_TYPE_META } from '../game/constants';
import {
  buildCustomRoute,
  computeCrewAllowance,
  computeFareDemandFactor,
  formatRupiah,
  getAllRoutes,
  getCityById,
  getCorridorTraffic,
  getRouteLabel,
  getTimeDemandPeriod,
} from '../game/engine';
import { GameStateSnapshot, IslandName } from '../game/types';
import type { TutorialStepId } from './StarterTutorial';

interface RoutesViewProps {
  state: GameStateSnapshot;
  onUnlockRoute: (routeId: string) => void;
  onCreateCustomRoute: (fromCityId: string, toCityId: string, assignBusId?: string) => void;
  onChangeFare: (routeId: string, fare: number) => void;
  onAssignBusToRoute: (busId: string, routeId: string) => void;
  onToggleAutoLoop: (routeId: string) => void;
  tutorialStep?: TutorialStepId | null;
}

const ISLAND_FILTERS: Array<'Semua' | IslandName> = [
  'Semua',
  'Sumatera',
  'Jawa',
  'Bali',
  'Nusa Tenggara',
  'Kalimantan',
  'Sulawesi',
  'Maluku & Papua',
];

export function RoutesView({
  state,
  onCreateCustomRoute,
  onChangeFare,
  onAssignBusToRoute,
  onToggleAutoLoop,
  tutorialStep = null,
}: RoutesViewProps) {
  const [islandFilter, setIslandFilter] = useState<'Semua' | IslandName>('Semua');
  const [query, setQuery] = useState('');
  const [assignPick, setAssignPick] = useState<Record<string, string>>({});

  // Pembuat rute bebas antar 66 kota Indonesia (tanpa kunci & tanpa biaya)
  const [fromPick, setFromPick] = useState('jakarta');
  const [toPick, setToPick] = useState('malang');
  const [customBusPick, setCustomBusPick] = useState('');

  const allRoutes = useMemo(() => getAllRoutes(state.customRoutes), [state.customRoutes]);

  const sortedCities = useMemo(
    () =>
      [...state.cities].sort((a, b) =>
        a.island === b.island ? a.name.localeCompare(b.name) : a.island.localeCompare(b.island)
      ),
    [state.cities]
  );

  const previewCustom = useMemo(() => {
    if (!fromPick || !toPick || fromPick === toPick) return null;
    const existing = allRoutes.find(
      (r) =>
        (r.fromCityId === fromPick && r.toCityId === toPick) ||
        (r.fromCityId === toPick && r.toCityId === fromPick)
    );
    return { route: existing ?? buildCustomRoute(fromPick, toPick), exists: Boolean(existing) };
  }, [fromPick, toPick, allRoutes]);

  const filteredRoutes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRoutes.filter((r) => {
      const from = getCityById(r.fromCityId);
      const to = getCityById(r.toCityId);
      if (
        islandFilter !== 'Semua' &&
        from?.island !== islandFilter &&
        to?.island !== islandFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${from?.name ?? ''} ${to?.name ?? ''} ${from?.island ?? ''} ${to?.island ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allRoutes, islandFilter, query]);

  const handleSubmitCustom = () => {
    if (!previewCustom?.route) return;
    if (previewCustom.exists) {
      if (customBusPick) {
        onAssignBusToRoute(customBusPick, previewCustom.route.id);
        setCustomBusPick('');
      }
      return;
    }
    onCreateCustomRoute(fromPick, toPick, customBusPick || undefined);
    setCustomBusPick('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Rute Bebas Nusantara</h2>
          <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
            Semua <strong>{allRoutes.length} rute</strong> &amp;{' '}
            <strong>{state.cities.length} kota Indonesia</strong> terbuka gratis tanpa kunci. Pilih
            rute mana saja atau buat trayek bebas Anda sendiri.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari kota atau rute…"
            className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-[#0369A1]"
          />
        </div>
      </div>

      {/* Pembuat Rute Bebas (66 Kota Indonesia, Gratis) */}
      <section className="bg-white border border-sky-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <RouteIcon className="w-4 h-4 text-[#0369A1]" />
            <span>Buat Rute Bebas Antar 66 Kota (Gratis)</span>
          </div>
          {previewCustom?.route && (
            <div className="text-[11px] text-slate-600 tabular-nums">
              {previewCustom.route.distanceKm} km · {ROAD_TYPE_META[previewCustom.route.roadType].label}{' '}
              · Tarif acuan{' '}
              <strong className="font-mono text-slate-900">
                {formatRupiah(previewCustom.route.recommendedFare, true)}
              </strong>
              {previewCustom.route.tollFee + previewCustom.route.ferryFee > 0 && (
                <>
                  {' '}
                  · Tol/Feri{' '}
                  {formatRupiah(previewCustom.route.tollFee + previewCustom.route.ferryFee, true)}
                </>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Kota Asal</label>
            <select
              value={fromPick}
              onChange={(e) => setFromPick(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            >
              {sortedCities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.island})
                </option>
              ))}
            </select>
          </div>

          <div className="hidden sm:flex sm:col-span-1 justify-center pb-2.5 text-slate-400">
            <ArrowRight className="w-4 h-4" />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Kota Tujuan</label>
            <select
              value={toPick}
              onChange={(e) => setToPick(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            >
              {sortedCities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.island})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Langsung Tugaskan Bus (Opsional)
            </label>
            <select
              value={customBusPick}
              onChange={(e) => setCustomBusPick(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            >
              <option value="">Simpan dulu ke daftar</option>
              {state.buses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.hullNumber} · {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <button
              type="button"
              disabled={!previewCustom?.route || (previewCustom.exists && !customBusPick)}
              onClick={handleSubmitCustom}
              className="w-full py-2 px-3 rounded-lg bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#075985] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {previewCustom?.exists
                ? customBusPick
                  ? 'Berangkatkan'
                  : 'Sudah Ada'
                : customBusPick
                ? 'Buat & Jalan'
                : 'Buat Rute Gratis'}
            </button>
          </div>
        </div>
      </section>

      {/* Filter Pulau */}
      <div className="flex flex-wrap items-center gap-1.5">
        {ISLAND_FILTERS.map((island) => (
          <button
            key={island}
            type="button"
            onClick={() => setIslandFilter(island)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
              islandFilter === island
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {island}
          </button>
        ))}
      </div>

      {tutorialStep === 'assign-route' && state.buses.length > 0 && (
        <div className="bg-[#E0F2FE]/65 border border-[#0369A1]/40 rounded-xl px-4 py-3 text-xs text-slate-800 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong className="text-[#0369A1]">👇 Langkah Mudah:</strong> Langsung berangkatkan bus
            Anda di rute <strong>Jakarta → Bandung</strong> (paling ramai &amp; tol murah untuk
            pemula) atau pilih rute bebas mana saja.
          </span>
          <button
            type="button"
            onClick={() => {
              const target = state.buses.find((b) => !b.routeId) ?? state.buses[0];
              if (target) onAssignBusToRoute(target.id, 'jkt-bdg');
            }}
            className="px-3.5 py-2 rounded-lg bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#075985] animate-guide-ring whitespace-nowrap"
          >
            Berangkatkan {(state.buses.find((b) => !b.routeId) ?? state.buses[0]).hullNumber} ke
            Bandung
          </button>
        </div>
      )}

      {/* Tabel Jaringan Rute */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="py-3 px-4 font-semibold">Koridor</th>
                <th className="py-3 px-3 font-semibold">Medan &amp; Jarak</th>
                <th className="py-3 px-3 font-semibold text-right">Tol / Feri</th>
                <th className="py-3 px-3 font-semibold">Tarif Tiket</th>
                <th className="py-3 px-3 font-semibold text-right">Est. Laba/Trip</th>
                <th className="py-3 px-3 font-semibold">Armada Aktif</th>
                <th className="py-3 px-4 font-semibold text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {filteredRoutes.map((route) => {
                const rState = state.routeStates[route.id];
                const fare = rState?.fare ?? route.recommendedFare;
                const assignedBuses = state.buses.filter((b) => b.routeId === route.id);
                const demandFactor = computeFareDemandFactor(
                  fare,
                  route.recommendedFare,
                  72,
                  state.reputation
                );
                const timePeriod = getTimeDemandPeriod(state.day, state.minutesOfDay);
                const traffic = getCorridorTraffic(route, state.day, state.minutesOfDay, state.weather);
                const estPax = Math.min(
                  44,
                  Math.max(6, Math.round(route.dailyDemand * demandFactor * timePeriod.multiplier))
                );
                const estFuelCost = Math.round(
                  route.distanceKm *
                    0.31 *
                    ROAD_TYPE_META[route.roadType].fuelFactor *
                    state.dieselPricePerLiter
                );
                const estCommission = Math.round(estPax * fare * AGENT_COMMISSION_RATE);
                const estMargin =
                  estPax * fare -
                  estCommission -
                  computeCrewAllowance(route) -
                  route.tollFee -
                  route.ferryFee -
                  estFuelCost;
                const pickBusId = assignPick[route.id] ?? '';
                const isStarterRoute = tutorialStep === 'assign-route' && route.id === 'jkt-bdg';
                const isCustom = route.id.startsWith('custom-');

                return (
                  <tr
                    key={route.id}
                    className={
                      isStarterRoute
                        ? 'bg-[#E0F2FE]/55 ring-1 ring-inset ring-[#0369A1]/40'
                        : 'hover:bg-slate-50/70'
                    }
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 text-[13px] flex items-center gap-2 flex-wrap">
                        <span>{getRouteLabel(route, 'outbound')}</span>
                        {isStarterRoute && (
                          <span className="text-[10px] font-bold text-[#0369A1]">
                            · Disarankan Pemula
                          </span>
                        )}
                        {isCustom && (
                          <span className="text-[10px] font-bold text-[#0F766E]">
                            · Rute Bebas
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {getCityById(route.fromCityId)?.island}
                        {getCityById(route.fromCityId)?.island !== getCityById(route.toCityId)?.island
                          ? ` – ${getCityById(route.toCityId)?.island}`
                          : ''}
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <div className="text-slate-900 font-medium">
                        {ROAD_TYPE_META[route.roadType].label}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {route.distanceKm} km ·{' '}
                        <span
                          className={
                            traffic.level === 'macet'
                              ? 'text-[#B91C1C] font-semibold'
                              : traffic.level === 'padat'
                              ? 'text-[#B45309] font-semibold'
                              : 'text-[#15803D]'
                          }
                        >
                          {traffic.label}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-3 text-right font-mono text-slate-700">
                      {route.tollFee + route.ferryFee > 0
                        ? formatRupiah(route.tollFee + route.ferryFee, true)
                        : 'Gratis'}
                    </td>

                    <td className="py-3 px-3">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onChangeFare(route.id, Math.max(35_000, fare - 10_000))
                            }
                            className="w-6 h-6 flex items-center justify-center rounded border border-slate-200 hover:bg-slate-100 text-slate-700"
                            aria-label="Turunkan tarif"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-mono font-semibold text-slate-900 min-w-[76px] text-center">
                            {formatRupiah(fare, true)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onChangeFare(
                                route.id,
                                Math.min(route.recommendedFare * 2, fare + 10_000)
                              )
                            }
                            className="w-6 h-6 flex items-center justify-center rounded border border-slate-200 hover:bg-slate-100 text-slate-700"
                            aria-label="Naikkan tarif"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="text-[10.5px] text-slate-500">
                          Acuan {formatRupiah(route.recommendedFare, true)} · ~{estPax} pnp
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3 text-right font-mono">
                      <span
                        className={
                          estMargin >= 0
                            ? 'text-[#15803D] font-semibold'
                            : 'text-[#B91C1C] font-semibold'
                        }
                      >
                        {formatRupiah(estMargin, true)}
                      </span>
                    </td>

                    <td className="py-3 px-3">
                      <div className="space-y-1">
                        <div className="text-slate-800 font-mono text-[11px]">
                          {assignedBuses.length > 0
                            ? assignedBuses.map((b) => b.hullNumber).join(', ')
                            : 'Belum ada armada'}
                        </div>
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={rState?.autoLoop !== false}
                            onChange={() => onToggleAutoLoop(route.id)}
                            className="rounded border-slate-300 text-[#0369A1]"
                          />
                          Jalan bolak-balik otomatis
                        </label>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-right">
                      {isStarterRoute && state.buses.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            const target = state.buses.find((b) => !b.routeId) ?? state.buses[0];
                            if (target) onAssignBusToRoute(target.id, route.id);
                          }}
                          className="px-3 py-1.5 text-[11px] font-semibold bg-[#0369A1] text-white rounded-md hover:bg-[#075985] animate-guide-ring whitespace-nowrap"
                        >
                          Berangkatkan Sekarang
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <select
                            value={pickBusId}
                            onChange={(e) =>
                              setAssignPick((prev) => ({ ...prev, [route.id]: e.target.value }))
                            }
                            className="px-2 py-1.5 text-[11px] bg-slate-50 border border-slate-200 rounded-md text-slate-800 max-w-[115px]"
                          >
                            <option value="">Pilih unit…</option>
                            {state.buses.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.hullNumber} ({b.routeId === route.id ? 'Aktif' : 'Pindah'})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={!pickBusId}
                            onClick={() => {
                              if (pickBusId) {
                                onAssignBusToRoute(pickBusId, route.id);
                                setAssignPick((prev) => ({ ...prev, [route.id]: '' }));
                              }
                            }}
                            className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#0369A1] text-white rounded-md hover:bg-[#075985] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            Tugaskan
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
