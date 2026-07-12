/**
 * Static catalog of common EV models with the specs needed for trip planning.
 *
 * Figures are approximate real-world values (usable capacity, real-world
 * efficiency rather than WLTP/EPA-optimistic numbers, and peak DC fast-charge
 * power) sourced from manufacturer specs and public EV range data. They are
 * intentionally conservative estimates, not live telemetry from an actual car.
 */
export interface VehicleSpec {
  id: string;
  make: string;
  model: string;
  batteryCapacityKwh: number;
  usableBatteryCapacityKwh: number;
  efficiencyWhPerKm: number;
  maxDcChargeKw: number;
  connectorType: string;
}

export const VEHICLES: VehicleSpec[] = [
  {
    id: "tesla-model-3-rwd",
    make: "Tesla",
    model: "Model 3 (RWD)",
    batteryCapacityKwh: 57.5,
    usableBatteryCapacityKwh: 54.5,
    efficiencyWhPerKm: 140,
    maxDcChargeKw: 170,
    connectorType: "NACS",
  },
  {
    id: "tesla-model-3-long-range",
    make: "Tesla",
    model: "Model 3 Long Range",
    batteryCapacityKwh: 75,
    usableBatteryCapacityKwh: 72,
    efficiencyWhPerKm: 145,
    maxDcChargeKw: 250,
    connectorType: "NACS",
  },
  {
    id: "tesla-model-y-long-range",
    make: "Tesla",
    model: "Model Y Long Range",
    batteryCapacityKwh: 75,
    usableBatteryCapacityKwh: 72,
    efficiencyWhPerKm: 160,
    maxDcChargeKw: 250,
    connectorType: "NACS",
  },
  {
    id: "chevrolet-bolt-euv",
    make: "Chevrolet",
    model: "Bolt EUV",
    batteryCapacityKwh: 65,
    usableBatteryCapacityKwh: 62,
    efficiencyWhPerKm: 165,
    maxDcChargeKw: 55,
    connectorType: "CCS1",
  },
  {
    id: "ford-mustang-mach-e-extended",
    make: "Ford",
    model: "Mustang Mach-E (Extended Range)",
    batteryCapacityKwh: 91,
    usableBatteryCapacityKwh: 88,
    efficiencyWhPerKm: 175,
    maxDcChargeKw: 150,
    connectorType: "CCS1",
  },
  {
    id: "hyundai-ioniq-5-long-range",
    make: "Hyundai",
    model: "Ioniq 5 (Long Range AWD)",
    batteryCapacityKwh: 77.4,
    usableBatteryCapacityKwh: 74,
    efficiencyWhPerKm: 170,
    maxDcChargeKw: 235,
    connectorType: "CCS1",
  },
  {
    id: "kia-ev6-long-range",
    make: "Kia",
    model: "EV6 (Long Range AWD)",
    batteryCapacityKwh: 77.4,
    usableBatteryCapacityKwh: 74,
    efficiencyWhPerKm: 165,
    maxDcChargeKw: 235,
    connectorType: "CCS1",
  },
  {
    id: "kia-ev9-long-range",
    make: "Kia",
    model: "EV9 (Long Range AWD)",
    batteryCapacityKwh: 99.8,
    usableBatteryCapacityKwh: 96,
    efficiencyWhPerKm: 210,
    maxDcChargeKw: 210,
    connectorType: "CCS1",
  },
  {
    id: "volkswagen-id4-pro",
    make: "Volkswagen",
    model: "ID.4 Pro",
    batteryCapacityKwh: 82,
    usableBatteryCapacityKwh: 77,
    efficiencyWhPerKm: 180,
    maxDcChargeKw: 135,
    connectorType: "CCS1",
  },
  {
    id: "rivian-r1t",
    make: "Rivian",
    model: "R1T (Large Pack)",
    batteryCapacityKwh: 128.9,
    usableBatteryCapacityKwh: 122,
    efficiencyWhPerKm: 280,
    maxDcChargeKw: 220,
    connectorType: "CCS1",
  },
  {
    id: "rivian-r1s",
    make: "Rivian",
    model: "R1S (Large Pack)",
    batteryCapacityKwh: 128.9,
    usableBatteryCapacityKwh: 122,
    efficiencyWhPerKm: 300,
    maxDcChargeKw: 220,
    connectorType: "CCS1",
  },
  {
    id: "bmw-i4-edrive40",
    make: "BMW",
    model: "i4 eDrive40",
    batteryCapacityKwh: 83.9,
    usableBatteryCapacityKwh: 80,
    efficiencyWhPerKm: 165,
    maxDcChargeKw: 205,
    connectorType: "CCS1",
  },
  {
    id: "audi-q4-etron-quattro",
    make: "Audi",
    model: "Q4 e-tron Quattro",
    batteryCapacityKwh: 82,
    usableBatteryCapacityKwh: 77,
    efficiencyWhPerKm: 190,
    maxDcChargeKw: 135,
    connectorType: "CCS1",
  },
  {
    id: "nissan-leaf-plus",
    make: "Nissan",
    model: "Leaf Plus",
    batteryCapacityKwh: 62,
    usableBatteryCapacityKwh: 59,
    efficiencyWhPerKm: 175,
    maxDcChargeKw: 100,
    connectorType: "CHAdeMO",
  },
  {
    id: "polestar-2-long-range-dual",
    make: "Polestar",
    model: "2 (Long Range Dual Motor)",
    batteryCapacityKwh: 82,
    usableBatteryCapacityKwh: 78,
    efficiencyWhPerKm: 190,
    maxDcChargeKw: 205,
    connectorType: "CCS1",
  },
  {
    id: "porsche-taycan-4s",
    make: "Porsche",
    model: "Taycan 4S",
    batteryCapacityKwh: 93.4,
    usableBatteryCapacityKwh: 89,
    efficiencyWhPerKm: 210,
    maxDcChargeKw: 270,
    connectorType: "CCS1",
  },
];

export function estimatedRangeKm(vehicle: VehicleSpec): number {
  return (vehicle.usableBatteryCapacityKwh * 1000) / vehicle.efficiencyWhPerKm;
}

export function getVehicleById(id: string): VehicleSpec | undefined {
  return VEHICLES.find((v) => v.id === id);
}
