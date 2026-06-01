import React from 'react';
import { Shield, Zap, Battery, Cpu, Lock, Check, Sparkles, Coins, HelpCircle } from 'lucide-react';
import { DroneSpec, PlayerStats, DroneUpgrades } from '../types';

interface DroneShopProps {
  playerStats: PlayerStats;
  droneSpecs: DroneSpec[];
  onEquip: (id: string) => void;
  onUnlock: (id: string) => void;
  onUpgrade: (droneId: string, upgradeType: keyof DroneUpgrades) => void;
  onClose: () => void;
}

export const DroneShop: React.FC<DroneShopProps> = ({
  playerStats,
  droneSpecs,
  onEquip,
  onUnlock,
  onUpgrade,
  onClose,
}) => {
  const currentEquipped = playerStats.equippedDrone;
  const activeDrone = droneSpecs.find((d) => d.id === currentEquipped) || droneSpecs[0];
  const activeUpgrades = playerStats.upgrades[activeDrone.id] || { thrust: 1, agility: 1, battery: 1, gyro: 1 };

  // Calculate costs
  const getUpgradeCost = (currentLevel: number) => {
    if (currentLevel >= 5) return Infinity;
    return currentLevel * 25 + 15; // e.g. Lvl 1->2 costs 40, 2->3 costs 65, 3->4 costs 90, 4->5 costs 115
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/85 backdrop-blur-md p-4 overflow-y-auto animate-fade-in">
      <div id="drone-shop-container" className="w-full max-w-5xl bg-zinc-900 border border-zinc-800 rounded-2xl flex flex-col md:flex-row shadow-2xl overflow-hidden max-h-[90vh]">
        
        {/* Left Side: Drone Selection List */}
        <div className="w-full md:w-5/12 border-b md:border-b-0 md:border-r border-zinc-800 p-6 flex flex-col justify-between overflow-y-auto bg-zinc-950/20">
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2.5 bg-yellow-500/10 rounded-xl border border-yellow-500/30">
                <Coins className="w-6 h-6 text-yellow-500 animate-pulse" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-zinc-100 tracking-tight font-sans">AeroPoly Fleet</h2>
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <span>Balance:</span>
                  <span className="font-bold text-yellow-500 font-mono text-sm">{playerStats.credits} Credits</span>
                </div>
              </div>
            </div>

            <p className="text-xs text-zinc-400 mb-6">
              Select or unlock customized drone constructs. Each has distinct aerodynamic behaviors, shapes, and lighting profiles.
            </p>

            <div className="space-y-3.5">
              {droneSpecs.map((drone) => {
                const isUnlocked = playerStats.unlockedDrones.includes(drone.id);
                const isEquipped = currentEquipped === drone.id;

                return (
                  <div
                    key={drone.id}
                    onClick={() => {
                      if (isUnlocked) {
                        onEquip(drone.id);
                      }
                    }}
                    className={`w-full text-left p-4 rounded-xl border transition-all duration-300 relative group flex justify-between items-center ${
                      isEquipped
                        ? 'border-emerald-500/50 bg-emerald-500/[0.04] cursor-default'
                        : isUnlocked
                        ? 'border-zinc-800 hover:border-zinc-700 bg-zinc-900/40 hover:bg-zinc-900/75 cursor-pointer'
                        : 'border-zinc-800/40 bg-zinc-950/40 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-4 h-4 rounded-full border-2"
                        style={{
                          borderColor: drone.color,
                          backgroundColor: isEquipped ? drone.color : 'transparent',
                        }}
                      />
                      <div>
                        <div className="font-semibold text-sm text-zinc-100 group-hover:text-white transition-colors">
                          {drone.name}
                        </div>
                        <div className="text-xs text-zinc-400 font-mono capitalize">
                          {drone.modelType} class
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center">
                      {isEquipped ? (
                        <span className="px-2.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-[10px] text-emerald-400 font-medium">
                          EQUIPPED
                        </span>
                      ) : isUnlocked ? (
                        <span className="text-xs text-zinc-500 group-hover:text-zinc-300 font-medium select-none">
                          Ready to Fly
                        </span>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (playerStats.credits >= drone.price) {
                              onUnlock(drone.id);
                            }
                          }}
                          disabled={playerStats.credits < drone.price}
                          className={`flex items-center gap-1 px-3 py-1.5 rounded-lg font-mono text-xs font-bold transition-all ${
                            playerStats.credits >= drone.price
                              ? 'bg-yellow-500 text-zinc-950 hover:bg-yellow-400 cursor-pointer shadow-lg shadow-yellow-500/10'
                              : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                          }`}
                        >
                          <Lock className="w-3 h-3" />
                          <span>{drone.price} CR</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-zinc-800/60 text-[11px] text-zinc-500 text-center">
            Earn more credits by completing Racing rings and Cargo runs.
          </div>
        </div>

        {/* Right Side: Specifications & Core Hardware Upgrades */}
        <div className="flex-1 p-6 flex flex-col justify-between overflow-y-auto">
          <div>
            {/* Header / Active Drone presentation */}
            <div className="flex justify-between items-start mb-6 border-b border-zinc-800 pb-5">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[10px] uppercase font-mono tracking-wider text-emerald-400 bg-emerald-500/5 px-2.5 py-0.5 rounded-full border border-emerald-500/20 mb-2">
                  <Sparkles className="w-3.5 h-3.5" /> Drone Mechanics Configuration
                </span>
                <h3 className="text-2xl font-black text-zinc-50 font-sans tracking-tight">
                  {activeDrone.name}
                </h3>
                <p className="text-xs text-zinc-400 mt-1 max-w-md">
                  {activeDrone.description}
                </p>
              </div>
              <button
                onClick={onClose}
                className="px-4 py-2 border border-zinc-800 hover:border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded-xl text-xs font-medium cursor-pointer transition-colors"
              >
                Launch Simulator
              </button>
            </div>

            {/* Core Stats overview */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              {[
                { name: 'Base Speed', val: activeDrone.speed, label: 'm/s scaling', icon: Zap, color: 'text-amber-400' },
                { name: 'Aerodynamics', val: activeDrone.handling, label: 'Yaw coefficient', icon: Cpu, color: 'text-indigo-400' },
                { name: 'Stability', val: activeDrone.stability, label: 'Auto-level strength', icon: Shield, color: 'text-emerald-400' },
                { name: 'Battery Range', val: activeDrone.battery, label: 'Total energy capacity', icon: Battery, color: 'text-sky-400' },
              ].map((stat, idx) => (
                <div key={idx} className="p-3 bg-zinc-900 border border-zinc-800/80 rounded-xl relative overflow-hidden">
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-[11px] text-zinc-400 font-medium">{stat.name}</span>
                    <stat.icon className={`w-4 h-4 ${stat.color}`} />
                  </div>
                  <div className="text-xl font-bold text-zinc-100 font-mono">
                    {Math.round(stat.val * 10)} <span className="text-[10px] text-zinc-500 font-normal">pts</span>
                  </div>
                  <div className="text-[10px] text-zinc-500 font-mono mt-0.5 leading-none">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>

            {/* Tiered Module Upgrades with pricing */}
            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400 font-sans mb-3.5 flex items-center gap-1.5">
              <span>Hardware Modules (Pre-fitted Tuning)</span>
            </h4>

            <div className="space-y-3">
              {[
                {
                  id: 'thrust' as const,
                  name: 'Hyper-Thrust Propellers',
                  desc: 'Extends pitch speed acceleration ceiling.',
                  level: activeUpgrades.thrust,
                  icon: Zap,
                  accentClass: 'text-amber-400',
                  bgClass: 'bg-amber-400/5 border-amber-400/20',
                },
                {
                  id: 'agility' as const,
                  name: 'Carbon-Fiber Pivot Agility',
                  desc: 'Sharpens yaw, roll rate angular corrections.',
                  level: activeUpgrades.agility,
                  icon: Cpu,
                  accentClass: 'text-indigo-400',
                  bgClass: 'bg-indigo-400/5 border-indigo-400/20',
                },
                {
                  id: 'battery' as const,
                  name: 'Graphene Anode Cells',
                  desc: 'Reduces energy discharge velocity under boost.',
                  level: activeUpgrades.battery,
                  icon: Battery,
                  accentClass: 'text-sky-400',
                  bgClass: 'bg-sky-400/5 border-sky-400/20',
                },
                {
                  id: 'gyro' as const,
                  name: 'Military-Grade Gyroscopes',
                  desc: 'Strengthens inertial dampers, prevents drift.',
                  level: activeUpgrades.gyro,
                  icon: Shield,
                  accentClass: 'text-emerald-400',
                  bgClass: 'bg-emerald-500/5 border-emerald-500/20',
                },
              ].map((ug) => {
                const cost = getUpgradeCost(ug.level);
                const canAfford = playerStats.credits >= cost && ug.level < 5;

                return (
                  <div
                    key={ug.id}
                    className="p-4 bg-zinc-900 border border-zinc-800/80 rounded-xl flex flex-col sm:flex-row justify-between sm:items-center gap-4 transition-all duration-300 hover:border-zinc-700/60"
                  >
                    {/* Left: Info */}
                    <div className="flex items-start gap-3">
                      <div className={`p-2.5 rounded-lg border ${ug.bgClass} flex-shrink-0`}>
                        <ug.icon className={`w-5 h-5 ${ug.accentClass}`} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-zinc-100">{ug.name}</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.2 bg-zinc-800 text-zinc-400 rounded-md font-mono border border-zinc-700/40">
                            Lv. {ug.level}/5
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400 mt-0.5">{ug.desc}</p>
                      </div>
                    </div>

                    {/* Right: Step Indicator & Upgrade Action */}
                    <div className="flex items-center gap-4.5 justify-between sm:justify-end">
                      {/* Grid representation */}
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((step) => (
                          <div
                            key={step}
                            className={`w-4 h-2.5 rounded-sm transition-all duration-300 ${
                              step <= ug.level
                                ? 'bg-emerald-400 border border-emerald-400/20 shadow-sm shadow-emerald-400/20'
                                : 'bg-zinc-800'
                            }`}
                          />
                        ))}
                      </div>

                      {ug.level >= 5 ? (
                        <span className="px-2.5 py-1 text-[10px] font-bold bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-lg select-none">
                          MAXED
                        </span>
                      ) : (
                        <button
                          onClick={() => onUpgrade(activeDrone.id, ug.id)}
                          disabled={!canAfford}
                          className={`px-3 py-1.5 rounded-lg flex items-center gap-1 font-mono text-xs font-bold transition-all ${
                            canAfford
                              ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 cursor-pointer shadow-lg shadow-emerald-500/10'
                              : 'bg-zinc-800 text-zinc-500 cursor-not-allowed border border-zinc-800/60'
                          }`}
                        >
                          <Coins className="w-3.5 h-3.5" />
                          <span>{cost} CR</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-zinc-800 flex flex-col sm:flex-row justify-between items-center gap-3">
            <span className="text-[11px] text-zinc-500 flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-zinc-400" />
              <span>Dampening coefficients adjust real-time drift scaling inside 3D frame callbacks.</span>
            </span>
            <button
              onClick={onClose}
              className="w-full sm:w-auto px-6 py-2.5 bg-zinc-100 hover:bg-white text-zinc-950 rounded-xl text-xs font-bold transition-all shadow-md shadow-zinc-100/5 cursor-pointer active:scale-95"
            >
              Apply and Deploy Flight Group
            </button>
          </div>
        </div>
        
      </div>
    </div>
  );
};
