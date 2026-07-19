import React, { useState } from 'react';
import { 
  Sliders, Shield, Wind, Palette, Check, RefreshCw, 
  HelpCircle, Zap, ShieldAlert, Anchor, Compass, Mic, Sparkles
} from 'lucide-react';
import { PIDControllers, WindConfig, DroneCustomization, DroneState } from '../types';
import { VoiceControl } from './VoiceControl';
import { AiCodeGenerator } from './AiCodeGenerator';

interface ControlPanelProps {
  droneState: DroneState;
  pid: PIDControllers;
  wind: WindConfig;
  customization: DroneCustomization;
  testStand: boolean;
  armDrone: (armed: boolean) => void;
  setThrottle: (val: number) => void;
  updatePidManual: (axis: 'roll' | 'pitch' | 'yaw', field: 'kp' | 'ki' | 'kd', val: number) => void;
  setAttitudeTargets: (roll: number, pitch: number, yaw: number) => void;
  setWind: (w: WindConfig) => void;
  setCustomization: (c: DroneCustomization) => void;
  setTestStand: (stand: boolean) => void;
  handleIncomingMqtt: (topic: string, message: string) => void;
  addConsoleLog: (tag: 'ESP32' | 'MPU6050' | 'MQTT' | 'PID' | 'WIFI', message: string, type?: 'info' | 'warn' | 'error') => void;
  activeTab: 'flight' | 'pid' | 'wind' | 'style' | 'voice' | 'ai-code';
  setActiveTab: (tab: 'flight' | 'pid' | 'wind' | 'style' | 'voice' | 'ai-code') => void;
  onVoiceListeningChange?: (listening: boolean) => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  droneState,
  pid,
  wind,
  customization,
  testStand,
  armDrone,
  setThrottle,
  updatePidManual,
  setAttitudeTargets,
  setWind,
  setCustomization,
  setTestStand,
  handleIncomingMqtt,
  addConsoleLog,
  activeTab,
  setActiveTab,
  onVoiceListeningChange,
}) => {
  const [pidTab, setPidTab] = useState<'roll' | 'pitch' | 'yaw'>('roll');
  const [showHelp, setShowHelp] = useState<string | null>(null);

  // Styling presets
  const colorPresets = [
    { name: 'Carbon Stealth', frame: '#1e293b', propeller: '#475569', led: '#10b981' },
    { name: 'Rescue Pulse', frame: '#f97316', propeller: '#ffffff', led: '#ef4444' },
    { name: 'Neon Racer', frame: '#7c3aed', propeller: '#f43f5e', led: '#06b6d4' },
    { name: 'Emerald Cyber', frame: '#15803d', propeller: '#10b981', led: '#eab308' },
  ];

  const handleApplyPreset = (preset: typeof colorPresets[0]) => {
    setCustomization({
      ...customization,
      frameColor: preset.frame,
      propellerColor: preset.propeller,
      ledColor: preset.led,
    });
  };

  const getWindIntensityLabel = (intensity: number) => {
    if (intensity === 0) return '0: Tenang (No Wind)';
    if (intensity <= 2) return `${intensity}: Semilir Ringan (Light Breeze)`;
    if (intensity <= 5) return `${intensity}: Angin Sedang (Moderate Wind)`;
    if (intensity <= 8) return `${intensity}: Angin Kencang (Strong Wind)`;
    return `${intensity}: Badai Ekstrem (Gale/Storm)`;
  };

  return (
    <div className="w-full bg-slate-900/30 border border-slate-800 rounded-lg p-4 flex flex-col h-full" id="drone_control_panel">
      
      {/* Category Tabs */}
      <div className="flex border-b border-slate-800 pb-2 mb-4 overflow-x-auto gap-2 scrollbar-none">
        <button
          onClick={() => setActiveTab('flight')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded border text-[11px] font-mono whitespace-nowrap cursor-pointer transition ${activeTab === 'flight' ? 'bg-slate-800 border-cyan-500/50 text-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.2)]' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
        >
          <Sliders className="w-3.5 h-3.5" />
          PENERBANGAN
        </button>
        <button
          onClick={() => setActiveTab('pid')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded border text-[11px] font-mono whitespace-nowrap cursor-pointer transition ${activeTab === 'pid' ? 'bg-slate-800 border-cyan-500/50 text-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.2)]' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
        >
          <Zap className="w-3.5 h-3.5" />
          PID TUNER
        </button>
        <button
          onClick={() => setActiveTab('wind')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded border text-[11px] font-mono whitespace-nowrap cursor-pointer transition ${activeTab === 'wind' ? 'bg-slate-800 border-cyan-500/50 text-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.2)]' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
        >
          <Wind className="w-3.5 h-3.5" />
          ANGIN SIM
        </button>
        <button
          onClick={() => setActiveTab('style')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded border text-[11px] font-mono whitespace-nowrap cursor-pointer transition ${activeTab === 'style' ? 'bg-slate-800 border-cyan-500/50 text-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.2)]' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
        >
          <Palette className="w-3.5 h-3.5" />
          KUSTOM MODEL
        </button>
        <button
          onClick={() => setActiveTab('voice')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded border text-[11px] font-mono whitespace-nowrap cursor-pointer transition ${activeTab === 'voice' ? 'bg-slate-800 border-cyan-500/50 text-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.2)]' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
        >
          <Mic className="w-3.5 h-3.5" />
          KONTROL SUARA
        </button>
        <button
          onClick={() => setActiveTab('ai-code')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded border text-[11px] font-mono whitespace-nowrap cursor-pointer transition ${activeTab === 'ai-code' ? 'bg-slate-800 border-cyan-500/50 text-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.2)]' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
        >
          <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
          GENERATOR KODE (AI)
        </button>
      </div>

      {/* TAB CONTENT AREA */}
      <div className="flex-grow flex flex-col justify-between">
        
        {/* TAB 1: FLIGHT STICKS & TELEMETRY */}
        {activeTab === 'flight' && (
          <div className="space-y-4 animate-fadeIn">
            
            {/* System Armed Safety switch */}
            <div className="flex items-center justify-between p-3 rounded bg-slate-950 border border-slate-800">
              <div className="flex items-center gap-3">
                <div className={`p-1.5 rounded ${droneState.isArmed ? 'bg-rose-500/10 text-rose-500 animate-pulse' : 'bg-emerald-500/10 text-emerald-400'}`}>
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-[11px] font-bold text-slate-200 tracking-tight uppercase">ARMING SWITCH</h4>
                  <p className="text-[9px] text-slate-500 font-sans mt-0.5">Sistem wajib di-Arm untuk memulai simulasi flight.</p>
                </div>
              </div>
              
              <button
                onClick={() => armDrone(!droneState.isArmed)}
                className={`px-3 py-1.5 rounded text-[10px] font-bold uppercase transition cursor-pointer tracking-wider border ${droneState.isArmed ? 'bg-rose-950 border-rose-500 text-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.3)]' : 'bg-slate-900 border-emerald-500/50 text-emerald-400 hover:bg-emerald-950/20'}`}
              >
                {droneState.isArmed ? 'DISARM' : 'ARM SYSTEM'}
              </button>
            </div>

            {/* Test Stand vs Free Flight toggle */}
            <div className="flex items-center justify-between p-3 rounded bg-slate-950 border border-slate-800">
              <div className="flex items-center gap-3">
                <div className={`p-1.5 rounded ${testStand ? 'bg-cyan-500/10 text-cyan-400' : 'bg-pink-500/10 text-pink-400'}`}>
                  <Anchor className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-[11px] font-bold text-slate-200 tracking-tight uppercase">DUDUKAN FLIGHT STAND</h4>
                  <p className="text-[9px] text-slate-500 font-sans mt-0.5">Mengunci XYZ drone untuk mempermudah tuning PID.</p>
                </div>
              </div>
              
              <button
                onClick={() => setTestStand(!testStand)}
                className={`px-3 py-1.5 rounded text-[10px] font-bold uppercase transition cursor-pointer border ${testStand ? 'bg-cyan-950 border-cyan-500 text-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.2)]' : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'}`}
              >
                {testStand ? 'Tethered' : 'Free Flight'}
              </button>
            </div>

            {/* Sliders stick control inputs */}
            <div className="space-y-3 pt-1">
              <h4 className="text-[10px] font-mono text-slate-500 font-bold uppercase tracking-widest border-b border-slate-800 pb-1">TRANSMITTER OVERRIDE</h4>
              
              {/* Throttle slider */}
              <div className="space-y-1 bg-slate-950/40 p-2.5 rounded border border-slate-800/50">
                <div className="flex justify-between text-[11px] font-mono">
                  <span className="text-slate-400 font-semibold flex items-center gap-1">⚡ Throttle (Elevasi)</span>
                  <span className="text-cyan-400 font-bold">{Math.round(droneState.throttle)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={droneState.throttle}
                  onChange={(e) => setThrottle(Number(e.target.value))}
                  className="w-full h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-cyan-500"
                />
                <div className="flex justify-between text-[8px] text-slate-600 font-mono">
                  <span>0% (Idle)</span>
                  <span>Hover (~{Math.round(customization.weight * 33)}%)</span>
                  <span>100% (Max)</span>
                </div>
              </div>

              {/* Pitch slider */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1 bg-slate-950/40 p-2.5 rounded border border-slate-800/50">
                  <div className="flex justify-between text-[11px] font-mono">
                    <span className="text-slate-400">📐 Target Pitch</span>
                    <span className="text-cyan-400 font-bold">{droneState.targetPitch}°</span>
                  </div>
                  <input
                    type="range"
                    min="-25"
                    max="25"
                    value={droneState.targetPitch}
                    onChange={(e) => setAttitudeTargets(droneState.targetRoll, Number(e.target.value), droneState.targetYaw)}
                    className="w-full h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-cyan-500"
                  />
                  <div className="flex justify-between text-[8px] text-slate-600 font-mono">
                    <span>Maju (-25°)</span>
                    <span>Mundur (+25°)</span>
                  </div>
                </div>

                {/* Roll slider */}
                <div className="space-y-1 bg-slate-950/40 p-2.5 rounded border border-slate-800/50">
                  <div className="flex justify-between text-[11px] font-mono">
                    <span className="text-slate-400">📐 Target Roll</span>
                    <span className="text-cyan-400 font-bold">{droneState.targetRoll}°</span>
                  </div>
                  <input
                    type="range"
                    min="-25"
                    max="25"
                    value={droneState.targetRoll}
                    onChange={(e) => setAttitudeTargets(Number(e.target.value), droneState.targetPitch, droneState.targetYaw)}
                    className="w-full h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-cyan-500"
                  />
                  <div className="flex justify-between text-[8px] text-slate-600 font-mono">
                    <span>Kiri (-25°)</span>
                    <span>Kanan (+25°)</span>
                  </div>
                </div>
              </div>

              {/* Yaw slider */}
              <div className="space-y-1 bg-slate-950/40 p-2.5 rounded border border-slate-800/50">
                <div className="flex justify-between text-[11px] font-mono">
                  <span className="text-slate-400">🔄 Target Yaw (Heading)</span>
                  <span className="text-cyan-400 font-bold">{droneState.targetYaw}°</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="359"
                  value={droneState.targetYaw}
                  onChange={(e) => setAttitudeTargets(droneState.targetRoll, droneState.targetPitch, Number(e.target.value))}
                  className="w-full h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-cyan-500"
                />
                <div className="flex justify-between text-[8px] text-slate-600 font-mono">
                  <span>N (0°)</span>
                  <span>E (90°)</span>
                  <span>S (180°)</span>
                  <span>W (270°)</span>
                </div>
              </div>

            </div>

          </div>
        )}

        {/* TAB 2: PID CALIBRATION CONTROLLER */}
        {activeTab === 'pid' && (
          <div className="space-y-4 animate-fadeIn">
            
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="text-[11px] font-bold text-slate-200 flex items-center gap-1.5 font-mono">
                ⚙️ ESP32 PID GAINS
                <button 
                  onClick={() => setShowHelp(showHelp === 'pid' ? null : 'pid')}
                  className="text-slate-500 hover:text-slate-300 transition cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Quick Preset Buttons */}
              <button 
                onClick={() => {
                  handleIncomingMqtt('esp32/drone/pid', JSON.stringify({ axis: 'roll', kp: 1.5, ki: 0.1, kd: 0.4 }));
                  handleIncomingMqtt('esp32/drone/pid', JSON.stringify({ axis: 'pitch', kp: 1.5, ki: 0.1, kd: 0.4 }));
                  handleIncomingMqtt('esp32/drone/pid', JSON.stringify({ axis: 'yaw', kp: 2.0, ki: 0.05, kd: 0.2 }));
                }}
                className="flex items-center gap-1 text-[9px] font-bold font-mono text-cyan-400 hover:text-cyan-300 transition cursor-pointer bg-slate-900 border border-slate-800 px-2 py-0.5 rounded"
              >
                <RefreshCw className="w-2.5 h-2.5" /> DEFAULT PID
              </button>
            </div>

            {/* Help Block explaining PID control loops */}
            {showHelp === 'pid' && (
              <div className="p-2.5 rounded bg-slate-950 border border-slate-850 text-[10px] text-slate-400 space-y-1 leading-relaxed font-sans animate-fadeIn">
                <p>💡 <span className="font-semibold text-slate-200">Bagaimana Cara Kerja Kalibrasi PID?</span></p>
                <p>• <span className="text-cyan-400 font-bold">Kp (Proportional)</span>: Koreksi instan. Terlalu tinggi memicu osilasi cepat.</p>
                <p>• <span className="text-emerald-400 font-bold">Ki (Integral)</span>: Akumulasi error. Menghilangkan drift akibat angin.</p>
                <p>• <span className="text-amber-400 font-bold">Kd (Derivative)</span>: Meredam perubahan sudut. Berfungsi sebagai rem lembut.</p>
              </div>
            )}

            {/* Sub-tabs Roll, Pitch, Yaw select */}
            <div className="grid grid-cols-3 gap-1 bg-slate-950 border border-slate-850 p-0.5 rounded text-[10px] font-mono text-center">
              <button
                onClick={() => setPidTab('roll')}
                className={`py-1 rounded font-bold cursor-pointer transition ${pidTab === 'roll' ? 'bg-slate-800 text-cyan-400 border border-slate-700' : 'text-slate-500 hover:text-slate-300 border border-transparent'}`}
              >
                ROLL AXIS
              </button>
              <button
                onClick={() => setPidTab('pitch')}
                className={`py-1 rounded font-bold cursor-pointer transition ${pidTab === 'pitch' ? 'bg-slate-800 text-cyan-400 border border-slate-700' : 'text-slate-500 hover:text-slate-300 border border-transparent'}`}
              >
                PITCH AXIS
              </button>
              <button
                onClick={() => setPidTab('yaw')}
                className={`py-1 rounded font-bold cursor-pointer transition ${pidTab === 'yaw' ? 'bg-slate-800 text-cyan-400 border border-slate-700' : 'text-slate-500 hover:text-slate-300 border border-transparent'}`}
              >
                YAW AXIS
              </button>
            </div>

            {/* Tuning Sliders for active axis */}
            {['roll', 'pitch', 'yaw'].map((axis) => {
              if (pidTab !== axis) return null;
              const currentAxisSettings = pid[axis as 'roll' | 'pitch' | 'yaw'];
              return (
                <div key={axis} className="space-y-3 pt-1">
                  
                  {/* Kp Slider */}
                  <div className="space-y-1 bg-slate-950/40 border border-slate-800/60 p-2.5 rounded">
                    <div className="flex justify-between text-[11px] font-mono">
                      <span className="text-slate-400 font-semibold">Proportional Gain (Kp)</span>
                      <span className="text-cyan-400 font-bold">{currentAxisSettings.kp.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="4"
                      step="0.05"
                      value={currentAxisSettings.kp}
                      onChange={(e) => updatePidManual(axis as any, 'kp', Number(e.target.value))}
                      className="w-full h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-cyan-500"
                    />
                    <div className="flex justify-between text-[8px] text-slate-600 font-mono">
                      <span>0.00 (Slowing)</span>
                      <span>Osilasi (4.00)</span>
                    </div>
                  </div>

                  {/* Ki Slider */}
                  <div className="space-y-1 bg-slate-950/40 border border-slate-800/60 p-2.5 rounded">
                    <div className="flex justify-between text-[11px] font-mono">
                      <span className="text-slate-400 font-semibold">Integral Gain (Ki)</span>
                      <span className="text-emerald-400 font-bold">{currentAxisSettings.ki.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.01"
                      value={currentAxisSettings.ki}
                      onChange={(e) => updatePidManual(axis as any, 'ki', Number(e.target.value))}
                      className="w-full h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-emerald-500"
                    />
                    <div className="flex justify-between text-[8px] text-slate-600 font-mono">
                      <span>0.00 (No accumulation)</span>
                      <span>Runaway (1.00)</span>
                    </div>
                  </div>

                  {/* Kd Slider */}
                  <div className="space-y-1 bg-slate-950/40 border border-slate-800/60 p-2.5 rounded">
                    <div className="flex justify-between text-[11px] font-mono">
                      <span className="text-slate-400 font-semibold">Derivative Gain (Kd)</span>
                      <span className="text-amber-400 font-bold">{currentAxisSettings.kd.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1.5"
                      step="0.02"
                      value={currentAxisSettings.kd}
                      onChange={(e) => updatePidManual(axis as any, 'kd', Number(e.target.value))}
                      className="w-full h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-amber-500"
                    />
                    <div className="flex justify-between text-[8px] text-slate-600 font-mono">
                      <span>0.00 (No damping)</span>
                      <span>Stiff (1.50)</span>
                    </div>
                  </div>

                </div>
              );
            })}

          </div>
        )}

        {/* TAB 3: ENVIRONMENTAL WIND SIMULATION */}
        {activeTab === 'wind' && (
          <div className="space-y-4 animate-fadeIn">
            
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="text-[11px] font-bold text-slate-200 flex items-center gap-1.5 font-mono">
                💨 GANGGUAN ANGIN
                <button 
                  onClick={() => setShowHelp(showHelp === 'wind' ? null : 'wind')}
                  className="text-slate-500 hover:text-slate-300 transition cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Reset wind button */}
              <button 
                onClick={() => setWind({ intensity: 0, direction: 0, turbulence: 1 })}
                className="text-[9px] font-bold font-mono text-pink-400 hover:text-pink-300 transition cursor-pointer bg-slate-900 border border-slate-800 px-2 py-0.5 rounded"
              >
                MATIKAN ANGIN
              </button>
            </div>

            {/* Help Block explaining Wind physics in PID */}
            {showHelp === 'wind' && (
              <div className="p-2.5 rounded bg-slate-950 border border-slate-850 text-[10px] text-slate-400 space-y-1 leading-relaxed font-sans animate-fadeIn">
                <p>💨 <span className="font-semibold text-slate-200">Bagaimana Pengaruh Angin?</span></p>
                <p>Angin menghasilkan gaya geser linear & torque. Gunakan <span className="text-emerald-400 font-bold">Ki</span> agar drone tidak terdorong miring dari setpoint target.</p>
              </div>
            )}

            {/* Wind Intensity slider */}
            <div className="space-y-1 bg-slate-950/40 p-2.5 rounded border border-slate-800/60">
              <div className="flex justify-between text-[11px] font-mono">
                <span className="text-slate-300">Intensitas Kecepatan Angin</span>
                <span className="text-pink-400 font-bold">{getWindIntensityLabel(wind.intensity)}</span>
              </div>
              <input
                type="range"
                min="0"
                max="10"
                value={wind.intensity}
                onChange={(e) => setWind({ ...wind, intensity: Number(e.target.value) })}
                className="w-full h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-pink-500"
              />
            </div>

            {/* Wind Direction slider with visual mini Compass */}
            <div className="space-y-2.5 bg-slate-950/40 p-2.5 rounded border border-slate-800/60">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <span className="text-[11px] font-mono text-slate-300 block">Arah Angin (Direction)</span>
                  <span className="text-[10px] font-mono text-slate-400 font-bold">{wind.direction}° (Blowing {
                    wind.direction === 0 ? 'to N' :
                    wind.direction < 90 ? 'to NE' :
                    wind.direction === 90 ? 'to E' :
                    wind.direction < 180 ? 'to SE' :
                    wind.direction === 180 ? 'to S' :
                    wind.direction < 270 ? 'to SW' :
                    wind.direction === 270 ? 'to W' : 'to NW'
                  })</span>
                </div>
                
                {/* Visual compass arrow */}
                <div className="w-8 h-8 rounded-full border border-slate-800 bg-slate-900/60 flex items-center justify-center relative">
                  <Compass className="w-4 h-4 text-slate-600" />
                  <div 
                    className="absolute w-0.5 h-4 bg-pink-500 origin-bottom rounded transition-transform duration-200" 
                    style={{ transform: `rotate(${wind.direction}deg)`, top: '4px' }}
                  />
                </div>
              </div>

              <input
                type="range"
                min="0"
                max="359"
                value={wind.direction}
                onChange={(e) => setWind({ ...wind, direction: Number(e.target.value) })}
                className="w-full h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-pink-500"
              />
            </div>

            {/* Turbulence slider */}
            <div className="space-y-1 bg-slate-950/40 p-2.5 rounded border border-slate-800/60">
              <div className="flex justify-between text-[11px] font-mono">
                <span className="text-slate-300">Level Turbulensi / Gusts</span>
                <span className="text-pink-400 font-bold">Lvl {wind.turbulence}</span>
              </div>
              <input
                type="range"
                min="1"
                max="5"
                value={wind.turbulence}
                onChange={(e) => setWind({ ...wind, turbulence: Number(e.target.value) })}
                className="w-full h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-pink-500"
              />
              <p className="text-[8px] text-slate-600 font-mono mt-0.5">Mengontrol frekuensi dan amplitudo kepakan angin acak yang menggoncang kestabilan drone.</p>
            </div>

          </div>
        )}

        {/* TAB 4: VISUAL DRONE CUSTOMIZATION */}
        {activeTab === 'style' && (
          <div className="space-y-4 animate-fadeIn">
            
            <h4 className="text-[11px] font-bold text-slate-200 border-b border-slate-800 pb-2 flex items-center gap-1.5 font-mono">
              🎨 MODEL CUSTOMIZATION
            </h4>

            {/* Styling Presets */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-mono text-slate-500 font-bold uppercase tracking-wider">TEMA PRESET INSTAN:</label>
              <div className="grid grid-cols-2 gap-2">
                {colorPresets.map((preset) => (
                  <button
                    key={preset.name}
                    onClick={() => handleApplyPreset(preset)}
                    className="p-1.5 rounded bg-slate-950 border border-slate-850 hover:border-slate-800 text-left text-[10px] font-mono text-slate-300 transition flex items-center justify-between cursor-pointer"
                  >
                    <span>{preset.name}</span>
                    <div className="flex gap-0.5">
                      <div className="w-2 h-2 rounded-full border border-slate-900" style={{ backgroundColor: preset.frame }} />
                      <div className="w-2 h-2 rounded-full border border-slate-900" style={{ backgroundColor: preset.propeller }} />
                      <div className="w-2 h-2 rounded-full border border-slate-900" style={{ backgroundColor: preset.led }} />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Individual material coloring presets */}
            <div className="space-y-2 pt-1 text-[10px]">
              
              {/* Frame color preset picker */}
              <div className="flex items-center justify-between">
                <span className="font-mono text-slate-350">Warna Frame Drone</span>
                <div className="flex gap-1">
                  {['#1e293b', '#f97316', '#7c3aed', '#15803d', '#3b82f6'].map((col) => (
                    <button
                      key={col}
                      onClick={() => setCustomization({ ...customization, frameColor: col })}
                      className={`w-4 h-4 rounded-full border transition cursor-pointer relative ${customization.frameColor === col ? 'border-cyan-400 scale-110' : 'border-slate-800'}`}
                      style={{ backgroundColor: col }}
                    >
                      {customization.frameColor === col && <Check className="w-2.5 h-2.5 text-white absolute inset-0 m-auto font-bold" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Propeller color preset picker */}
              <div className="flex items-center justify-between border-t border-slate-850 pt-2">
                <span className="font-mono text-slate-350">Warna Propeller</span>
                <div className="flex gap-1">
                  {['#ef4444', '#ffffff', '#f43f5e', '#10b981', '#eab308'].map((col) => (
                    <button
                      key={col}
                      onClick={() => setCustomization({ ...customization, propellerColor: col })}
                      className={`w-4 h-4 rounded-full border transition cursor-pointer relative ${customization.propellerColor === col ? 'border-cyan-400 scale-110' : 'border-slate-800'}`}
                      style={{ backgroundColor: col }}
                    >
                      {customization.propellerColor === col && <Check className="w-2.5 h-2.5 text-slate-900 absolute inset-0 m-auto font-bold" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* LED color preset picker */}
              <div className="flex items-center justify-between border-t border-slate-850 pt-2">
                <span className="font-mono text-slate-350">Warna LED Telemetri</span>
                <div className="flex gap-1">
                  {['#10b981', '#ef4444', '#06b6d4', '#eab308', '#d946ef'].map((col) => (
                    <button
                      key={col}
                      onClick={() => setCustomization({ ...customization, ledColor: col })}
                      className={`w-4 h-4 rounded-full border transition cursor-pointer relative ${customization.ledColor === col ? 'border-cyan-400 scale-110' : 'border-slate-800'}`}
                      style={{ backgroundColor: col }}
                    >
                      {customization.ledColor === col && <Check className="w-2.5 h-2.5 text-slate-950 absolute inset-0 m-auto font-bold" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Drone Weight characteristics slider */}
              <div className="space-y-1 border-t border-slate-850 pt-2">
                <div className="flex justify-between text-[11px] font-mono">
                  <span className="text-slate-300">Massa Bobot Drone (Inersia)</span>
                  <span className="text-cyan-400 font-bold">{customization.weight.toFixed(1)} kg</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="3.0"
                  step="0.1"
                  value={customization.weight}
                  onChange={(e) => setCustomization({ ...customization, weight: Number(e.target.value) })}
                  className="w-full h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-cyan-500"
                />
                <p className="text-[8px] text-slate-600 font-mono">
                  Bobot mempengaruhi gravitasi. Drone <span className="text-slate-400">ringan (0.5kg)</span> sangat lincah, sedangkan drone <span className="text-slate-400">berat (3.0kg)</span> memiliki inersia tinggi.
                </p>
              </div>

            </div>

          </div>
        )}

        {/* TAB 5: VOICE CONTROL COGNITIVE ENGINE */}
        {activeTab === 'voice' && (
          <VoiceControl
            droneState={droneState}
            armDrone={armDrone}
            setThrottle={setThrottle}
            setAttitudeTargets={setAttitudeTargets}
            addConsoleLog={addConsoleLog}
            onListeningChange={onVoiceListeningChange}
          />
        )}

        {/* TAB 6: AI SOURCE CODE GENERATOR */}
        {activeTab === 'ai-code' && (
          <AiCodeGenerator
            pid={pid}
            customization={customization}
            addConsoleLog={addConsoleLog}
          />
        )}

        {/* Safety Reset button */}
        <div className="mt-4 border-t border-slate-850 pt-3 flex gap-3">
          <button
            onClick={() => handleIncomingMqtt('esp32/drone/cmd', JSON.stringify({ command: 'RESET' }))}
            className="flex items-center justify-center gap-1 px-3 py-1.5 rounded border border-slate-800 hover:border-slate-700 bg-slate-800/20 hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition text-[10px] font-bold font-mono cursor-pointer w-full"
          >
            <RefreshCw className="w-3 h-3" />
            RESET POSISI & SUDUT
          </button>
        </div>

      </div>

    </div>
  );
};
