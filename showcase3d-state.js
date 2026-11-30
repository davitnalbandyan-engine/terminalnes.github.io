export const SHOWCASE_ASSEMBLIES = [
  {
    id: 'mechatronics',
    tabLabel: 'Mechatronics',
    kicker: 'Mechatronics · 3-Axis EO/IR Gimbal',
    title: 'Mechatronic Integration',
    description:
      'CNC-machined titanium yokes, direct-drive brushless actuators, and stabilized dual-optic payloads engineered for low-jitter aerial tracking.',
    ctaLabel: 'See our builds',
    ctaHref: '#capabilities',
    specs: ['3-Axis Direct Drive', '0.01° Pointing Precision', 'Carbon + Ti-6Al-4V'],
    camera: { position: [4.65, 2.65, 5.25], target: [-0.55, 1.18, 0] },
  },
  {
    id: 'embedded',
    tabLabel: 'Embedded Systems',
    kicker: 'Embedded Hardware · Edge NPU Stack',
    title: 'Embedded Systems',
    description:
      'Multi-layer HDI carrier boards, quantized NPU compute silicon, copper vapor heatpipes, and real-time deterministic firmware.',
    ctaLabel: 'Explore firmware & hardware',
    ctaHref: '#capabilities',
    specs: ['8-Layer Impedance PCB', 'Sub-10ms Edge Inference', 'Skived Cu/Al Thermal'],
    camera: { position: [4.75, 3.25, 5.15], target: [-0.55, 1.05, 0] },
  },
  {
    id: 'prototyping',
    tabLabel: 'Rapid R&D',
    kicker: 'Rapid Prototyping · Autonomous UAV Rig',
    title: 'Rapid Hardware R&D',
    description:
      'Modular carbon-composite airframes, quick-swap avionics bays, and agile sensor testbeds built to move from CAD to flight in weeks.',
    ctaLabel: 'Accelerate development',
    ctaHref: '#capabilities',
    specs: ['Modular Carbon Frame', 'Quick-Swap Payload Bay', 'Flight-Ready Iteration'],
    camera: { position: [5.35, 3.05, 5.45], target: [-0.55, 0.92, 0] },
  },
];

export function getAssemblyById(id) {
  return (
    SHOWCASE_ASSEMBLIES.find((item) => item.id === id) || SHOWCASE_ASSEMBLIES[0]
  );
}

export function normalizeExplodeFactor(percent) {
  const numeric = Number(percent);
  if (!Number.isFinite(numeric)) return 0;
  return Math.max(0, Math.min(1, numeric / 100));
}

export function computeExplodedPosition(basePos, explodeDelta, explodeFactor) {
  const t = Math.max(0, Math.min(1, Number(explodeFactor) || 0));
  return [
    basePos[0] + explodeDelta[0] * t,
    basePos[1] + explodeDelta[1] * t,
    basePos[2] + explodeDelta[2] * t,
  ];
}

export function dampValue(current, target, lambda, dt) {
  if (dt <= 0 || lambda <= 0) return current;
  const alpha = 1 - Math.exp(-lambda * dt);
  return current + (target - current) * alpha;
}

export function createShowcaseState(options = {}) {
  const initialAssembly = getAssemblyById(options.activeId || 'mechatronics');
  return {
    activeId: initialAssembly.id,
    explodePercent: 0,
    xray: false,
    spin: options.defaultSpin !== undefined ? Boolean(options.defaultSpin) : true,
    dockCollapsed: false,
    zoomLevel: 1,
  };
}

export function reduceShowcaseState(state, action) {
  if (!action || typeof action.type !== 'string') return state;

  switch (action.type) {
    case 'SELECT_ASSEMBLY': {
      const next = getAssemblyById(action.id);
      if (next.id === state.activeId) return state;
      return {
        ...state,
        activeId: next.id,
        zoomLevel: 1,
      };
    }
    case 'SET_EXPLODE': {
      const clamped = Math.round(
        Math.max(0, Math.min(100, Number(action.percent) || 0))
      );
      return {
        ...state,
        explodePercent: clamped,
      };
    }
    case 'TOGGLE_XRAY':
      return {
        ...state,
        xray: !state.xray,
      };
    case 'TOGGLE_SPIN':
      return {
        ...state,
        spin: !state.spin,
      };
    case 'TOGGLE_DOCK':
      return {
        ...state,
        dockCollapsed: !state.dockCollapsed,
      };
    case 'STEP_ZOOM': {
      const delta = Number(action.delta) || 0;
      const nextZoom = Number(
        Math.max(0.65, Math.min(1.45, state.zoomLevel + delta)).toFixed(2)
      );
      return {
        ...state,
        zoomLevel: nextZoom,
      };
    }
    case 'RESET_VIEW':
      return {
        ...state,
        explodePercent: 0,
        xray: false,
        zoomLevel: 1,
      };
    default:
      return state;
  }
}
