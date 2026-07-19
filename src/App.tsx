import { useState, useEffect } from 'react';
import { 
  Cpu, Radio, ShieldAlert, Wifi, BatteryCharging, 
  Clock, Database, RefreshCw, Layers, Compass, Mic
} from 'lucide-react';
import { useDroneSimulation } from './hooks/useDroneSimulation';
import { DroneCanvas } from './components/DroneCanvas';
import { EspSimulation } from './components/EspSimulation';
import { MqttPanel } from './components/MqttPanel';
import { ControlPanel } from './components/ControlPanel';

export default function App() {
  const sim = useDroneSimulation();
  const [uptime, setUptime] = useState(0);
  const [activeTab, setActiveTab] = useState<'flight' | 'pid' | 'wind' | 'style' | 'voice' | 'ai-code'>('flight');
  const [isVoiceListening, setIsVoiceListening] = useState(false);

  // Uptime tracking for the ESP32 system
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (sim.droneState.isArmed) {
      interval = setInterval(() => {
        setUptime((prev) => prev + 1);
      }, 1000);
    } else {
      setUptime(0);
    }
    return () => clearInterval(interval);
  }, [sim.droneState.isArmed]);

  const formatUptime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col font-mono selection:bg-cyan-500 selection:text-slate-950" id="aeronautics_simulation_root">
      
      {/* 1. HIGH DENSITY STATIONS HEADER */}
      <header className="border-b border-slate-850 bg-slate-900/50 backdrop-blur px-6 py-3 flex flex-col md:flex-row items-center justify-between gap-4 sticky top-0 z-50 shrink-0">
        
        {/* Brand identity */}
        <div className="flex items-center gap-4">
          <div className="w-3 h-3 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
          <div>
            <h1 className="text-lg font-bold tracking-tighter text-white flex items-center gap-2">
              FLIGHTCORE <span className="text-slate-500 font-normal text-xs uppercase bg-slate-900 border border-slate-800 px-2 py-0.5 rounded tracking-normal">v1.4-Cortex</span>
            </h1>
            <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">
              Simulasi ESP32 + MPU6050 Flight Controller • MQTT Stream • Babylon.js
            </p>
          </div>
        </div>

        {/* High Density System Status Ribbon */}
        <div className="flex flex-wrap items-center justify-center md:justify-end gap-6 text-xs font-mono">
          
          <div className="flex flex-col">
            <span className="text-slate-500 text-[10px] uppercase tracking-wider">ESP32 STATE</span>
            <span className={sim.droneState.isArmed ? "text-amber-400 font-semibold" : "text-emerald-400 font-semibold"}>
              {sim.droneState.isArmed ? "ARMED (READY)" : "DISARMED (STABLE)"}
            </span>
          </div>

          <div className="flex flex-col">
            <span className="text-slate-500 text-[10px] uppercase tracking-wider">WIFI CONNECTION</span>
            <span className="text-cyan-400 font-semibold">CONNECTED [-48 dBm]</span>
          </div>

          <div className="flex flex-col">
            <span className="text-slate-500 text-[10px] uppercase tracking-wider">MQTT BROKER</span>
            <span className="text-pink-400 font-semibold truncate max-w-[150px]" title={sim.brokerUrl}>
              {sim.brokerConnected ? sim.brokerUrl : 'LOCAL SANDBOX'}
            </span>
          </div>

          <div className="flex flex-col">
            <span className="text-slate-500 text-[10px] uppercase tracking-wider">LIPO BATTERY</span>
            <span className="text-violet-400 font-semibold">
              {(12.59 - (sim.droneState.isArmed ? 0.9 * (sim.droneState.throttle / 100) : 0)).toFixed(2)}V
            </span>
          </div>

          <div className="flex flex-col">
            <span className="text-slate-500 text-[10px] uppercase tracking-wider">SYSTEM UPTIME</span>
            <span className="text-white font-semibold">{formatUptime(uptime)}</span>
          </div>

          {/* Highly visible Voice Control shortcut & status button */}
          <button
            onClick={() => setActiveTab('voice')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded border transition cursor-pointer text-[11px] font-mono font-bold tracking-tight ${
              isVoiceListening 
                ? 'bg-red-950/60 border-red-500 text-red-400 animate-pulse shadow-[0_0_10px_rgba(239,68,68,0.2)]' 
                : activeTab === 'voice'
                ? 'bg-cyan-950/60 border-cyan-500/50 text-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.2)]'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-cyan-400 hover:border-cyan-500/30'
            }`}
            title="Buka Tab Kontrol Suara & Kelola Perintah"
          >
            <Mic className={`w-3.5 h-3.5 ${isVoiceListening ? 'text-red-400' : 'text-cyan-400 animate-pulse'}`} />
            <span>KONTROL SUARA: {isVoiceListening ? 'MENDENGAR...' : 'SIAP'}</span>
          </button>

          <div className={`px-4 py-1.5 border rounded font-bold transition text-xs tracking-widest ${sim.droneState.isArmed ? 'bg-amber-950/40 border-amber-500 text-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.2)] animate-pulse' : 'bg-slate-900 border-slate-800 text-slate-500'}`}>
            {sim.droneState.isArmed ? 'ARMED' : 'SAFE'}
          </div>

        </div>

      </header>

      {/* 2. DASHBOARD BODY GRID SYSTEM */}
      <main className="flex-grow p-4 md:p-6 space-y-6 max-w-[1700px] w-full mx-auto">
        
        {/* UPPER FLOOR: 3D Lab Canvas & Calibration Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch min-h-[520px]">
          
          {/* Left Wing: Visual 3D Space */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col h-[520px] lg:h-auto">
            <DroneCanvas
              droneState={sim.droneState}
              mpuData={sim.mpuData}
              wind={sim.wind}
              customization={sim.customization}
              testStand={sim.testStand}
              tickSimulation={sim.tickSimulation}
              startDragInteraction={sim.startDragInteraction}
              updateDragInteraction={sim.updateDragInteraction}
              endDragInteraction={sim.endDragInteraction}
              isDragging={sim.isDragging}
            />
          </div>

          {/* Right Wing: Sliders & Settings Panel */}
          <div className="lg:col-span-5 xl:col-span-4 flex flex-col">
            <ControlPanel
              droneState={sim.droneState}
              pid={sim.pid}
              wind={sim.wind}
              customization={sim.customization}
              testStand={sim.testStand}
              armDrone={sim.armDrone}
              setThrottle={sim.setThrottle}
              updatePidManual={sim.updatePidManual}
              setAttitudeTargets={sim.setAttitudeTargets}
              setWind={sim.setWind}
              setCustomization={sim.setCustomization}
              setTestStand={sim.setTestStand}
              handleIncomingMqtt={sim.handleIncomingMqtt}
              addConsoleLog={sim.addConsoleLog}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              onVoiceListeningChange={setIsVoiceListening}
            />
          </div>

        </div>

        {/* LOWER FLOOR: Microelectronics laboratory Wiring Board & MQTT Packet Timeline */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
          
          {/* Bottom Left Panel: Hardware wiring laboratory & Serial console */}
          <div className="flex flex-col">
            <EspSimulation
              consoleLogs={sim.consoleLogs}
              mpuData={sim.mpuData}
              isArmed={sim.droneState.isArmed}
              clearLogs={sim.clearLogs}
            />
          </div>

          {/* Bottom Right Panel: MQTT Packet network visualizer */}
          <div className="flex flex-col">
            <MqttPanel
              mqttMessages={sim.mqttMessages}
              mqttConnected={sim.mqttConnected}
              brokerConnected={sim.brokerConnected}
              brokerUrl={sim.brokerUrl}
              setBrokerUrl={sim.setBrokerUrl}
              setBrokerConnected={sim.setBrokerConnected}
              handleIncomingMqtt={sim.handleIncomingMqtt}
              addConsoleLog={sim.addConsoleLog}
            />
          </div>

        </div>

      </main>

      {/* 3. SUBTLE STATUS FOOTER */}
      <footer className="border-t border-slate-900 bg-slate-900/50 px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-[10px] font-mono text-slate-500">
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></div>
          <span>SIMULATOR STATUS: <span className="text-slate-400 font-bold">READY (60 FPS STABLE)</span></span>
        </div>
        <div>
          <span>FLIGHTCORE AVIONICS sim • CORTEX v1.4.0-MQTT • LICENSED RESEARCH</span>
        </div>
      </footer>

    </div>
  );
}
