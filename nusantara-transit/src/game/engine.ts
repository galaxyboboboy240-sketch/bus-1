import {
  AGENT_COMMISSION_RATE,
  CHASSIS_SPECS,
  CITIES,
  DAILY_LOAN_INTEREST_RATE,
  DIESEL_BASE_PRICE,
  DRIVING_STYLE_META,
  ENGINE_TIERS,
  FUEL_TANK_TIERS,
  INITIAL_CASH,
  INITIAL_DRIVER_POOL,
  ROAD_TYPE_META,
  ROUTES,
  SAVE_STORAGE_KEY,
  SAVE_VERSION,
  SUSPENSION_TIERS,
  WEATHER_META,
  WEEKDAY_NAMES,
} from './constants';
import {
  Bus,
  BusComponents,
  ComputedBusStats,
  DailyLedger,
  Driver,
  GameStateSnapshot,
  OperationLog,
  Point,
  RoadIncident,
  Route,
  RouteRuntimeState,
  ServicePart,
  TrafficLevel,
  WeatherType,
} from './types';

export function getWeekdayName(day: number): string {
  return WEEKDAY_NAMES[Math.max(0, day - 1) % 7];
}

export function getStaminaStatus(stamina: number): {
  label: 'Prima' | 'Normal' | 'Lelah' | 'Sangat Lelah';
  barClass: string;
  textClass: string;
} {
  if (stamina < 28) {
    return { label: 'Sangat Lelah', barClass: 'bg-[#B91C1C]', textClass: 'text-[#B91C1C]' };
  }
  if (stamina < 50) {
    return { label: 'Lelah', barClass: 'bg-[#D97706]', textClass: 'text-[#B45309]' };
  }
  if (stamina < 75) {
    return { label: 'Normal', barClass: 'bg-[#0369A1]', textClass: 'text-[#0369A1]' };
  }
  return { label: 'Prima', barClass: 'bg-[#15803D]', textClass: 'text-[#15803D]' };
}

export function formatDriveDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h <= 0) return `${m}m`;
  if (m === 0) return `${h}j`;
  return `${h}j ${m}m`;
}

export function isWeekendDay(day: number): boolean {
  const idx = Math.max(0, day - 1) % 7;
  return idx === 5 || idx === 6;
}

export function getTimeDemandPeriod(day: number, minutesOfDay: number): {
  label: string;
  multiplier: number;
} {
  const hour = (minutesOfDay % 1440) / 60;
  const weekendBoost = isWeekendDay(day) ? 1.15 : 1.0;

  if (hour >= 16 && hour < 21.5) {
    return {
      label: isWeekendDay(day) ? 'Puncak Akhir Pekan' : 'Jam Sibuk AKAP Malam',
      multiplier: +(1.22 * weekendBoost).toFixed(2),
    };
  }
  if (hour >= 5.5 && hour < 9) {
    return {
      label: isWeekendDay(day) ? 'Pagi Libur Ramai' : 'Jam Sibuk Pagi',
      multiplier: +(1.12 * weekendBoost).toFixed(2),
    };
  }
  if (hour >= 0 && hour < 4.5) {
    return {
      label: 'Dini Hari Sepi',
      multiplier: +(0.68 * weekendBoost).toFixed(2),
    };
  }
  return {
    label: isWeekendDay(day) ? 'Akhir Pekan Ramai' : 'Arus Normal',
    multiplier: +(1.0 * weekendBoost).toFixed(2),
  };
}

export function getCorridorTraffic(
  route: Route,
  day: number,
  minutesOfDay: number,
  weather: WeatherType
): { level: TrafficLevel; label: string; speedFactor: number } {
  const hour = (minutesOfDay % 1440) / 60;
  const weekend = isWeekendDay(day);
  let score = 0;

  if ((hour >= 6 && hour < 9) || (hour >= 16.5 && hour < 20.5)) score += 2;
  else if (hour >= 9 && hour < 16.5) score += 1;

  if (weekend) score += 1;
  if (route.roadType === 'tol' || route.fromCityId === 'jakarta' || route.toCityId === 'jakarta') {
    score += 1;
  }
  if (route.roadType === 'feri' && weekend) score += 1;
  if (weather === 'hujan' || weather === 'kabut') score += 1;

  if (score >= 4) return { level: 'macet', label: 'Macet', speedFactor: 0.72 };
  if (score >= 2) return { level: 'padat', label: 'Padat', speedFactor: 0.88 };
  return { level: 'lancar', label: 'Lancar', speedFactor: 1.0 };
}

export function computeComponentCondition(c: BusComponents): number {
  return Math.max(5, Math.min(100, Math.round(c.tires * 0.36 + c.brakes * 0.34 + c.oil * 0.3)));
}

export function getServicePartCost(bus: Bus, part: ServicePart): number {
  const c = bus.components;
  if (part === 'tires') {
    return Math.max(120_000, Math.round(((100 - c.tires) * 9_500) / 25_000) * 25_000);
  }
  if (part === 'brakes') {
    return Math.max(100_000, Math.round(((100 - c.brakes) * 7_500) / 25_000) * 25_000);
  }
  if (part === 'oil') {
    return Math.max(100_000, Math.round(((100 - c.oil) * 6_500) / 25_000) * 25_000);
  }
  const totalMissing = (100 - c.tires) * 8_000 + (100 - c.brakes) * 6_500 + (100 - c.oil) * 5_500;
  return Math.max(150_000, Math.round(totalMissing / 50_000) * 50_000);
}

export function computeCrewAllowance(route: Route): number {
  return Math.round((85_000 + route.distanceKm * 420) / 5_000) * 5_000;
}

export function computeBusAppeal(bus: Bus): number {
  let bonus = 0;
  if (bus.hasStrobo) bonus += 0.03;
  if (bus.hasWingSpoiler) bonus += 0.02;
  if (bus.hasUprightExhaust) bonus += 0.02;
  if (bus.hornStyle === 'basuri') bonus += 0.04;
  if (bus.cleanliness >= 80) bonus += 0.04;
  else if (bus.cleanliness < 45) bonus -= 0.09;
  return bonus;
}

export function computePlannedLegMinutes(bus: Bus, route: Route): number {
  const stats = computeBusStats(bus);
  const roadMeta = ROAD_TYPE_META[route.roadType];
  const cruiseSpeed = Math.max(35, stats.maxSpeedKmh * roadMeta.speedFactor * 0.96);
  return Math.round((route.distanceKm / cruiseSpeed) * 60);
}

export function formatRupiah(amount: number, compact = false): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(Math.round(amount));
  if (compact) {
    if (abs >= 1_000_000_000) {
      return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
    }
    if (abs >= 1_000_000) {
      return `${sign}Rp ${(abs / 1_000_000).toFixed(abs >= 100_000_000 ? 0 : 1).replace('.', ',')} jt`;
    }
    if (abs >= 1_000) {
      return `${sign}Rp ${Math.round(abs / 1_000)} rb`;
    }
  }
  return `${sign}Rp ${abs.toLocaleString('id-ID')}`;
}

