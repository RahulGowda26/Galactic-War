import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  Compass,
  Crosshair,
  Filter,
  Layers,
  MapPin,
  Maximize2,
  Navigation,
  RotateCcw,
  Shield,
  ShieldAlert,
  Sparkles,
  Target,
  Wrench,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
  AlertTriangle,
  ChevronRight,
} from 'lucide-react';
import type { EngineHudSnapshot } from '../scene/AetherPrimeEngine';
import { SPACE_REGIONS, type SpaceRegionId } from '../world/spacePhysics';
import type { SpaceRadarBlip } from '../scene/spaceCombat';
import type { WingmanCommandId } from '../world/combatExpansion';

interface TacticalTheaterMapProps {
  hud: EngineHudSnapshot;
  onCloseToCombat: () => void;
  onCycleTarget?: () => void;
  onIssueWingmanCommand?: (cmd: WingmanCommandId) => void;
}

type ContactFilter = 'all' | 'hostile' | 'friendly' | 'objective' | 'hazard';

export const TacticalTheaterMap: React.FC<TacticalTheaterMapProps> = ({
  hud,
  onCloseToCombat,
  onCycleTarget,
  onIssueWingmanCommand,
}) => {
  const { space, activeMission, activeLevel, campaign } = hud;
  const currentRegion = SPACE_REGIONS[space.currentRegionId] ?? SPACE_REGIONS.low_orbit;
  const theaterRadius = currentRegion.fieldRadius || 40000;

  // Viewport State: Pan (meters) and Zoom scale
  const [panOffset, setPanOffset] = useState<{ x: number; z: number }>({ x: 0, z: 0 });
  const [zoom, setZoom] = useState<number>(1.0);
  const [activeFilter, setActiveFilter] = useState<ContactFilter>('all');
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ clientX: number; clientY: number; panX: number; panZ: number }>({
    clientX: 0,
    clientY: 0,
    panX: 0,
    panZ: 0,
  });

  const playerPos = space.playerWorldPos ?? [0, 3600, 1800];
  const playerHeadingDeg = space.playerHeadingDeg ?? 0;

  // Center on player helper
  const handleCenterOnPlayer = useCallback(() => {
    setPanOffset({ x: 0, z: 0 });
  }, []);

  // Keyboard navigation within Tactical Map (Escape / M to close, C to center)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' || e.code === 'Escape') {
        e.preventDefault();
        onCloseToCombat();
      } else if (e.code === 'KeyC') {
        e.preventDefault();
        handleCenterOnPlayer();
      } else if (e.code === 'Digit1') {
        setActiveFilter('all');
      } else if (e.code === 'Digit2') {
        setActiveFilter('hostile');
      } else if (e.code === 'Digit3') {
        setActiveFilter('friendly');
      } else if (e.code === 'Digit4') {
        setActiveFilter('objective');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCloseToCombat, handleCenterOnPlayer]);

  // Mouse drag pan handling
  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    isDraggingRef.current = true;
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      panX: panOffset.x,
      panZ: panOffset.z,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartRef.current.clientX;
    const dy = e.clientY - dragStartRef.current.clientY;
    // Compute meter-per-pixel factor for dragging
    const rect = containerRef.current?.getBoundingClientRect();
    const size = Math.min(rect?.width ?? 800, rect?.height ?? 600);
    const visibleRangeMeters = (theaterRadius * 2) / zoom;
    const metersPerPixel = visibleRangeMeters / size;

    setPanOffset({
      x: dragStartRef.current.panX - dx * metersPerPixel,
      z: dragStartRef.current.panZ - dy * metersPerPixel,
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    isDraggingRef.current = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
  };

  // Wheel zoom handling
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomDelta = e.deltaY > 0 ? 0.85 : 1.18;
    setZoom((prev) => Math.max(0.25, Math.min(4.5, prev * zoomDelta)));
  };

  // Filter contacts
  const filteredBlips = useMemo(() => {
    return space.radarBlips.filter((b) => {
      if (activeFilter === 'all') return true;
      if (activeFilter === 'hostile') {
        return b.kind === 'fighter' || b.kind === 'capital';
      }
      if (activeFilter === 'friendly') {
        return b.kind === 'friendly';
      }
      if (activeFilter === 'objective') {
        return b.kind === 'waypoint' || b.kind === 'beacon';
      }
      if (activeFilter === 'hazard') {
        return b.kind === 'asteroid';
      }
      return true;
    });
  }, [space.radarBlips, activeFilter]);

  // Selected contact telemetry
  const selectedBlip = useMemo(() => {
    if (!selectedContactId) {
      return (
        space.radarBlips.find((b) => b.isLocked) ??
        space.radarBlips.find((b) => b.subKind === 'boss' || b.kind === 'capital') ??
        null
      );
    }
    return space.radarBlips.find((b) => b.id === selectedContactId) ?? null;
  }, [selectedContactId, space.radarBlips]);

  // Counts for summary bar
  const hostileCount = useMemo(
    () => space.radarBlips.filter((b) => b.kind === 'fighter' || b.kind === 'capital').length,
    [space.radarBlips],
  );
  const friendlyCount = useMemo(
    () => space.radarBlips.filter((b) => b.kind === 'friendly').length,
    [space.radarBlips],
  );

  // SVG Dimension reference
  const svgViewBoxSize = 2000;
  const halfView = svgViewBoxSize / 2;
  const scaleFactor = (halfView * zoom) / theaterRadius;

  // Transform world (X, Z) into SVG coordinates centered on player + pan
  const toSvgCoords = (worldX: number, worldZ: number) => {
    const relX = worldX - (playerPos[0] + panOffset.x);
    const relZ = worldZ - (playerPos[2] + panOffset.z);
    return {
      x: halfView + relX * scaleFactor,
      y: halfView + relZ * scaleFactor,
    };
  };

  const playerSvgPos = toSvgCoords(playerPos[0], playerPos[2]);
  const theaterCenterSvg = toSvgCoords(currentRegion.worldCenter[0], currentRegion.worldCenter[2]);
  const theaterRadiusSvg = theaterRadius * scaleFactor;

  return (
    <div
      data-testid="tactical-theater-map"
      className="flex-1 flex flex-col xl:flex-row overflow-hidden bg-[#04070d] text-slate-200 select-none"
    >
      {/* =================================================================== */}
      {/* MAIN 2D INTERACTIVE TACTICAL THEATER VIEWPORT                      */}
      {/* =================================================================== */}
      <div className="flex-1 flex flex-col min-h-0 relative border-b xl:border-b-0 xl:border-r border-slate-800/80">
        {/* Top Viewport Avionics Strip */}
        <div className="shrink-0 px-4 py-2 bg-[#070b13]/90 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-sky-400 font-semibold uppercase tracking-[0.15em]">
              <Compass className="w-3.5 h-3.5" />
              {currentRegion.label} · {Math.round(theaterRadius / 1000)} KM THEATER
            </span>
            <span className="text-slate-600 hidden sm:inline">|</span>
            <span className="text-slate-400 hidden sm:inline">
              HDG {String(playerHeadingDeg).padStart(3, '0')}° · ALT {space.altitudeKm.toFixed(1)} KM · SPD {Math.round(space.speed)} M/S
            </span>
          </div>

          {/* Filter Chips */}
          <div className="flex items-center gap-1">
            {(
              [
                ['all', 'ALL'],
                ['hostile', `HOSTILES (${hostileCount})`],
                ['friendly', `ALLIES (${friendlyCount})`],
                ['objective', 'WAYPOINTS'],
                ['hazard', 'HAZARDS'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveFilter(key as ContactFilter)}
                className={`px-2.5 py-1 text-[10px] uppercase font-mono-tabular tracking-[0.1em] border transition-colors cursor-pointer ${
                  activeFilter === key
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200 font-semibold'
                    : 'bg-[#080d16] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* SVG Interactive Canvas */}
        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onWheel={handleWheel}
          className="flex-1 relative overflow-hidden cursor-crosshair touch-none bg-[radial-gradient(ellipse_at_center,rgba(8,16,32,0.6)_0%,rgba(4,7,13,0.98)_80%)]"
        >
          <svg
            viewBox={`0 0 ${svgViewBoxSize} ${svgViewBoxSize}`}
            className="w-full h-full"
            style={{ shapeRendering: 'geometricPrecision' }}
          >
            <defs>
              {/* Tactical Grid Pattern */}
              <pattern id="tacGridMajor" width="200" height="200" patternUnits="userSpaceOnUse">
                <path d="M 200 0 L 0 0 0 200" fill="none" stroke="rgba(56,189,248,0.06)" strokeWidth="1" />
                <circle cx="200" cy="0" r="1.5" fill="rgba(56,189,248,0.2)" />
                <circle cx="0" cy="200" r="1.5" fill="rgba(56,189,248,0.2)" />
              </pattern>
              {/* Sensor Arc Sweep Gradient */}
              <radialGradient id="playerSensorAura" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.22" />
                <stop offset="60%" stopColor="#38bdf8" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Tactical Grid Backdrop */}
            <rect width={svgViewBoxSize} height={svgViewBoxSize} fill="url(#tacGridMajor)" />

            {/* Theater Boundary Perimeter */}
            <circle
              cx={theaterCenterSvg.x}
              cy={theaterCenterSvg.y}
              r={theaterRadiusSvg}
              fill="none"
              stroke="rgba(239,68,68,0.35)"
              strokeWidth="2.5"
              strokeDasharray="12 8"
            />
            <circle
              cx={theaterCenterSvg.x}
              cy={theaterCenterSvg.y}
              r={theaterRadiusSvg * 0.94}
              fill="none"
              stroke="rgba(239,68,68,0.12)"
              strokeWidth="1"
            />

            {/* Concentric Distance Rings from Player */}
            {[2500, 5000, 10000, 20000].map((dist) => {
              const rSvg = dist * scaleFactor;
              if (rSvg < 15 || rSvg > svgViewBoxSize) return null;
              return (
                <g key={`ring-${dist}`}>
                  <circle
                    cx={playerSvgPos.x}
                    cy={playerSvgPos.y}
                    r={rSvg}
                    fill="none"
                    stroke="rgba(148,163,184,0.14)"
                    strokeWidth="1"
                    strokeDasharray="4 6"
                  />
                  <text
                    x={playerSvgPos.x + rSvg + 4}
                    y={playerSvgPos.y + 3}
                    fill="rgba(148,163,184,0.45)"
                    fontSize="11"
                    fontFamily="monospace"
                  >
                    {dist >= 1000 ? `${dist / 1000}KM` : `${dist}M`}
                  </text>
                </g>
              );
            })}

            {/* Player Forward Heading Vector & Sensor Scanning Arc */}
            {(() => {
              const hRad = ((playerHeadingDeg - 90) * Math.PI) / 180;
              const fwdLen = 140;
              const fx = playerSvgPos.x + Math.cos(hRad) * fwdLen;
              const fy = playerSvgPos.y + Math.sin(hRad) * fwdLen;
              return (
                <g>
                  {/* Forward Line */}
                  <line
                    x1={playerSvgPos.x}
                    y1={playerSvgPos.y}
                    x2={fx}
                    y2={fy}
                    stroke="rgba(56,189,248,0.7)"
                    strokeWidth="1.5"
                    strokeDasharray="6 3"
                  />
                  {/* Sensor Aura */}
                  <circle
                    cx={playerSvgPos.x}
                    cy={playerSvgPos.y}
                    r={85}
                    fill="url(#playerSensorAura)"
                  />
                </g>
              );
            })()}

            {/* Entity Contacts */}
            {filteredBlips.map((b) => {
              const pos = toSvgCoords(b.worldX, b.worldZ);
              const isSelected = selectedBlip?.id === b.id;
              const isHostile = b.kind === 'fighter' || b.kind === 'capital';
              const isBoss = b.subKind === 'boss' || b.kind === 'capital';
              const isBomber = b.subKind === 'bomber';
              const isWingman = b.subKind === 'wingman';
              const isCarrier = b.subKind === 'carrier';

              return (
                <g
                  key={b.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedContactId(b.id);
                  }}
                  className="cursor-pointer group"
                >
                  {/* Selected / Locked Brackets */}
                  {(isSelected || b.isLocked) && (
                    <g>
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r={isBoss ? 26 : 18}
                        stroke={b.isLocked ? '#fbbf24' : '#38bdf8'}
                        strokeWidth="1.8"
                        strokeDasharray="6 4"
                        fill="none"
                        className="animate-pulse"
                      />
                      <rect
                        x={pos.x - (isBoss ? 28 : 20)}
                        y={pos.y - (isBoss ? 28 : 20)}
                        width={isBoss ? 56 : 40}
                        height={isBoss ? 56 : 40}
                        fill="none"
                        stroke={b.isLocked ? '#fbbf24' : '#38bdf8'}
                        strokeWidth="1.5"
                      />
                    </g>
                  )}

                  {/* Icon Rendering per Entity Type */}
                  {isBoss ? (
                    /* Boss / Capital Ship: Heavy Prominent Warship Silhouette */
                    <g>
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r={22}
                        fill="none"
                        stroke="#ef4444"
                        strokeWidth="1.5"
                        strokeDasharray="4 3"
                      />
                      <polygon
                        points={`${pos.x},${pos.y - 18} ${pos.x - 12},${pos.y - 6} ${pos.x - 10},${pos.y + 14} ${pos.x},${pos.y + 8} ${pos.x + 10},${pos.y + 14} ${pos.x + 12},${pos.y - 6}`}
                        fill="#dc2626"
                        stroke="#fca5a5"
                        strokeWidth="2"
                      />
                    </g>
                  ) : isBomber ? (
                    /* Bomber: Heavy Threat Orange Diamond/Wedge */
                    <polygon
                      points={`${pos.x},${pos.y - 12} ${pos.x - 11},${pos.y + 9} ${pos.x + 11},${pos.y + 9}`}
                      fill="#f97316"
                      stroke="#fdba74"
                      strokeWidth="1.6"
                    />
                  ) : isCarrier ? (
                    /* Allied Carrier Flagship: Massive Cyan Warship Profile */
                    <polygon
                      points={`${pos.x},${pos.y - 20} ${pos.x - 14},${pos.y - 8} ${pos.x - 12},${pos.y + 16} ${pos.x},${pos.y + 10} ${pos.x + 12},${pos.y + 16} ${pos.x + 14},${pos.y - 8}`}
                      fill="#0284c7"
                      stroke="#7dd3fc"
                      strokeWidth="2"
                    />
                  ) : isWingman ? (
                    /* Wingman: Friendly Emerald Starfighter */
                    <polygon
                      points={`${pos.x},${pos.y - 10} ${pos.x - 7},${pos.y + 7} ${pos.x},${pos.y + 3} ${pos.x + 7},${pos.y + 7}`}
                      fill="#10b981"
                      stroke="#6ee7b7"
                      strokeWidth="1.4"
                    />
                  ) : isHostile ? (
                    /* Standard Hostile Fighter: Sharp Crimson Diamond */
                    <polygon
                      points={`${pos.x},${pos.y - 9} ${pos.x - 7},${pos.y} ${pos.x},${pos.y + 9} ${pos.x + 7},${pos.y}`}
                      fill="#ef4444"
                      stroke="#fca5a5"
                      strokeWidth="1.2"
                    />
                  ) : b.kind === 'beacon' || b.kind === 'waypoint' ? (
                    /* Objective Beacon / Waypoint: Pulsing Gold/Green Diamond */
                    <polygon
                      points={`${pos.x},${pos.y - 11} ${pos.x - 9},${pos.y} ${pos.x},${pos.y + 11} ${pos.x + 9},${pos.y}`}
                      fill={b.kind === 'beacon' ? '#10b981' : '#f59e0b'}
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                  ) : (
                    /* Asteroid / Nav Hazard */
                    <circle cx={pos.x} cy={pos.y} r={7} fill="#64748b" opacity="0.6" />
                  )}

                  {/* Contact Tag Text */}
                  {(zoom >= 0.85 || isBoss || isCarrier || isSelected) && b.label && (
                    <text
                      x={pos.x}
                      y={pos.y + (isBoss ? 26 : 18)}
                      textAnchor="middle"
                      fill={isBoss ? '#fca5a5' : isCarrier ? '#7dd3fc' : isWingman ? '#6ee7b7' : isHostile ? '#f87171' : '#94a3b8'}
                      fontSize={isBoss ? '12' : '10'}
                      fontFamily="monospace"
                      fontWeight={isBoss || isCarrier ? 'bold' : 'normal'}
                    >
                      {b.label}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Player Starfighter Center Silhouette */}
            <g>
              {/* Outer Guidance Crosshairs */}
              <circle
                cx={playerSvgPos.x}
                cy={playerSvgPos.y}
                r={24}
                fill="none"
                stroke="rgba(56,189,248,0.5)"
                strokeWidth="1.2"
              />
              {/* Sleek Forward Stealth Chevron */}
              <polygon
                points={`${playerSvgPos.x},${playerSvgPos.y - 15} ${playerSvgPos.x - 11},${playerSvgPos.y + 11} ${playerSvgPos.x},${playerSvgPos.y + 4} ${playerSvgPos.x + 11},${playerSvgPos.y + 11}`}
                fill="#38bdf8"
                stroke="#ffffff"
                strokeWidth="1.8"
              />
              <text
                x={playerSvgPos.x}
                y={playerSvgPos.y + 26}
                textAnchor="middle"
                fill="#e0f2fe"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="bold"
              >
                YOU · {space.selectedShipName.toUpperCase()}
              </text>
            </g>
          </svg>

          {/* On-Map Floating Viewport Controls */}
          <div className="absolute bottom-4 left-4 flex items-center gap-2 bg-[#070b13]/85 backdrop-blur-md p-1.5 border border-slate-700/80 rounded">
            <button
              type="button"
              title="Zoom In"
              onClick={() => setZoom((z) => Math.min(4.5, z * 1.25))}
              className="p-1.5 hover:bg-slate-700/60 rounded text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <span className="text-[10px] font-mono-tabular px-1.5 text-slate-300 min-w-[42px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              title="Zoom Out"
              onClick={() => setZoom((z) => Math.max(0.25, z * 0.8))}
              className="p-1.5 hover:bg-slate-700/60 rounded text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-slate-700">|</span>
            <button
              type="button"
              title="Center on Player [C]"
              onClick={handleCenterOnPlayer}
              className="flex items-center gap-1.5 px-2 py-1 text-[10px] font-mono-tabular uppercase tracking-[0.1em] text-sky-300 hover:bg-sky-500/20 rounded transition-colors cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>Center [C]</span>
            </button>
          </div>

          {/* Pan / Drag Indicator Toast */}
          <div className="absolute top-3 right-3 text-[10px] font-mono-tabular text-slate-500 uppercase tracking-[0.12em] bg-[#070b13]/80 px-2 py-1 rounded border border-slate-800">
            DRAG TO PAN · WHEEL TO ZOOM
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* RIGHT SIDEBAR: SELECTED CONTACT DOSSIER & MISSION COMMAND          */}
      {/* =================================================================== */}
      <div className="w-full xl:w-96 shrink-0 bg-[#070b13] flex flex-col p-4 md:p-5 gap-4 overflow-y-auto">
        {/* Selected Contact Telemetry Dossier */}
        <div className="border border-slate-800 rounded bg-[#090e18] p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
            <span className="text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-slate-400">
              TARGET TELEMETRY
            </span>
            {selectedBlip?.isLocked && (
              <span className="text-[9px] font-mono-tabular uppercase px-1.5 py-0.5 bg-amber-500/20 border border-amber-400 text-amber-300 rounded font-semibold">
                LOCKED
              </span>
            )}
          </div>

          {selectedBlip ? (
            <div className="space-y-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display font-bold text-base text-white uppercase tracking-[0.05em]">
                    {selectedBlip.label ?? 'UNKNOWN CONTACT'}
                  </h3>
                  <span
                    className={`text-[9px] font-mono-tabular uppercase px-1.5 py-0.5 rounded ${
                      selectedBlip.kind === 'capital' || selectedBlip.subKind === 'boss'
                        ? 'bg-rose-950/80 text-rose-300 border border-rose-500/50'
                        : selectedBlip.subKind === 'bomber'
                          ? 'bg-orange-950/80 text-orange-300 border border-orange-500/50'
                          : selectedBlip.subKind === 'wingman' || selectedBlip.subKind === 'carrier'
                            ? 'bg-sky-950/80 text-sky-300 border border-sky-500/50'
                            : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {selectedBlip.subKind?.toUpperCase() ?? selectedBlip.kind.toUpperCase()}
                  </span>
                </div>
                <div className="text-[11px] font-mono-tabular text-slate-400 mt-1 flex flex-wrap gap-x-4 gap-y-1">
                  <span>
                    DIST: <span className="text-white font-semibold">
                      {selectedBlip.distanceMeters >= 1000
                        ? `${(selectedBlip.distanceMeters / 1000).toFixed(2)} KM`
                        : `${selectedBlip.distanceMeters} M`}
                    </span>
                  </span>
                  <span>
                    BRG: <span className="text-white font-semibold">{selectedBlip.bearingDeg}°</span>
                  </span>
                  <span>
                    ELEV: <span className="text-white font-semibold">{selectedBlip.elevationMeters ?? 0} M</span>
                  </span>
                </div>
              </div>

              {/* Shield & Hull Meters */}
              {(selectedBlip.hullPct !== undefined || selectedBlip.shieldPct !== undefined) && (
                <div className="space-y-1.5 pt-1">
                  {selectedBlip.shieldPct !== undefined && (
                    <div>
                      <div className="flex justify-between text-[10px] font-mono-tabular text-sky-300 uppercase mb-0.5">
                        <span>Shields</span>
                        <span>{selectedBlip.shieldPct}%</span>
                      </div>
                      <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-700/60">
                        <div
                          className="h-full bg-sky-400 transition-all duration-300"
                          style={{ width: `${selectedBlip.shieldPct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {selectedBlip.hullPct !== undefined && (
                    <div>
                      <div className="flex justify-between text-[10px] font-mono-tabular text-emerald-300 uppercase mb-0.5">
                        <span>Hull Armor</span>
                        <span>{selectedBlip.hullPct}%</span>
                      </div>
                      <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-700/60">
                        <div
                          className={`h-full transition-all duration-300 ${
                            selectedBlip.hullPct < 30 ? 'bg-rose-500' : 'bg-emerald-400'
                          }`}
                          style={{ width: `${selectedBlip.hullPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Subsystems Breakdown for Active Capital Boss */}
              {space.capitalShip &&
                (selectedBlip.kind === 'capital' || selectedBlip.subKind === 'boss') && (
                  <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                    <span className="text-[10px] font-mono-tabular text-slate-400 uppercase tracking-[0.1em] block">
                      CAPITAL SUBSYSTEMS ({space.capitalShip.name})
                    </span>
                    <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono-tabular">
                      {Object.entries(space.capitalShip.subsystems).map(([key, sub]) => (
                        <div
                          key={key}
                          className={`p-1.5 rounded border ${
                            sub.destroyed
                              ? 'bg-rose-950/30 border-rose-900/60 text-slate-500 line-through'
                              : 'bg-slate-900/80 border-slate-800 text-slate-300'
                          }`}
                        >
                          <div className="font-semibold truncate">{sub.label}</div>
                          <div className="text-[9px] text-slate-400">
                            {sub.destroyed ? 'OFFLINE' : `${Math.round((sub.health / sub.maxHealth) * 100)}%`}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>
          ) : (
            <div className="text-center py-6 text-slate-500 text-xs font-mono-tabular">
              CLICK A CONTACT TO INSPECT TELEMETRY
            </div>
          )}
        </div>

        {/* Mission Objectives Checklist */}
        <div className="border border-slate-800 rounded bg-[#090e18] p-4 space-y-2.5">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
            <span className="text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-sky-300">
              {activeLevel?.code ?? activeMission?.code ?? 'OPERATION'} OBJECTIVES
            </span>
            <span className="text-[10px] font-mono-tabular text-slate-400">
              {space.hostilesRemaining} HOSTILES LEFT
            </span>
          </div>
          <div>
            <h4 className="text-sm font-display font-semibold text-white uppercase">
              {activeLevel?.name ?? activeMission?.title ?? 'Sector Defense'}
            </h4>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              {activeLevel?.briefing ?? activeMission?.briefingSummary ?? space.missionObjectiveLabel}
            </p>
          </div>
        </div>

        {/* Tactical Squadron Commands (F1-F4) */}
        <div className="border border-slate-800 rounded bg-[#090e18] p-3 space-y-2">
          <span className="text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-slate-400 block">
            WINGMAN PROTOCOL (CURRENT: {space.wingmanCommand?.toUpperCase() ?? 'COVER'})
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              ['attack', 'ATTACK (F1)', 'Engage Target'],
              ['defend', 'DEFEND (F2)', 'Protect Carrier'],
              ['cover', 'COVER (F3)', 'Escort Player'],
              ['regroup', 'REGROUP (F4)', 'Formation'],
            ].map(([cmd, label, sub]) => (
              <button
                key={cmd}
                type="button"
                onClick={() => onIssueWingmanCommand?.(cmd as WingmanCommandId)}
                className={`p-2 border text-left rounded transition-colors cursor-pointer ${
                  space.wingmanCommand === cmd
                    ? 'bg-sky-500/20 border-sky-400 text-white font-semibold'
                    : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                <div className="text-[10px] font-mono-tabular font-bold">{label}</div>
                <div className="text-[9px] text-slate-500">{sub}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Primary Action Button: Return to Flight Cockpit */}
        <div className="mt-auto pt-2">
          <button
            type="button"
            data-testid="return-to-flight-btn"
            onClick={onCloseToCombat}
            className="w-full min-h-[46px] px-4 py-2.5 bg-sky-500 hover:bg-sky-400 text-[#05080f] font-mono-tabular font-bold uppercase tracking-[0.16em] text-xs flex items-center justify-center gap-2 rounded transition-colors shadow-[0_0_15px_rgba(14,165,233,0.3)] cursor-pointer"
          >
            <Navigation className="w-4 h-4" />
            <span>ENGAGE / RETURN TO COCKPIT [ESC / M]</span>
          </button>
        </div>
      </div>
    </div>
  );
};
