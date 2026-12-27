import { useMemo, useState } from 'react';
import { Coffee, UserPlus, Users } from 'lucide-react';
import {
  formatDriveDuration,
  formatRupiah,
  getBusLiveLocation,
  getRouteById,
  getStaminaStatus,
} from '../game/engine';
import { GameStateSnapshot } from '../game/types';
import type { TutorialStepId } from './StarterTutorial';

interface EmployeesViewProps {
  state: GameStateSnapshot;
  onHireDriver: (driverId: string) => void;
  onAssignDriver: (busId: string, driverId: string | null) => void;
  onGoToFleetWorkshop: () => void;
  tutorialStep?: TutorialStepId | null;
}

type EmployeeFilter = 'semua' | 'bertugas' | 'standby' | 'lelah';

export function EmployeesView({
  state,
  onHireDriver,
  onAssignDriver,
  onGoToFleetWorkshop,
  tutorialStep = null,
}: EmployeesViewProps) {
  const [filter, setFilter] = useState<EmployeeFilter>('semua');

  const summary = useMemo(() => {
    const count = state.drivers.length;
    const avgStamina =
      count > 0 ? Math.round(state.drivers.reduce((acc, d) => acc + d.stamina, 0) / count) : 0;
    const tiredCount = state.drivers.filter((d) => {
      const assignedBus = d.assignedBusId
        ? state.buses.find((b) => b.id === d.assignedBusId)
        : undefined;
      return d.stamina < 50 || assignedBus?.status === 'istirahat';
    }).length;
    const totalSalary = state.drivers.reduce((acc, d) => acc + d.dailySalary, 0);
    return { count, avgStamina, tiredCount, totalSalary };
  }, [state.drivers, state.buses]);

  const filteredDrivers = useMemo(() => {
    return state.drivers.filter((d) => {
      const assignedBus = d.assignedBusId
        ? state.buses.find((b) => b.id === d.assignedBusId)
        : undefined;
      if (filter === 'bertugas') return Boolean(d.assignedBusId);
      if (filter === 'standby') return !d.assignedBusId;
      if (filter === 'lelah') return d.stamina < 50 || assignedBus?.status === 'istirahat';
      return true;
    });
  }, [state.drivers, state.buses, filter]);

  const recommendedDriverId =
    state.availableDrivers.find((d) => d.id === 'drv-2' && state.cash >= d.hireCost)?.id ??
    state.availableDrivers.find((d) => state.cash >= d.hireCost)?.id;

  const avgStaminaMeta = getStaminaStatus(summary.avgStamina);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Karyawan &amp; Sopir</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Pantau stamina nyata, jam setir beruntun (aturan istirahat 4 jam), dan penugasan armada
            setiap sopir.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg text-xs">
          {(
            [
              { id: 'semua', label: `Semua (${state.drivers.length})` },
              {
                id: 'bertugas',
                label: `Bertugas (${state.drivers.filter((d) => d.assignedBusId).length})`,
              },
              {
                id: 'standby',
                label: `Standby (${state.drivers.filter((d) => !d.assignedBusId).length})`,
              },
              { id: 'lelah', label: `Perlu Istirahat (${summary.tiredCount})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`px-3 py-1.5 font-semibold rounded-md transition-colors whitespace-nowrap tabular-nums ${
                filter === item.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Ringkasan KPI Karyawan */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Karyawan Aktif</div>
          <div className="font-mono text-xl font-bold text-slate-900 mt-1">{summary.count}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {state.availableDrivers.length} pelamar tersedia
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Rata-rata Stamina</div>
          <div
            className={`font-mono text-xl font-bold mt-1 ${
              summary.count > 0 ? avgStaminaMeta.textClass : 'text-slate-400'
            }`}
          >
            {summary.count > 0 ? `${summary.avgStamina}%` : '—'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {summary.count > 0 ? `Kondisi ${avgStaminaMeta.label}` : 'Belum ada sopir'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Lelah / Istirahat</div>
          <div
            className={`font-mono text-xl font-bold mt-1 ${
              summary.tiredCount > 0 ? 'text-[#B45309]' : 'text-[#15803D]'
            }`}
          >
            {summary.tiredCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Stamina &lt; 50% atau Rest Area</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Gaji Harian</div>
          <div className="font-mono text-xl font-bold text-slate-900 mt-1">
            {formatRupiah(summary.totalSalary, true)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Dipotong otomatis tiap ganti hari</div>
        </div>
      </div>

      {/* Grid Utama: Daftar Karyawan & Bursa Rekrutmen */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0369A1]" />
              <h3 className="text-sm font-semibold text-slate-900">Daftar Karyawan Aktif</h3>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {filteredDrivers.length} orang
            </span>
          </div>

          {state.drivers.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-800">Belum ada karyawan aktif</p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                Rekrut minimal 1 sopir dari daftar Bursa Rekrutmen di sebelah kanan untuk mulai
                mengoperasikan bus Anda.
              </p>
            </div>
          ) : filteredDrivers.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Tidak ada karyawan pada filter ini.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredDrivers.map((drv) => {
                const st = getStaminaStatus(drv.stamina);
                const contMin = drv.continuousDriveMinutes ?? 0;
                const dayMin = drv.dailyDriveMinutes ?? 0;
                const assignedBus = drv.assignedBusId
                  ? state.buses.find((b) => b.id === drv.assignedBusId)
                  : undefined;
                const route = assignedBus
                  ? getRouteById(assignedBus.routeId, state.customRoutes)
                  : undefined;
                const liveLoc = assignedBus ? getBusLiveLocation(assignedBus, route) : null;

                return (
                  <div
                    key={drv.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{drv.name}</span>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                          {drv.rank}
                        </span>
                        {assignedBus?.status === 'istirahat' && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-amber-50 text-[#B45309] border border-amber-200">
                            Istirahat Rest Area
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] text-slate-500 tabular-nums">
                        Skill{' '}
                        <span className="font-mono font-semibold text-slate-800">{drv.skill}</span>{' '}
                        · Keamanan{' '}
                        <span className="font-mono font-semibold text-slate-800">{drv.safety}</span>{' '}
                        · Gaji{' '}
                        <span className="font-mono font-semibold text-slate-800">
                          {formatRupiah(drv.dailySalary, true)}
                        </span>
                        /hari
                      </div>

                      <div className="max-w-[340px] space-y-1 pt-0.5">
                        <div className="flex items-center justify-between text-[11px] tabular-nums">
                          <span className="text-slate-600 font-medium">Stamina</span>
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
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-500 tabular-nums">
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
                      </div>

                      {assignedBus && liveLoc && (
                        <div className="text-[11px] text-slate-600">
                          Unit: <strong className="font-mono text-slate-900">{assignedBus.hullNumber}</strong>{' '}
                          ({liveLoc.statusTag} · {liveLoc.landmark})
                        </div>
                      )}
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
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
                        aria-label={`Penugasan bus untuk ${drv.name}`}
                        className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                      >
                        <option value="">Standby di Pool (Istirahat)</option>
                        {state.buses.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.hullNumber} · {b.name}
                          </option>
                        ))}
                      </select>

                      {drv.assignedBusId && (
                        <button
                          type="button"
                          onClick={() => onAssignDriver(drv.assignedBusId!, null)}
                          className="px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-amber-50 hover:border-amber-300 hover:text-[#B45309] flex items-center gap-1 transition-colors"
                          title="Tarik sopir ke pool agar stamina cepat pulih"
                        >
                          <Coffee className="w-3 h-3" />
                          Istirahatkan
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bursa Rekrutmen */}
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
                          {cand.rank} · Skill {cand.skill} · Aman {cand.safety} · Stamina{' '}
                          {Math.round(cand.stamina)}%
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
                            onGoToFleetWorkshop();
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

      {/* Catatan Edukatif Aturan Stamina Realistis */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-600 leading-relaxed">
        <strong className="text-slate-800">Info Kelelahan Realistis:</strong> Stamina berkurang
        lebih cepat di jalan pegunungan, hujan/kabut, macet, serta dini hari (00.00–04.30). Bila
        stamina ≤ 24% atau jam setir beruntun mencapai 4 jam dalam kondisi lelah, sopir otomatis
        menepi di <strong>Rest Area</strong> (delay +35–60 menit) agar perjalanan tetap aman.
        Sopir yang ditarik ke <strong>Standby di Pool</strong> memulihkan stamina lebih cepat.
      </div>
    </div>
  );
}