export function formatClock(minutesOfDay: number): string {
  const m = ((Math.floor(minutesOfDay) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatEta(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return 'Tiba';
  const total = Math.ceil(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} mnt`;
  return `${h} j ${m} m`;
}

export function getCityById(id: string) {
  return CITIES.find((c) => c.id === id);
}

export function getAllRoutes(customRoutes?: Route[]): Route[] {
  if (!customRoutes || customRoutes.length === 0) return ROUTES;
  return [...ROUTES, ...customRoutes];
}

export function getRouteById(id: string | null, customRoutes?: Route[]): Route | undefined {
  if (!id) return undefined;
  return ROUTES.find((r) => r.id === id) ?? customRoutes?.find((r) => r.id === id);
}

export function buildCustomRoute(fromCityId: string, toCityId: string): Route | null {
  if (!fromCityId || !toCityId || fromCityId === toCityId) return null;
  const from = getCityById(fromCityId);
  const to = getCityById(toCityId);
  if (!from || !to) return null;

  const pixelDist = Math.hypot(to.x - from.x, to.y - from.y);
  const sameIsland = from.island === to.island;
  // Kalibrasi jarak peta SVG ke kilometer nyata di Indonesia
  const rawKm = Math.round(pixelDist * (sameIsland ? 5.8 : 6.4));
  const distanceKm = Math.max(45, Math.min(2800, Math.round(rawKm / 5) * 5));

  const roadType: Route['roadType'] = !sameIsland
    ? 'feri'
    : from.island === 'Jawa' && distanceKm >= 85
    ? 'tol'
    : from.island === 'Sumatera' || from.island === 'Sulawesi' || from.island === 'Kalimantan'
    ? distanceKm > 380
      ? 'pegunungan'
      : 'nasional'
    : 'nasional';

  const tollFee =
    roadType === 'tol'
      ? Math.round((distanceKm * 760) / 5_000) * 5_000
      : roadType === 'nasional' && from.island === 'Jawa'
      ? Math.round((distanceKm * 300) / 5_000) * 5_000
      : 0;

  const ferryFee =
    roadType === 'feri'
      ? Math.max(250_000, Math.round((220_000 + distanceKm * 780) / 10_000) * 10_000)
      : 0;

  const baseFarePerKm =
    roadType === 'feri' ? 680 : roadType === 'pegunungan' ? 640 : roadType === 'tol' ? 610 : 590;
  const recommendedFare = Math.max(
    55_000,
    Math.round((25_000 + distanceKm * baseFarePerKm + (ferryFee > 0 ? 45_000 : 0)) / 5_000) * 5_000
  );

  const avgMarket = (from.marketSize + to.marketSize) / 2;
  const dailyDemand = Math.max(22, Math.min(54, Math.round(24 + avgMarket * 6)));

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const curveShift = !sameIsland ? Math.min(18, pixelDist * 0.08) : 0;
  const nx = pixelDist > 0 ? -dy / pixelDist : 0;
  const ny = pixelDist > 0 ? dx / pixelDist : 0;
  const mid1: Point = {
    x: Math.round((from.x + dx * 0.33 + nx * curveShift) * 10) / 10,
    y: Math.round((from.y + dy * 0.33 + ny * curveShift) * 10) / 10,
  };
  const mid2: Point = {
    x: Math.round((from.x + dx * 0.67 + nx * curveShift) * 10) / 10,
    y: Math.round((from.y + dy * 0.67 + ny * curveShift) * 10) / 10,
  };

  return {
    id: `custom-${fromCityId}-${toCityId}`,
    fromCityId,
    toCityId,
    distanceKm,
    roadType,
    tollFee,
    ferryFee,
    dailyDemand,
    recommendedFare,
    unlockCost: 0,
    defaultUnlocked: true,
    waypoints: [
      { x: from.x, y: from.y },
      mid1,
      mid2,
      { x: to.x, y: to.y },
    ],
    ferrySegmentIndices: roadType === 'feri' ? [0, 3] : undefined,
  };
}

export function getRouteLabel(route: Route, direction: 'outbound' | 'inbound' = 'outbound'): string {
  const from = getCityById(direction === 'outbound' ? route.fromCityId : route.toCityId);
  const to = getCityById(direction === 'outbound' ? route.toCityId : route.fromCityId);
  return `${from?.name ?? route.fromCityId} → ${to?.name ?? route.toCityId}`;
}

export const ROUTE_CHECKPOINTS: Record<string, string[]> = {
  'jkt-bdg': ['Terminal Pulo Gebang', 'Tol Cikampek / Cikarang', 'Tol Cipularang (Purwakarta)', 'Padalarang', 'Terminal Leuwi Panjang'],
  'jkt-smg': ['Jakarta', 'Subang / Cipali', 'Cirebon', 'Tegal / Pemalang', 'Pekalongan', 'Terminal Mangkang'],
  'smg-yog': ['Semarang', 'Bawen / Ambarawa', 'Secang / Magelang', 'Terminal Giwangan'],
  'bdg-yog': ['Bandung', 'Garut / Tasikmalaya', 'Banjar / Majenang', 'Kebumen / Purworejo', 'Yogyakarta'],
  'smg-sby': ['Semarang', 'Salatiga / Boyolali', 'Sragen / Ngawi', 'Nganjuk / Mojokerto', 'Terminal Bungurasih'],
  'yog-sby': ['Yogyakarta', 'Klaten / Solo', 'Madiun / Caruban', 'Jombang / Mojokerto', 'Terminal Bungurasih'],
  'sby-bwi': ['Surabaya', 'Pasuruan / Probolinggo', 'Besuki / Situbondo', 'Ketapang Banyuwangi'],
  'bwi-dps': ['Pelabuhan Ketapang', 'Selat Bali (Feri)', 'Pelabuhan Gilimanuk', 'Tabanan', 'Terminal Mengwi'],
  'sby-dps': ['Surabaya', 'Probolinggo / Situbondo', 'Ketapang', 'Selat Bali (Feri)', 'Gilimanuk / Tabanan', 'Denpasar'],
  'jkt-lpg': ['Jakarta', 'Serang / Cilegon', 'Selat Sunda (Feri)', 'Pelabuhan Bakauheni', 'Bandar Lampung'],
  'lpg-plb': ['Bandar Lampung', 'Terbanggi Besar', 'Mesuji / Kayuagung', 'Ogan Ilir', 'Terminal Alang-Alang Lebar'],
  'plb-pdg': ['Palembang', 'Lahat / Lubuklinggau', 'Bangko / Muara Bungo', 'Solok', 'Terminal Anak Air'],
  'pdg-mdn': ['Padang', 'Bukittinggi / Pasaman', 'Padang Sidempuan', 'Rantauprapat / Tebing Tinggi', 'Terminal Amplas'],
  'jkt-ptk': ['Pelabuhan Tanjung Priok', 'Laut Jawa (Feri Utara)', 'Laut Jawa (Karimata)', 'Pelabuhan Dwikora Pontianak'],
  'ptk-bpp': ['Pontianak', 'Sintang / Nanga Pinoh', 'Pangkalan Bun / Sampit', 'Palangkaraya / Banjarmasin', 'Balikpapan'],
  'bpp-mks': ['Pelabuhan Semayang', 'Selat Makassar (Feri)', 'Selat Makassar (Tengah)', 'Pelabuhan Soekarno-Hatta'],
  'mks-plu': ['Makassar', 'Parepare / Pinrang', 'Mamuju / Pasangkayu', 'Donggala', 'Terminal Tipo Palu'],
  'plu-mnd': ['Palu', 'Parigi / Tolitoli', 'Gorontalo', 'Kotamobagu', 'Terminal Malalayang'],
  'sby-mks': ['Pelabuhan Tanjung Perak', 'Laut Jawa Timur', 'Laut Flores (Feri)', 'Pelabuhan Makassar'],
};

export function getBusLiveLocation(bus: Bus, route: Route | undefined): {
  landmark: string;
  kmDone: number;
  kmTotal: number;
  progressPct: number;
  statusTag: string;
} {
  if (!route || bus.status === 'siap') {
    return {
      landmark: 'Pool Utama Jakarta (Siaga)',
      kmDone: 0,
      kmTotal: route?.distanceKm ?? 0,
      progressPct: 0,
      statusTag: 'Standby',
    };
  }
  const rawList = ROUTE_CHECKPOINTS[route.id];
  const checkpoints =
    rawList && rawList.length >= 2
      ? bus.direction === 'outbound'
        ? rawList
        : [...rawList].reverse()
      : [
          getCityById(bus.direction === 'outbound' ? route.fromCityId : route.toCityId)?.name ?? 'Asal',
          getCityById(bus.direction === 'outbound' ? route.toCityId : route.fromCityId)?.name ?? 'Tujuan',
        ];
  const p = Math.max(0, Math.min(1, bus.progress));
  const idx = Math.min(checkpoints.length - 1, Math.floor(p * checkpoints.length));
  const kmDone = Math.round(route.distanceKm * p);
  const progressPct = Math.round(p * 100);
  const statusTag =
    bus.status === 'feri'
      ? 'Di Kapal Feri'
      : bus.status === 'isi_bbm'
      ? 'SPBU Rest Area'
      : bus.status === 'istirahat'
      ? 'Istirahat Sopir'
      : bus.status === 'gangguan'
      ? 'Tertahan'
      : bus.status === 'perbaikan'
      ? 'Bengkel'
      : 'Melaju';
  return {
    landmark: checkpoints[idx],
    kmDone,
    kmTotal: route.distanceKm,
    progressPct,
    statusTag,
  };
}

export function splitPolylineAtProgress(
  points: Point[],
  t: number
): { traveled: Point[]; remaining: Point[] } {
  if (points.length < 2) return { traveled: points, remaining: points };
  const clamped = Math.max(0, Math.min(1, t));
  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const len = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    segLengths.push(len);
    totalLen += len;
  }
  if (totalLen === 0) return { traveled: [points[0]], remaining: [points[points.length - 1]] };

  const target = clamped * totalLen;
  let acc = 0;
  for (let i = 0; i < segLengths.length; i++) {
    if (acc + segLengths[i] >= target || i === segLengths.length - 1) {
      const ratio = segLengths[i] > 0 ? Math.max(0, Math.min(1, (target - acc) / segLengths[i])) : 0;
      const p1 = points[i];
      const p2 = points[i + 1];
      const mid: Point = {
        x: p1.x + (p2.x - p1.x) * ratio,
        y: p1.y + (p2.y - p1.y) * ratio,
      };
      return {
        traveled: [...points.slice(0, i + 1), mid],
        remaining: [mid, ...points.slice(i + 1)],
      };
    }
    acc += segLengths[i];
  }
  return { traveled: points, remaining: [] };
}

export function computeBusStats(bus: Bus): ComputedBusStats {
  const spec = CHASSIS_SPECS[bus.chassisId];
  const engineBonusSpeed = [0, 9, 18, 28, 38][bus.upgrades.engine - 1] ?? 0;
  const engineFuelPenalty = [1, 1.04, 1.08, 1.12, 1.16][bus.upgrades.engine - 1] ?? 1;

  const tankBonusLiters = [0, 60, 130, 210, 300][bus.upgrades.fuelTank - 1] ?? 0;
  const tankEfficiencyFactor = [1, 0.92, 0.85, 0.78, 0.71][bus.upgrades.fuelTank - 1] ?? 1;

  const suspensionWearMultiplier = [1, 0.82, 0.66, 0.52, 0.38][bus.upgrades.suspension - 1] ?? 1;
  const suspensionComfortBonus = [0, 4, 8, 12, 16][bus.upgrades.suspension - 1] ?? 0;

  const styleMeta = DRIVING_STYLE_META[bus.drivingStyle ?? 'normal'];
  const maxSpeedKmh = spec.baseSpeedKmh + engineBonusSpeed;
  const tankCapacityLiters = spec.baseTankLiters + tankBonusLiters;
  const fuelPerKm = +(spec.baseConsumptionLPerKm * engineFuelPenalty * tankEfficiencyFactor).toFixed(3);
  const comfort = Math.max(25, Math.min(100, spec.baseComfort + suspensionComfortBonus + styleMeta.comfortBonus));
  const maintenancePerDay = Math.round(
    spec.dailyMaintenanceBase * (1 + (bus.upgrades.engine - 1) * 0.06) * (0.85 + suspensionWearMultiplier * 0.15)
  );
  const maxRangeKm = Math.round(tankCapacityLiters / Math.max(0.05, fuelPerKm));

  return {
    maxSpeedKmh,
    tankCapacityLiters,
    fuelPerKm,
    comfort,
    wearResistance: suspensionWearMultiplier,
    maintenancePerDay,
    maxRangeKm,
    seats: spec.seats,
  };
}

export function getUpgradeTier(kind: 'engine' | 'fuelTank' | 'suspension', level: number) {
  const arr = kind === 'engine' ? ENGINE_TIERS : kind === 'fuelTank' ? FUEL_TANK_TIERS : SUSPENSION_TIERS;
  return arr[Math.max(0, Math.min(arr.length - 1, level - 1))];
}

export function computeFareDemandFactor(
  fare: number,
  recommendedFare: number,
  comfort: number,
  reputation: number
): number {
  const priceRatio = fare / Math.max(10_000, recommendedFare);
  // Toleransi tarif naik bila kenyamanan & reputasi tinggi
  const comfortBonus = (comfort - 60) * 0.004;
  const repBonus = (reputation - 50) * 0.003;
  const effectiveRatio = priceRatio - comfortBonus - repBonus;

  let factor = 1.0;
  if (effectiveRatio <= 0.85) factor = 1.18;
  else if (effectiveRatio <= 1.0) factor = 1.0 + (1.0 - effectiveRatio) * 0.8;
  else if (effectiveRatio <= 1.25) factor = 1.0 - (effectiveRatio - 1.0) * 1.45;
  else factor = Math.max(0.18, 0.64 - (effectiveRatio - 1.25) * 1.6);

  return Math.max(0.15, Math.min(1.25, factor));
}

export function computeEstimatedTripPassengers(
  route: Route,
  fare: number,
  bus: Bus,
  reputation: number,
  day = 1,
  minutesOfDay = 480
): number {
  const stats = computeBusStats(bus);
  const fareFactor = computeFareDemandFactor(fare, route.recommendedFare, stats.comfort, reputation);
  const timeFactor = getTimeDemandPeriod(day, minutesOfDay).multiplier;
  const appealFactor = 1 + computeBusAppeal(bus);
  const conditionFactor = bus.condition < 40 ? 0.78 : bus.condition < 65 ? 0.92 : 1.0;
  const raw = Math.round(route.dailyDemand * fareFactor * timeFactor * appealFactor * conditionFactor);
  return Math.max(4, Math.min(stats.seats, raw));
}

export function getPointOnPolyline(
  points: Point[],
  t: number
): { x: number; y: number; angleDeg: number } {
  if (points.length < 2) {
    return { x: points[0]?.x ?? 0, y: points[0]?.y ?? 0, angleDeg: 0 };
  }
  const clamped = Math.max(0, Math.min(1, t));
  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const dx = points[i + 1].x - points[i].x;
    const dy = points[i + 1].y - points[i].y;
    const len = Math.hypot(dx, dy);
    segLengths.push(len);
    totalLen += len;
  }
  if (totalLen === 0) return { x: points[0].x, y: points[0].y, angleDeg: 0 };

  let target = clamped * totalLen;
  for (let i = 0; i < segLengths.length; i++) {
    if (target <= segLengths[i] || i === segLengths.length - 1) {
      const ratio = segLengths[i] > 0 ? target / segLengths[i] : 0;
      const p1 = points[i];
      const p2 = points[i + 1];
      const x = p1.x + (p2.x - p1.x) * ratio;
      const y = p1.y + (p2.y - p1.y) * ratio;
      const angleDeg = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
      return { x, y, angleDeg };
    }
    target -= segLengths[i];
  }
  const last = points[points.length - 1];
  return { x: last.x, y: last.y, angleDeg: 0 };
}

export function isOnFerrySegment(route: Route, t: number): boolean {
  if (!route.ferrySegmentIndices) return false;
  const [startIdx, endIdx] = route.ferrySegmentIndices;
  const pts = route.waypoints;
  if (pts.length < 2) return false;
  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    segLengths.push(len);
    totalLen += len;
  }
  if (totalLen === 0) return false;
  let accStart = 0;
  let accEnd = 0;
  for (let i = 0; i < segLengths.length; i++) {
    if (i < startIdx) accStart += segLengths[i];
    if (i < endIdx) accEnd += segLengths[i];
  }
  return t >= accStart / totalLen && t <= accEnd / totalLen;
}

export function emptyLedger(day: number): DailyLedger {
  return {
    day,
    ticketRevenue: 0,
    charterRevenue: 0,
    fuelExpense: 0,
    tollFerryExpense: 0,
    maintenanceExpense: 0,
    agentCommissionExpense: 0,
    crewAllowanceExpense: 0,
    loanInterestExpense: 0,
    incidentExpense: 0,
    upgradePurchaseExpense: 0,
    tripsCompleted: 0,
    passengersCarried: 0,
  };
}

export function ledgerOperatingExpense(l: DailyLedger): number {
  return (
    l.fuelExpense +
    l.tollFerryExpense +
    l.maintenanceExpense +
    (l.agentCommissionExpense ?? 0) +
    (l.crewAllowanceExpense ?? 0) +
    (l.loanInterestExpense ?? 0) +
    l.incidentExpense
  );
}

export function ledgerProfit(l: DailyLedger): number {
  return l.ticketRevenue + l.charterRevenue - (ledgerOperatingExpense(l) + l.upgradePurchaseExpense);
}

export function ledgerOperatingProfit(l: DailyLedger): number {
  return l.ticketRevenue + l.charterRevenue - ledgerOperatingExpense(l);
}

export function addLog(
  logs: OperationLog[],
  day: number,
  minutesOfDay: number,
  category: OperationLog['category'],
  message: string,
  amountDelta?: number
): OperationLog[] {
  const entry: OperationLog = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    day,
    timeText: formatClock(minutesOfDay),
    category,
    message,
    amountDelta,
  };
  return [entry, ...logs].slice(0, 60);
}

export function createInitialState(companyName = 'PO Nusantara Jaya'): GameStateSnapshot {
  const routeStates: Record<string, RouteRuntimeState> = {};
  for (const r of ROUTES) {
    routeStates[r.id] = {
      routeId: r.id,
      unlocked: true,
      fare: r.recommendedFare,
      autoLoop: true,
    };
  }

  const candidateDrivers: Driver[] = INITIAL_DRIVER_POOL.map((d) => ({
    ...d,
    assignedBusId: null,
  }));

  const initialLogs = addLog(
    [],
    1,
    420,
    'keuangan',
    `${companyName} berdiri dengan modal awal Rp 4,00 M. Silakan beli bus pertama di Dealer dan rekrut sopir.`
  );

  return {
    version: SAVE_VERSION,
    companyName: companyName.trim() || 'PO Nusantara Jaya',
    cash: INITIAL_CASH,
    reputation: 60,
    day: 1,
    minutesOfDay: 420, // 07:00
    totalPassengers: 0,
    totalTrips: 0,
    loanTaken: false,
    loanAmountOwed: 0,
    soundEnabled: true,
    dieselPricePerLiter: DIESEL_BASE_PRICE,
    previousDieselPrice: DIESEL_BASE_PRICE,
    weather: 'cerah',
    weatherHoursRemaining: 4.5,
    cities: CITIES,
    buses: [],
    drivers: [],
    availableDrivers: candidateDrivers,
    routeStates,
    customRoutes: [],
    activeIncidents: [],
    ledgerHistory: [],
    currentLedger: emptyLedger(1),
    logs: initialLogs,
    nextIncidentCooldown: 110,
    nextBusSequence: 1,
    tutorialDismissed: false,
  };
}

export function loadSavedState(): GameStateSnapshot | null {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameStateSnapshot;
    if (!parsed || parsed.version !== SAVE_VERSION || !Array.isArray(parsed.buses)) {
      return null;
    }
    // Migrasi aman untuk save versi sebelumnya tanpa aksesoris/sopir/komponen/cuaca
    const rawDrivers: Driver[] = Array.isArray(parsed.drivers)
      ? parsed.drivers
      : [
          { ...INITIAL_DRIVER_POOL[0], assignedBusId: parsed.buses[0]?.id ?? null },
          ...(parsed.buses[1] ? [{ ...INITIAL_DRIVER_POOL[1], assignedBusId: parsed.buses[1].id }] : []),
        ];
    const drivers: Driver[] = rawDrivers.map((d) => ({
      ...d,
      stamina: typeof d.stamina === 'number' ? d.stamina : 90,
      continuousDriveMinutes:
        typeof d.continuousDriveMinutes === 'number' ? d.continuousDriveMinutes : 0,
      dailyDriveMinutes: typeof d.dailyDriveMinutes === 'number' ? d.dailyDriveMinutes : 0,
    }));
    const hiredIds = new Set(drivers.map((d) => d.id));
    const availableDrivers: Driver[] = (
      Array.isArray(parsed.availableDrivers)
        ? parsed.availableDrivers
        : INITIAL_DRIVER_POOL.filter((d) => !hiredIds.has(d.id)).map((d) => ({
            ...d,
            assignedBusId: null,
          }))
    ).map((d) => ({
      ...d,
      stamina: typeof d.stamina === 'number' ? d.stamina : 92,
      continuousDriveMinutes: 0,
      dailyDriveMinutes: 0,
    }));

    const buses: Bus[] = parsed.buses.map((b, idx) => {
      const baseCond = typeof b.condition === 'number' ? b.condition : 90;
      const components: BusComponents = b.components ?? {
        tires: baseCond,
        brakes: baseCond,
        oil: baseCond,
      };
      return {
        ...b,
        rimColor: b.rimColor ?? '#D0D7E2',
        hasStrobo: typeof b.hasStrobo === 'boolean' ? b.hasStrobo : idx === 0,
        hasWingSpoiler: typeof b.hasWingSpoiler === 'boolean' ? b.hasWingSpoiler : idx === 0,
        hasUprightExhaust: typeof b.hasUprightExhaust === 'boolean' ? b.hasUprightExhaust : false,
        hornStyle: b.hornStyle ?? (idx === 0 ? 'basuri' : 'standar'),
        cleanliness: typeof b.cleanliness === 'number' ? b.cleanliness : 85,
        driverId: b.driverId !== undefined ? b.driverId : drivers[idx]?.id ?? null,
        components,
        condition: computeComponentCondition(components),
        drivingStyle: b.drivingStyle ?? 'normal',
        onTimeTrips: typeof b.onTimeTrips === 'number' ? b.onTimeTrips : b.totalTrips ?? 0,
        lateTrips: typeof b.lateTrips === 'number' ? b.lateTrips : 0,
        legElapsedMinutes: typeof b.legElapsedMinutes === 'number' ? b.legElapsedMinutes : 0,
        legPlannedMinutes: typeof b.legPlannedMinutes === 'number' ? b.legPlannedMinutes : 180,
      };
    });

    const migrateLedger = (l: DailyLedger): DailyLedger => ({
      ...l,
      agentCommissionExpense: typeof l.agentCommissionExpense === 'number' ? l.agentCommissionExpense : 0,
      crewAllowanceExpense: typeof l.crewAllowanceExpense === 'number' ? l.crewAllowanceExpense : 0,
      loanInterestExpense: typeof l.loanInterestExpense === 'number' ? l.loanInterestExpense : 0,
    });

    const customRoutes: Route[] = Array.isArray(parsed.customRoutes) ? parsed.customRoutes : [];
    const routeStates: Record<string, RouteRuntimeState> = { ...(parsed.routeStates ?? {}) };
    for (const r of [...ROUTES, ...customRoutes]) {
      routeStates[r.id] = {
        routeId: r.id,
        unlocked: true,
        fare: routeStates[r.id]?.fare ?? r.recommendedFare,
        autoLoop: routeStates[r.id]?.autoLoop !== false,
      };
    }

    return {
      ...parsed,
      cities: CITIES,
      routeStates,
      customRoutes,
      buses,
      drivers,
      availableDrivers,
      previousDieselPrice: parsed.previousDieselPrice ?? parsed.dieselPricePerLiter ?? DIESEL_BASE_PRICE,
      weather: parsed.weather ?? 'cerah',
      weatherHoursRemaining: typeof parsed.weatherHoursRemaining === 'number' ? parsed.weatherHoursRemaining : 4,
      currentLedger: migrateLedger(parsed.currentLedger ?? emptyLedger(parsed.day ?? 1)),
      ledgerHistory: Array.isArray(parsed.ledgerHistory) ? parsed.ledgerHistory.map(migrateLedger) : [],
      tutorialDismissed: Boolean(parsed.tutorialDismissed),
    };
  } catch {
    return null;
  }
}

export function saveState(state: GameStateSnapshot): void {
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Abaikan bila quota penuh
  }
}

export function clearSavedState(): void {
  try {
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Abaikan
  }
}

function buildRandomIncident(
  state: GameStateSnapshot,
  bus: Bus,
  route: Route,
  driver?: Driver
): RoadIncident {
  const routeLabel = getRouteLabel(route, bus.direction);
  const rand = Math.random();
  const id = `inc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  // 1. Insiden dipicu kondisi nyata sopir (kelelahan)
  if (driver && driver.stamina < 45 && rand < 0.65) {
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'sopir',
      title: `Sopir Kelelahan (${driver.name})`,
      description: `Stamina ${driver.name} tersisa ${Math.round(driver.stamina)}%. Sangat disarankan istirahat di Rest Area.`,
      remainingSeconds: 26,
      defaultOptionId: 'rest_area',
      options: [
        {
          id: 'rest_area',
          label: 'Istirahat 45 Menit di Rest Area',
          detail: 'Gratis · Stamina pulih, reputasi keselamatan +2',
          cost: 0,
          delayMinutes: 45,
          conditionDelta: 0,
          reputationDelta: 2,
        },
        {
          id: 'coffee_push',
          label: 'Lanjut Jalan Sambil Beli Kopi',
          detail: 'Biaya Rp 50.000 · Tiba tepat waktu, risiko reputasi -3',
          cost: 50_000,
          delayMinutes: 10,
          conditionDelta: -6,
          reputationDelta: -3,
        },
      ],
    };
  }

  // 2. Insiden dipicu ban / rem aus
  if ((bus.components.tires < 48 || bus.components.brakes < 48) && rand < 0.62) {
    const isBrake = bus.components.brakes < bus.components.tires;
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'mekanik',
      title: isBrake ? 'Kampas Rem Panas & Kurang Pakem' : 'Ban Aus / Kempes di Jalur',
      description: isBrake
        ? `Indikasi kampas rem ${bus.hullNumber} menurun (${Math.round(bus.components.brakes)}%) pada koridor ${routeLabel}.`
        : `Tekanan ban ${bus.hullNumber} drop (${Math.round(bus.components.tires)}%) di jalur ${routeLabel}.`,
      remainingSeconds: 26,
      defaultOptionId: 'crew_fix',
      options: [
        {
          id: 'mobile_mech',
          label: isBrake ? 'Panggil Mekanik & Ganti Kampas' : 'Tambal / Ganti Ban Cadangan Resmi',
          detail: 'Biaya Rp 750.000 · Kondisi komponen +24%, tunda singkat',
          cost: 750_000,
          delayMinutes: 25,
          conditionDelta: 24,
          reputationDelta: 1,
        },
        {
          id: 'crew_fix',
          label: 'Penanganan Darurat & Jalan Pelan',
          detail: 'Gratis · Kondisi -6%, tunda ~1 jam 10 mnt',
          cost: 0,
          delayMinutes: 70,
          conditionDelta: -6,
          reputationDelta: -2,
        },
      ],
    };
  }

  // 3. Razia Dishub / Uji KIR jika kondisi kurang atau gaya cepat
  if ((bus.drivingStyle === 'cepat' || bus.condition < 60) && rand < 0.34) {
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'razia',
      title: 'Pemeriksaan Dishub & Uji Kelaikan',
      description: `Petugas memeriksa surat trayek, kecepatan, dan kondisi rem ${bus.hullNumber} di ${routeLabel}.`,
      remainingSeconds: 25,
      defaultOptionId: 'patuh',
      options: [
        {
          id: 'patuh',
          label: 'Kooperatif & Lakukan Cek Lengkap',
          detail: bus.condition >= 60 ? 'Lolos pemeriksaan · Tunda 20 mnt, reputasi +1' : 'Denda ringan Rp 350.000 · Tunda 35 mnt',
          cost: bus.condition >= 60 ? 0 : 350_000,
          delayMinutes: bus.condition >= 60 ? 20 : 35,
          conditionDelta: 0,
          reputationDelta: bus.condition >= 60 ? 1 : -1,
        },
        {
          id: 'bayar_denda',
          label: 'Selesaikan Tilang Administrasi',
          detail: 'Biaya Rp 500.000 · Segera melanjutkan jalan',
          cost: 500_000,
          delayMinutes: 10,
          conditionDelta: 0,
          reputationDelta: -2,
        },
      ],
    };
  }

  // 4. Istirahat Makan Khas Bus AKAP
  if (rand < 0.44 && route.distanceKm >= 240) {
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'restarea',
      title: 'Jadwal Istirahat Makan di Rest Area',
      description: `Penumpang ${bus.hullNumber} tiba di titik singgah rumah makan jalur ${routeLabel}.`,
      remainingSeconds: 24,
      defaultOptionId: 'rm_standar',
      options: [
        {
          id: 'rm_premium',
          label: 'RM Rekanan Prasmanan Bersih',
          detail: 'Biaya kupon Rp 280.000 · Reputasi +3, stamina sopir +18',
          cost: 280_000,
          delayMinutes: 35,
          conditionDelta: 0,
          reputationDelta: 3,
        },
        {
          id: 'rm_standar',
          label: 'Rest Area Reguler',
          detail: 'Gratis · Tunda 30 mnt, stamina sopir +10',
          cost: 0,
          delayMinutes: 30,
          conditionDelta: 0,
          reputationDelta: 0,
        },
      ],
    };
  }

  // 5. Feri & Gelombang Tinggi
  if (route.roadType === 'feri' && (state.weather === 'gelombang' || rand < 0.58)) {
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'feri',
      title: state.weather === 'gelombang' ? 'Antrean & Gelombang Tinggi Dermaga' : 'Antrean Panjang Dermaga Feri',
      description: `Armada ${bus.hullNumber} tertahan antrean masuk kapal penyeberangan di koridor ${routeLabel}.`,
      remainingSeconds: 28,
      defaultOptionId: 'wait',
      options: [
        {
          id: 'priority',
          label: 'Tiket Jalur Prioritas',
          detail: 'Biaya Rp 450.000 · Tanpa penundaan, reputasi +1',
          cost: 450_000,
          delayMinutes: 0,
          conditionDelta: 0,
          reputationDelta: 1,
        },
        {
          id: 'wait',
          label: 'Ikut Antrean Reguler',
          detail: 'Gratis · Tunda ~1 jam 15 menit',
          cost: 0,
          delayMinutes: 75,
          conditionDelta: 0,
          reputationDelta: -1,
        },
      ],
    };
  }

  // 6. Operan penumpang kerja sama PO lain
  if (rand >= 0.84) {
    const bonus = Math.round((route.recommendedFare * 4 + 280_000) / 25_000) * 25_000;
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'operan',
      title: 'Operan Penumpang Agen Lokal',
      description: `PO rekanan di jalur ${routeLabel} menitipkan 5 penumpang tambahan dengan potongan cepat.`,
      remainingSeconds: 24,
      defaultOptionId: 'skip',
      options: [
        {
          id: 'accept_operan',
          label: 'Terima Operan (+5 Penumpang)',
          detail: `Pendapatan +${formatRupiah(bonus, true)} · Tunda 15 mnt`,
          cost: -bonus,
          delayMinutes: 15,
          conditionDelta: -1,
          reputationDelta: 1,
        },
        {
          id: 'skip',
          label: 'Langsung Jalan Sesuai Jadwal',
          detail: 'Tanpa tambahan beban maupun penundaan',
          cost: 0,
          delayMinutes: 0,
          conditionDelta: 0,
          reputationDelta: 0,
        },
      ],
    };
  }

  if (rand < 0.25) {
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'macet',
      title: 'Kemacetan Padat di Jalur Utama',
      description: `Terjadi penyempitan lajur dan perbaikan jalan pada perjalanan ${routeLabel}.`,
      remainingSeconds: 26,
      defaultOptionId: 'stay',
      options: [
        {
          id: 'detour',
          label: 'Alihkan ke Jalur Tol / Lingkar',
          detail: 'Biaya Rp 260.000 · Solar -12 L, tiba tepat waktu',
          cost: 260_000,
          delayMinutes: 0,
          conditionDelta: 0,
          reputationDelta: 1,
          fuelDelta: -12,
        },
        {
          id: 'stay',
          label: 'Tunggu Arus Normal',
          detail: 'Gratis · Tunda ~1 jam, reputasi -1',
          cost: 0,
          delayMinutes: 60,
          conditionDelta: -2,
          reputationDelta: -1,
        },
      ],
    };
  }

  if (rand < 0.5) {
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'mekanik',
      title: 'Indikasi Ban Aus / Overheat Ringan',
      description: `Kru ${bus.hullNumber} melaporkan getaran kaki-kaki dan suhu mesin naik di ${routeLabel}.`,
      remainingSeconds: 26,
      defaultOptionId: 'crew_fix',
      options: [
        {
          id: 'mobile_mech',
          label: 'Panggil Mekanik Keliling',
          detail: 'Biaya Rp 650.000 · Kondisi +12%, tunda singkat',
          cost: 650_000,
          delayMinutes: 25,
          conditionDelta: 12,
          reputationDelta: 1,
        },
        {
          id: 'crew_fix',
          label: 'Penanganan Darurat Kru',
          detail: 'Gratis · Kondisi -6%, tunda ~55 menit',
          cost: 0,
          delayMinutes: 55,
          conditionDelta: -6,
          reputationDelta: -2,
        },
      ],
    };
  }

  if (rand < 0.74) {
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'cuaca',
      title: 'Hujan Lebat & Angin Samping',
      description: `Jarak pandang terbatas pada segmen ${routeLabel}. Utamakan keselamatan penumpang?`,
      remainingSeconds: 25,
      defaultOptionId: 'slow',
      options: [
        {
          id: 'slow',
          label: 'Turunkan Kecepatan Aman',
          detail: 'Gratis · Tunda ~45 mnt, reputasi keselamatan +2',
          cost: 0,
          delayMinutes: 45,
          conditionDelta: 0,
          reputationDelta: 2,
        },
        {
          id: 'push',
          label: 'Pertahankan Jadwal Normal',
          detail: 'Risiko keausan -8%, reputasi -2',
          cost: 0,
          delayMinutes: 0,
          conditionDelta: -8,
          reputationDelta: -2,
        },
      ],
    };
  }

  const bonus = Math.round((route.recommendedFare * 6 + 950_000) / 50_000) * 50_000;
  return {
    id,
    busId: bus.id,
    busHullNumber: bus.hullNumber,
    routeId: route.id,
    routeLabel,
    category: 'charter',
    title: 'Permintaan Rombongan Khusus',
    description: `Agen wisata lokal menawarkan tambahan muatan paket & rombongan di rute ${routeLabel}.`,
    remainingSeconds: 24,
    defaultOptionId: 'decline',
    options: [
      {
        id: 'accept',
        label: 'Terima Muatan Tambahan',
        detail: `Pendapatan +${formatRupiah(bonus, true)} · Tunda 25 mnt, solar -10 L`,
        cost: -bonus,
        delayMinutes: 25,
        conditionDelta: -3,
        reputationDelta: 2,
        fuelDelta: -10,
      },
      {
        id: 'decline',
        label: 'Tetap Sesuai Jadwal Reguler',
        detail: 'Tanpa tambahan biaya maupun penundaan',
        cost: 0,
        delayMinutes: 0,
        conditionDelta: 0,
        reputationDelta: 0,
      },
    ],
  };
}

export interface ArrivalEvent {
  busId: string;
  busHullNumber: string;
  busName: string;
  destinationName: string;
  routeLabel: string;
  passengers: number;
  netProfit: number;
  onTime: boolean;
}

export interface RestStopEvent {
  busId: string;
  busHullNumber: string;
  driverName: string;
  landmark: string;
  delayMinutes: number;
  reason: 'kritis' | 'aturan_4jam';
}

export interface TickEvents {
  revenueEarned: number;
  incidentSpawned: boolean;
  tripCompletedCount: number;
  dayRolledOver: boolean;
  arrivals: ArrivalEvent[];
  restStops: RestStopEvent[];
  toast?: string;
}

// 1 detik waktu nyata pada 1x = 3 menit waktu simulasi (8 menit nyata = 1 hari game)
export const GAME_MINUTES_PER_REAL_SECOND_AT_1X = 3;

export function tickSimulation(
  state: GameStateSnapshot,
  realDtSeconds: number,
  speedMultiplier: number
): { next: GameStateSnapshot; events: TickEvents } {
  const events: TickEvents = {
    revenueEarned: 0,
    incidentSpawned: false,
    tripCompletedCount: 0,
    dayRolledOver: false,
    arrivals: [],
    restStops: [],
  };

  if (speedMultiplier <= 0 || realDtSeconds <= 0) {
    return { next: state, events };
  }

  const dtSimMinutes = realDtSeconds * GAME_MINUTES_PER_REAL_SECOND_AT_1X * speedMultiplier;
  let cash = state.cash;
  let reputation = state.reputation;
  let totalPassengers = state.totalPassengers;
  let totalTrips = state.totalTrips;
  let day = state.day;
  let minutesOfDay = state.minutesOfDay + dtSimMinutes;
  let currentLedger = { ...state.currentLedger };
  let ledgerHistory = state.ledgerHistory;
  let logs = state.logs;
  let dieselPricePerLiter = state.dieselPricePerLiter;
  let previousDieselPrice = state.previousDieselPrice;
  let weather: WeatherType = state.weather;
  let weatherHoursRemaining = state.weatherHoursRemaining - dtSimMinutes / 60;
  let loanAmountOwed = state.loanAmountOwed;
  const drivers: Driver[] = state.drivers.map((d) => ({ ...d }));

  // Pergantian cuaca dinamis tiap 3.5 - 6 jam simulasi
  if (weatherHoursRemaining <= 0) {
    const roll = Math.random();
    const nextWeather: WeatherType =
      roll < 0.52 ? 'cerah' : roll < 0.78 ? 'hujan' : roll < 0.9 ? 'kabut' : 'gelombang';
    if (nextWeather !== weather) {
      weather = nextWeather;
      const wLabel = WEATHER_META[weather].label;
      logs = addLog(logs, day, minutesOfDay, 'perjalanan', `Prakiraan cuaca berganti menjadi ${wLabel}.`);
      events.toast = `Cuaca berubah: ${wLabel}`;
    }
    weatherHoursRemaining = 3.5 + Math.random() * 2.5;
  }

  // Ganti hari & potong biaya perawatan harian, gaji sopir, serta bunga pinjaman
  if (minutesOfDay >= 1440) {
    minutesOfDay -= 1440;
    const completedDay = currentLedger;
    ledgerHistory = [...ledgerHistory, completedDay].slice(-7);
    day += 1;
    currentLedger = emptyLedger(day);
    events.dayRolledOver = true;

    // Fluktuasi realistis harga solar (Rp 6.500 - Rp 7.600)
    previousDieselPrice = dieselPricePerLiter;
    const deltaSolar = Math.round((Math.random() - 0.48) * 500 / 50) * 50;
    dieselPricePerLiter = Math.max(6400, Math.min(7600, dieselPricePerLiter + deltaSolar));

    let dailyMaint = 0;
    for (const bus of state.buses) {
      dailyMaint += computeBusStats(bus).maintenancePerDay;
    }
    for (const drv of drivers) {
      dailyMaint += drv.dailySalary;
      // Pemulihan stamina penuh setelah tidur malam & reset jam kerja harian
      drv.stamina = Math.min(100, drv.stamina + 34);
      drv.continuousDriveMinutes = 0;
      drv.dailyDriveMinutes = 0;
    }
    const loanInterest = loanAmountOwed > 0 ? Math.round(loanAmountOwed * DAILY_LOAN_INTEREST_RATE) : 0;

    cash -= dailyMaint + loanInterest;
    currentLedger.maintenanceExpense += dailyMaint;
    if (loanInterest > 0) {
      currentLedger.loanInterestExpense += loanInterest;
    }
    logs = addLog(
      logs,
      day,
      minutesOfDay,
      'keuangan',
      `Tutup buku Hari ${day - 1} (${getWeekdayName(day - 1)}): Perawatan & gaji ${drivers.length} sopir${
        loanInterest > 0 ? ` + bunga bank ${formatRupiah(loanInterest, true)}` : ''
      }.`,
      -(dailyMaint + loanInterest)
    );
    events.toast = `Hari ${day} (${getWeekdayName(day)}) · Biaya harian ${formatRupiah(dailyMaint + loanInterest, true)}`;
  }

  // Hitung mundur batas waktu insiden aktif
  let activeIncidents: RoadIncident[] = [];
  const autoResolveMap = new Map<string, { incident: RoadIncident; optionId: string }>();
  for (const inc of state.activeIncidents) {
    const remaining = inc.remainingSeconds - realDtSeconds;
    if (remaining <= 0) {
      autoResolveMap.set(inc.id, { incident: inc, optionId: inc.defaultOptionId });
    } else {
      activeIncidents.push({ ...inc, remainingSeconds: remaining });
    }
  }

  // Update stamina sopir yang standby di pool (istirahat penuh, pulih cepat)
  for (const drv of drivers) {
    if (!drv.assignedBusId) {
      drv.stamina = Math.min(100, drv.stamina + (dtSimMinutes / 60) * 18);
      drv.continuousDriveMinutes = Math.max(
        0,
        (drv.continuousDriveMinutes ?? 0) - dtSimMinutes * 2.5
      );
    }
  }

  const weatherMeta = WEATHER_META[weather];

  // Update armada
  const buses: Bus[] = state.buses.map((origBus) => {
    let bus: Bus = {
      ...origBus,
      components: { ...origBus.components },
    };
    const driver = bus.driverId ? drivers.find((d) => d.id === bus.driverId) : undefined;

    // Terapkan resolusi otomatis insiden kedaluwarsa
    if (bus.activeIncidentId && autoResolveMap.has(bus.activeIncidentId)) {
      const { incident, optionId } = autoResolveMap.get(bus.activeIncidentId)!;
      const opt = incident.options.find((o) => o.id === optionId) ?? incident.options[0];
      cash -= opt.cost;
      if (opt.cost > 0) {
        currentLedger.incidentExpense += opt.cost;
        bus.totalExpenses += opt.cost;
      } else if (opt.cost < 0) {
        currentLedger.charterRevenue += -opt.cost;
        bus.totalRevenue += -opt.cost;
      }
      if (opt.conditionDelta !== 0) {
        bus.components = {
          tires: Math.max(8, Math.min(100, bus.components.tires + opt.conditionDelta)),
          brakes: Math.max(8, Math.min(100, bus.components.brakes + opt.conditionDelta)),
          oil: Math.max(8, Math.min(100, bus.components.oil + opt.conditionDelta * 0.6)),
        };
        bus.condition = computeComponentCondition(bus.components);
      }
      if (driver && (incident.category === 'sopir' || incident.category === 'restarea')) {
        driver.stamina = Math.min(100, driver.stamina + (opt.id === 'rest_area' ? 36 : opt.id === 'rm_premium' ? 18 : 10));
        if (opt.id === 'rest_area' || opt.id === 'rm_premium' || opt.id === 'rm_standar') {
          driver.continuousDriveMinutes = 0;
        }
      }
      reputation = Math.max(10, Math.min(100, reputation + opt.reputationDelta));
      bus.delaySecondsRemaining += opt.delayMinutes / GAME_MINUTES_PER_REAL_SECOND_AT_1X;
      bus.legElapsedMinutes += opt.delayMinutes;
      if (opt.fuelDelta) {
        bus.fuelLiters = Math.max(0, bus.fuelLiters + opt.fuelDelta);
      }
      bus.activeIncidentId = null;
      if (bus.status === 'gangguan') bus.status = 'berjalan';
      logs = addLog(
        logs,
        day,
        minutesOfDay,
        'insiden',
        `${bus.hullNumber}: Otomatis memilih "${opt.label}" (${incident.title}).`,
        opt.cost !== 0 ? -opt.cost : undefined
      );
    }

    // Jika sedang diperbaiki di bengkel
    if (bus.status === 'perbaikan') {
      bus.repairTimeRemaining = Math.max(0, bus.repairTimeRemaining - realDtSeconds * speedMultiplier);
      if (driver) driver.stamina = Math.min(100, driver.stamina + (dtSimMinutes / 60) * 16);
      if (bus.repairTimeRemaining <= 0) {
        bus.components = { tires: 100, brakes: 100, oil: 100 };
        bus.condition = 100;
        const stats = computeBusStats(bus);
        bus.fuelLiters = stats.tankCapacityLiters;
        bus.status = bus.routeId ? 'berjalan' : 'siap';
        bus.lastLegNote = bus.routeId ? 'Servis selesai, kembali beroperasi' : 'Siap ditugaskan di garasi';
        logs = addLog(logs, day, minutesOfDay, 'bengkel', `${bus.hullNumber} selesai diservis penuh dan siap jalan.`);
      }
      return bus;
    }

    // Jika sedang menunggu keputusan insiden
    if (bus.activeIncidentId) {
      bus.status = 'gangguan';
      return bus;
    }

    // Jika sedang menunggu penundaan, istirahat sopir, atau isi BBM di SPBU / Rest Area
    if (bus.delaySecondsRemaining > 0) {
      bus.delaySecondsRemaining = Math.max(0, bus.delaySecondsRemaining - realDtSeconds * speedMultiplier);
      if (driver) {
        if (bus.status === 'istirahat') {
          // Pemulihan bertahap saat tidur singkat / istirahat di Rest Area
          driver.stamina = Math.min(100, driver.stamina + realDtSeconds * speedMultiplier * 5.2);
          driver.continuousDriveMinutes = Math.max(
            0,
            (driver.continuousDriveMinutes ?? 0) - dtSimMinutes * 8
          );
        } else {
          driver.stamina = Math.min(100, driver.stamina + (dtSimMinutes / 60) * 12);
          driver.continuousDriveMinutes = Math.max(
            0,
            (driver.continuousDriveMinutes ?? 0) - dtSimMinutes * 3
          );
        }
      }
      if (bus.delaySecondsRemaining <= 0 && bus.status === 'isi_bbm') {
        const stats = computeBusStats(bus);
        const needed = Math.max(0, stats.tankCapacityLiters - bus.fuelLiters);
        const cost = Math.round(needed * dieselPricePerLiter);
        cash -= cost;
        currentLedger.fuelExpense += cost;
        bus.totalExpenses += cost;
        bus.fuelLiters = stats.tankCapacityLiters;
        bus.status = 'berjalan';
        bus.lastLegNote = 'Pengisian solar di SPBU selesai, melanjutkan perjalanan';
      } else if (bus.delaySecondsRemaining <= 0 && bus.status === 'istirahat') {
        if (driver) {
          driver.continuousDriveMinutes = 0;
          driver.stamina = Math.min(100, Math.max(driver.stamina, 58));
        }
        bus.status = 'berjalan';
        bus.lastLegNote = driver
          ? `${driver.name.split(' ').slice(0, 2).join(' ')} selesai istirahat, lanjut jalan`
          : 'Istirahat selesai, melanjutkan perjalanan';
        logs = addLog(
          logs,
          day,
          minutesOfDay,
          'perjalanan',
          `${bus.hullNumber}: Istirahat Rest Area selesai (${driver ? driver.name : 'Sopir'} bugar kembali).`
        );
      } else if (bus.delaySecondsRemaining <= 0 && bus.routeId && bus.status !== 'siap') {
        bus.status = 'berjalan';
      }
      return bus;
    }

    const route = getRouteById(bus.routeId, state.customRoutes);
    if (!route || bus.status === 'siap') {
      bus.status = 'siap';
      if (driver) {
        driver.stamina = Math.min(100, driver.stamina + (dtSimMinutes / 60) * 16);
        driver.continuousDriveMinutes = Math.max(
          0,
          (driver.continuousDriveMinutes ?? 0) - dtSimMinutes * 2
        );
      }
      return bus;
    }

    const stats = computeBusStats(bus);
    const roadMeta = ROAD_TYPE_META[route.roadType];
    const styleMeta = DRIVING_STYLE_META[bus.drivingStyle ?? 'normal'];
    const traffic = getCorridorTraffic(route, day, minutesOfDay, weather);

    // Mampir SPBU realistis saat solar di bawah 16% (bukan tunggu kering)
    if (bus.fuelLiters <= stats.tankCapacityLiters * 0.16) {
      bus.status = 'isi_bbm';
      bus.delaySecondsRemaining = 3.8;
      bus.legElapsedMinutes += 25;
      bus.lastLegNote = 'Solar <16% — singgah isi BBM di SPBU Rest Area';
      logs = addLog(
        logs,
        day,
        minutesOfDay,
        'perjalanan',
        `${bus.hullNumber} singgah mengisi solar di SPBU jalur ${getRouteLabel(route, bus.direction)}.`
      );
      return bus;
    }

    const onFerry = isOnFerrySegment(route, bus.direction === 'outbound' ? bus.progress : 1 - bus.progress);

    // Aturan keselamatan & kelelahan nyata: sopir lelah/mengantuk wajib menepi di Rest Area (delay nyata)
    if (driver && !onFerry && bus.progress > 0.08 && bus.progress < 0.92) {
      const continuousMin = driver.continuousDriveMinutes ?? 0;
      const isCriticalFatigue = driver.stamina <= 24;
      const isFourHourRule = continuousMin >= 240 && driver.stamina <= 62;
      if (isCriticalFatigue || isFourHourRule) {
        const delayMinutes = isCriticalFatigue ? 60 : 35;
        const delayRealSec = isCriticalFatigue ? 8.5 : 5.5;
        const loc = getBusLiveLocation(bus, route);
        bus.status = 'istirahat';
        bus.delaySecondsRemaining = delayRealSec;
        bus.legElapsedMinutes += delayMinutes;
        const shortName = driver.name.split(' ').slice(0, 2).join(' ');
        bus.lastLegNote = isCriticalFatigue
          ? `${shortName} sangat lelah — istirahat tidur singkat (+${delayMinutes} mnt) di ${loc.landmark}`
          : `${shortName} istirahat wajib 4 jam (+${delayMinutes} mnt) di Rest Area ${loc.landmark}`;
        logs = addLog(
          logs,
          day,
          minutesOfDay,
          'perjalanan',
          `${bus.hullNumber}: Delay +${delayMinutes} mnt — ${shortName} ${
            isCriticalFatigue ? 'sangat lelah dan tidur singkat' : 'menjalani istirahat wajib 4 jam'
          } di Rest Area ${loc.landmark}.`
        );
        events.restStops.push({
          busId: bus.id,
          busHullNumber: bus.hullNumber,
          driverName: shortName,
          landmark: loc.landmark,
          delayMinutes,
          reason: isCriticalFatigue ? 'kritis' : 'aturan_4jam',
        });
        return bus;
      }
    }

    // Kecepatan efektif dari medan, cuaca, lalu lintas, stamina sopir, gaya mengemudi, & kondisi bus
    const driverSkillFactor = driver ? 0.94 + (driver.skill / 100) * 0.14 : 0.88;
    const driverFatiguePenalty =
      driver && driver.stamina < 28
        ? 0.78
        : driver && driver.stamina < 45
        ? 0.87
        : driver && driver.stamina < 60
        ? 0.94
        : 1.0;
    const driverWearFactor = driver ? 1.08 - (driver.safety / 100) * 0.22 : 1.1;

    const conditionFactor = bus.condition < 35 ? 0.62 : bus.condition < 60 ? 0.84 : 1.0;
    const weatherSpeedFactor = onFerry
      ? weatherMeta.ferryFactor
      : route.roadType === 'pegunungan' && weather === 'kabut'
      ? 0.78
      : weatherMeta.speedFactor;

    const effectiveSpeedKmh = Math.max(
      24,
      stats.maxSpeedKmh *
        roadMeta.speedFactor *
        styleMeta.speedFactor *
        weatherSpeedFactor *
        (onFerry ? 1 : traffic.speedFactor) *
        conditionFactor *
        driverSkillFactor *
        driverFatiguePenalty
    );

    const kmThisTick = (effectiveSpeedKmh * dtSimMinutes) / 60;
    const progressDelta = kmThisTick / route.distanceKm;

    // Konsumsi solar realistis
    const fuelConsumed = kmThisTick * stats.fuelPerKm * roadMeta.fuelFactor * styleMeta.fuelFactor * (onFerry ? 0.35 : 1);
    bus.fuelLiters = Math.max(0, bus.fuelLiters - fuelConsumed);

    // Keausan spesifik tiap komponen (Ban, Rem, Oli Mesin)
    const baseWear = kmThisTick * 0.022 * stats.wearResistance * driverWearFactor * styleMeta.wearFactor;
    if (onFerry) {
      bus.components.oil = Math.max(6, bus.components.oil - baseWear * 0.25);
    } else if (route.roadType === 'pegunungan') {
      bus.components.tires = Math.max(6, bus.components.tires - baseWear * 1.3);
      bus.components.brakes = Math.max(6, bus.components.brakes - baseWear * 1.85 * weatherMeta.brakeWearFactor);
      bus.components.oil = Math.max(6, bus.components.oil - baseWear * 1.15);
    } else if (route.roadType === 'tol') {
      bus.components.tires = Math.max(6, bus.components.tires - baseWear * 1.15);
      bus.components.brakes = Math.max(6, bus.components.brakes - baseWear * 0.55 * weatherMeta.brakeWearFactor);
      bus.components.oil = Math.max(6, bus.components.oil - baseWear * 1.25);
    } else {
      bus.components.tires = Math.max(6, bus.components.tires - baseWear * 1.0);
      bus.components.brakes = Math.max(6, bus.components.brakes - baseWear * 1.05 * weatherMeta.brakeWearFactor);
      bus.components.oil = Math.max(6, bus.components.oil - baseWear * 0.95);
    }
    bus.condition = computeComponentCondition(bus.components);

    // Kotoran bodi dipengaruhi medan & cuaca
    const dirtPerKm =
      (route.roadType === 'pegunungan' ? 0.055 : route.roadType === 'tol' ? 0.02 : 0.032) *
      weatherMeta.dirtFactor;
    bus.cleanliness = Math.max(10, bus.cleanliness - kmThisTick * dirtPerKm);

    // Stamina sopir realistis: dipengaruhi medan, ritme sirkadian (jam biologis), cuaca, macet, suspensi, & jam kerja
    if (driver) {
      if (onFerry) {
        driver.stamina = Math.min(100, driver.stamina + (dtSimMinutes / 60) * 10);
        driver.continuousDriveMinutes = Math.max(
          0,
          (driver.continuousDriveMinutes ?? 0) - dtSimMinutes * 1.5
        );
      } else {
        const hour = (minutesOfDay % 1440) / 60;
        // Ritme biologis manusia (paling ngantuk dini hari 00:00-04:30)
        const circadianFactor =
          hour >= 0 && hour < 4.5
            ? 1.45
            : hour >= 22
            ? 1.2
            : hour >= 13 && hour < 15.5
            ? 1.1
            : 1.0;
        const trafficFatigueFactor =
          traffic.level === 'macet' ? 1.22 : traffic.level === 'padat' ? 1.1 : 1.0;
        const weatherFatigueFactor =
          weather === 'hujan' || weather === 'kabut' ? 1.25 : 1.0;
        const suspensionComfortBonus =
          bus.upgrades.suspension >= 4 ? 0.88 : bus.upgrades.suspension >= 3 ? 0.93 : 1.0;
        const skillResilience = 1.06 - (driver.skill / 100) * 0.16;
        const continuousMin = (driver.continuousDriveMinutes ?? 0) + dtSimMinutes;
        const dailyMin = (driver.dailyDriveMinutes ?? 0) + dtSimMinutes;
        driver.continuousDriveMinutes = continuousMin;
        driver.dailyDriveMinutes = dailyMin;
        const continuousPenalty = continuousMin > 240 ? 1.35 : continuousMin > 180 ? 1.15 : 1.0;
        const dailyPenalty = dailyMin > 480 ? 1.25 : dailyMin > 360 ? 1.1 : 1.0;

        const baseRoadDrain =
          route.roadType === 'pegunungan' ? 8.8 : route.roadType === 'tol' ? 5.0 : 6.4;
        const fatigueDrainPerHour =
          baseRoadDrain *
          styleMeta.fatigueFactor *
          circadianFactor *
          trafficFatigueFactor *
          weatherFatigueFactor *
          suspensionComfortBonus *
          skillResilience *
          continuousPenalty *
          dailyPenalty;
        driver.stamina = Math.max(8, driver.stamina - (dtSimMinutes / 60) * fatigueDrainPerHour);
      }
    }

    bus.totalKm += kmThisTick;
    bus.legElapsedMinutes += dtSimMinutes;
    bus.progress += progressDelta;
    bus.status = onFerry ? 'feri' : 'berjalan';

    // Sampai di kota tujuan
    if (bus.progress >= 1) {
      const rState = state.routeStates[route.id];
      const fare = rState?.fare ?? route.recommendedFare;
      const passengers =
        bus.passengersOnBoard > 0
          ? bus.passengersOnBoard
          : computeEstimatedTripPassengers(route, fare, bus, reputation, day, minutesOfDay);

      const ticketIncome = passengers * fare;
      const agentCommission = Math.round(ticketIncome * AGENT_COMMISSION_RATE);
      const crewAllowance = computeCrewAllowance(route);
      const tollAndFerry = route.tollFee + route.ferryFee;
      const totalLegExpense = tollAndFerry + agentCommission + crewAllowance;

      cash += ticketIncome - totalLegExpense;
      currentLedger.ticketRevenue += ticketIncome;
      currentLedger.tollFerryExpense += tollAndFerry;
      currentLedger.agentCommissionExpense += agentCommission;
      currentLedger.crewAllowanceExpense += crewAllowance;
      currentLedger.tripsCompleted += 1;
      currentLedger.passengersCarried += passengers;

      totalPassengers += passengers;
      totalTrips += 1;
      events.revenueEarned += ticketIncome;
      events.tripCompletedCount += 1;

      bus.totalTrips += 1;
      bus.totalRevenue += ticketIncome;
      bus.totalExpenses += totalLegExpense;

      const onTime = bus.legElapsedMinutes <= bus.legPlannedMinutes * 1.15;
      if (onTime) bus.onTimeTrips += 1;
      else bus.lateTrips += 1;

      // Dampak reputasi nyata: ketepatan waktu, kenyamanan, kebersihan, & gaya mengemudi
      let repChange = styleMeta.repDelta;
      if (onTime && bus.condition >= 65 && bus.cleanliness >= 60) repChange += 0.45;
      if (!onTime) repChange -= 0.45;
      if (bus.cleanliness < 40) repChange -= 0.35;
      if (bus.condition < 40) repChange -= 0.65;
      reputation = Math.max(12, Math.min(100, reputation + repChange));

      const label = getRouteLabel(route, bus.direction);
      const destinationCityId = bus.direction === 'outbound' ? route.toCityId : route.fromCityId;
      const destinationName = getCityById(destinationCityId)?.name ?? destinationCityId;
      const net = ticketIncome - totalLegExpense;
      events.arrivals.push({
        busId: bus.id,
        busHullNumber: bus.hullNumber,
        busName: bus.name,
        destinationName,
        routeLabel: label,
        passengers,
        netProfit: net,
        onTime,
      });
      logs = addLog(
        logs,
        day,
        minutesOfDay,
        'perjalanan',
        `${bus.hullNumber} tiba (${label}) · ${passengers} pnp · ${onTime ? 'Tepat waktu' : 'Terlambat'}. Komisi agen & uang jalan dipotong.`,
        net
      );

      // Isi solar otomatis di terminal bila < 55%
      if (bus.fuelLiters < stats.tankCapacityLiters * 0.55) {
        const refill = stats.tankCapacityLiters - bus.fuelLiters;
        const fuelCost = Math.round(refill * dieselPricePerLiter);
        cash -= fuelCost;
        currentLedger.fuelExpense += fuelCost;
        bus.totalExpenses += fuelCost;
        bus.fuelLiters = stats.tankCapacityLiters;
      }

      // Sopir istirahat di terminal antar trip & reset jam setir beruntun
      if (driver) {
        driver.stamina = Math.min(100, driver.stamina + 16);
        driver.continuousDriveMinutes = 0;
      }

      if (rState?.autoLoop !== false) {
        bus.direction = bus.direction === 'outbound' ? 'inbound' : 'outbound';
        bus.progress = 0;
        bus.legElapsedMinutes = 0;
        bus.legPlannedMinutes = computePlannedLegMinutes(bus, route);
        bus.passengersOnBoard = computeEstimatedTripPassengers(
          route,
          fare,
          bus,
          reputation,
          day,
          minutesOfDay
        );
        bus.status = 'berjalan';
        bus.lastLegNote = `Putaran balik: ${getRouteLabel(route, bus.direction)}`;
      } else {
        bus.progress = 0;
        bus.legElapsedMinutes = 0;
        bus.status = 'siap';
        bus.lastLegNote = 'Tiba di terminal, menunggu jadwal berikutnya';
      }
    }

    return bus;
  });

  // Munculkan kejadian jalan raya sesekali saja (maks 1 aktif, berbasis peluang risiko nyata)
  let nextIncidentCooldown = state.nextIncidentCooldown - realDtSeconds;
  if (nextIncidentCooldown <= 0 && activeIncidents.length < 1) {
    const candidates = buses.filter((b) => {
      if (!b.routeId || b.activeIncidentId || b.status !== 'berjalan') return false;
      return b.progress > 0.16 && b.progress < 0.84;
    });

    if (candidates.length > 0) {
      // Prioritaskan bus yang berisiko lebih tinggi agar kejadian terasa masuk akal
      const weighted = candidates.map((b) => {
        const drv = b.driverId ? drivers.find((d) => d.id === b.driverId) : undefined;
        let weight = DRIVING_STYLE_META[b.drivingStyle ?? 'normal'].incidentRisk;
        if (b.condition < 55) weight += 0.9;
        if (b.components.tires < 40 || b.components.brakes < 40) weight += 0.8;
        if (drv && drv.stamina < 40) weight += 0.9;
        return { bus: b, weight };
      });
      const totalW = weighted.reduce((acc, w) => acc + w.weight, 0);
      let cursor = Math.random() * totalW;
      let picked = weighted[0].bus;
      for (const w of weighted) {
        cursor -= w.weight;
        if (cursor <= 0) {
          picked = w.bus;
          break;
        }
      }
      const pickedDriver = picked.driverId ? drivers.find((d) => d.id === picked.driverId) : undefined;

      // Peluang muncul kejadian dikurangi agar perjalanan normal lebih lancar (~9% untuk bus terawat)
      let spawnChance = 0.09;
      if (picked.drivingStyle === 'hemat') spawnChance -= 0.04;
      if (picked.drivingStyle === 'cepat') spawnChance += 0.06;
      if (picked.condition < 55) spawnChance += 0.08;
      if (picked.components.tires < 40 || picked.components.brakes < 40) spawnChance += 0.07;
      if (pickedDriver && pickedDriver.stamina < 40) spawnChance += 0.08;
      if (weather !== 'cerah') spawnChance += 0.04;
      spawnChance = Math.max(0.04, Math.min(0.34, spawnChance));

      if (Math.random() < spawnChance) {
        const route = getRouteById(picked.routeId, state.customRoutes)!;
        const newInc = buildRandomIncident({ ...state, weather }, picked, route, pickedDriver);
        activeIncidents = [...activeIncidents, newInc];
        picked.activeIncidentId = newInc.id;
        picked.status = 'gangguan';
        picked.lastLegNote = newInc.title;
        events.incidentSpawned = true;
        nextIncidentCooldown =
          picked.drivingStyle === 'cepat' ? 85 + Math.random() * 45 : 115 + Math.random() * 55;
      } else {
        // Perjalanan lancar — jeda pengecekan lebih panjang
        nextIncidentCooldown = 55 + Math.random() * 35;
      }
    } else {
      nextIncidentCooldown = 30;
    }
  }

  return {
    next: {
      ...state,
      cash,
      reputation,
      day,
      minutesOfDay,
      totalPassengers,
      totalTrips,
      dieselPricePerLiter,
      previousDieselPrice,
      weather,
      weatherHoursRemaining,
      loanAmountOwed,
      drivers,
      buses,
      activeIncidents,
      ledgerHistory,
      currentLedger,
      logs,
      nextIncidentCooldown,
    },
    events,
  };
}
