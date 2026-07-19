import React, { useEffect, useRef, useState } from 'react';
import { Cpu, RotateCcw, AlertTriangle, Play, Pause, Terminal } from 'lucide-react';
import { ConsoleLog, Mpu6050Data } from '../types';

interface EspSimulationProps {
  consoleLogs: ConsoleLog[];
  mpuData: Mpu6050Data;
  isArmed: boolean;
  clearLogs: () => void;
}

export const EspSimulation: React.FC<EspSimulationProps> = ({
  consoleLogs,
  mpuData,
  isArmed,
  clearLogs,
}) => {
  const terminalContainerRef = useRef<HTMLDivElement | null>(null);
  const [autoScroll, setAutoScroll] = useState<boolean>(true);
  const [filter, setFilter] = useState<string>('all');

  // Auto-scroll the serial terminal logs to the bottom without page shifting
  useEffect(() => {
    if (autoScroll && terminalContainerRef.current) {
      terminalContainerRef.current.scrollTop = terminalContainerRef.current.scrollHeight;
    }
  }, [consoleLogs, autoScroll]);

  // Log level color mappings
  const getLogColorClass = (type: ConsoleLog['type'], tag: ConsoleLog['tag']) => {
    if (type === 'error') return 'text-red-400 font-semibold';
    if (type === 'warn') return 'text-amber-400 font-semibold';
    
    switch (tag) {
      case 'MPU6050': return 'text-cyan-400';
      case 'MQTT': return 'text-pink-400';
      case 'PID': return 'text-emerald-400';
      case 'WIFI': return 'text-indigo-400';
      default: return 'text-slate-300';
    }
  };

  const filteredLogs = consoleLogs.filter(log => {
    if (filter === 'all') return true;
    if (filter === 'error') return log.type === 'error' || log.type === 'warn';
    return log.tag.toLowerCase() === filter.toLowerCase();
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full" id="esp32_hardware_and_serial_view">
      
      {/* Visual ESP32 + MPU6050 Wiring Schematic Panel */}
      <div className="lg:col-span-5 p-4 rounded bg-slate-900/30 border border-slate-800 flex flex-col justify-between min-h-[350px]">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Cpu className="w-4 h-4 text-emerald-400" />
            <h3 className="font-bold text-slate-200 text-xs tracking-wider font-mono uppercase">ESP32 & MPU6050 HARDWARE LAB</h3>
          </div>
          <p className="text-[11px] text-slate-400 mb-4 font-sans">
            Visualisasi pin out fisik I2C bus komunikasi antara mikrokontroler <span className="text-slate-200">ESP32</span> dan sensor <span className="text-slate-200">MPU6050</span>.
          </p>

          {/* Interactive Hardware Diagrams */}
          <div className="relative border border-slate-800 rounded p-3 bg-slate-950 flex flex-col justify-center items-center gap-6 min-h-[200px] overflow-hidden">
            
            {/* Grid Pattern Background */}
            <div className="absolute inset-0 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:16px_16px] opacity-40 pointer-events-none" />

            {/* Wire line representation overlay */}
            <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-20 flex justify-center items-center pointer-events-none">
              <svg className="w-full h-full max-w-[280px]" viewBox="0 0 100 100">
                {/* VCC Wire (Red) */}
                <path d="M 25 35 L 25 20 L 75 20 L 75 35" fill="none" stroke="#ef4444" strokeWidth="2" strokeDasharray={isArmed ? "none" : "none"} />
                {/* GND Wire (Black) */}
                <path d="M 30 35 L 30 25 L 70 25 L 70 35" fill="none" stroke="#64748b" strokeWidth="2" />
                {/* SDA Wire (Blue) */}
                <path d="M 35 35 L 35 75 L 65 75 L 65 35" fill="none" stroke="#06b6d4" strokeWidth="2" className={isArmed ? "animate-pulse" : ""} />
                {/* SCL Wire (Yellow) */}
                <path d="M 40 35 L 40 80 L 60 80 L 60 35" fill="none" stroke="#eab308" strokeWidth="2" className={isArmed ? "animate-pulse" : ""} />
              </svg>
            </div>

            {/* Microcontrollers Blocks */}
            <div className="flex justify-between items-center w-full max-w-[320px] relative z-10">
              
              {/* ESP32 DEV BOARD */}
              <div className="flex flex-col items-center">
                <div className="px-2.5 py-3.5 rounded bg-slate-800 border-2 border-emerald-500 shadow-md text-center w-28 relative">
                  <div className="absolute top-1 left-1/2 -translate-x-1/2 w-4 h-2 rounded-b bg-slate-700 border border-slate-600" /> {/* USB connector */}
                  <div className="text-[9px] font-bold text-slate-200 tracking-wider">ESP32-WROOM</div>
                  <div className="w-5 h-5 my-1.5 bg-slate-700 rounded-sm flex items-center justify-center mx-auto border border-slate-600">
                    <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <div className="flex justify-between px-1 text-[7px] font-mono text-slate-400">
                    <div>3V3 <span className="text-red-400">●</span></div>
                    <div><span className="text-slate-400">●</span> GND</div>
                  </div>
                  <div className="flex justify-between px-1 text-[7px] font-mono text-slate-400 mt-0.5">
                    <div>D21 <span className="text-cyan-400">●</span></div>
                    <div><span className="text-yellow-400">●</span> D22</div>
                  </div>
                </div>
                <div className="text-[9px] font-mono text-slate-500 mt-1 font-bold uppercase tracking-wider">Brain (ESP32)</div>
              </div>

              {/* MPU6050 BOARD */}
              <div className="flex flex-col items-center">
                <div className="px-2.5 py-3.5 rounded bg-cyan-950/80 border-2 border-cyan-400 shadow-md text-center w-24">
                  <div className="text-[9px] font-bold text-cyan-300">MPU-6050</div>
                  <div className="text-[7px] text-slate-400 font-mono">6-DOF GYRO+ACCEL</div>
                  
                  {/* Visual chip */}
                  <div className="w-4 h-4 my-1.5 bg-slate-800 rounded mx-auto border border-cyan-800 flex items-center justify-center">
                    <span className="text-[5px] text-cyan-400 font-mono font-bold">IMU</span>
                  </div>

                  <div className="flex justify-around text-[7px] font-mono text-cyan-400/90 gap-1">
                    <div>VCC</div>
                    <div>GND</div>
                    <div>SDA</div>
                    <div>SCL</div>
                  </div>
                </div>
                <div className="text-[9px] font-mono text-slate-500 mt-1 font-bold uppercase tracking-wider">IMU (MPU6050)</div>
              </div>

            </div>

            {/* Real-time raw registers monitoring */}
            <div className="w-full grid grid-cols-2 gap-2 text-[9px] font-mono border-t border-slate-900 pt-2.5">
              <div className="bg-slate-900/60 p-1.5 rounded border border-slate-800">
                <span className="text-cyan-400 font-bold">ACCEL_XYZ (G)</span>
                <div className="text-slate-300 mt-0.5">{mpuData.accelX.toFixed(2)}, {mpuData.accelY.toFixed(2)}, {mpuData.accelZ.toFixed(2)}</div>
              </div>
              <div className="bg-slate-900/60 p-1.5 rounded border border-slate-800">
                <span className="text-purple-400 font-bold">GYRO_XYZ (°/S)</span>
                <div className="text-slate-300 mt-0.5">{mpuData.gyroX.toFixed(0)}, {mpuData.gyroY.toFixed(0)}, {mpuData.gyroZ.toFixed(0)}</div>
              </div>
            </div>

          </div>
        </div>

        {/* Board stats readout */}
        <div className="mt-3 p-2.5 rounded bg-slate-950 border border-slate-850 flex items-center justify-between text-[10px] font-mono">
          <div className="flex items-center gap-1.5">
            <div className={`w-1.5 h-1.5 rounded-full ${isArmed ? 'bg-red-500 animate-pulse' : 'bg-emerald-500'}`} />
            <span className="text-slate-500">Core 0 Task:</span>
            <span className="text-slate-300">{isArmed ? 'WIFI_MQTT' : 'IDLE'}</span>
          </div>
          <div className="text-slate-500">I2C Speed: <span className="text-cyan-400">400 kHz</span></div>
        </div>

      </div>

      {/* Serial Monitor Terminal Console */}
      <div className="lg:col-span-7 p-4 rounded bg-slate-900/30 border border-slate-800 flex flex-col justify-between min-h-[350px]">
        <div>
          {/* Header Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3 border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-cyan-400" />
              <h3 className="font-bold text-slate-200 text-xs tracking-wider font-mono uppercase">ESP32 SERIAL MONITOR</h3>
            </div>
            
            {/* Tag filters */}
            <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono">
              <button 
                onClick={() => setFilter('all')} 
                className={`px-1.5 py-0.5 rounded border transition cursor-pointer ${filter === 'all' ? 'bg-slate-800 border-cyan-500/50 text-cyan-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
              >
                ALL
              </button>
              <button 
                onClick={() => setFilter('esp32')} 
                className={`px-1.5 py-0.5 rounded border transition cursor-pointer ${filter === 'esp32' ? 'bg-slate-800 border-cyan-500/50 text-cyan-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
              >
                ESP
              </button>
              <button 
                onClick={() => setFilter('mpu6050')} 
                className={`px-1.5 py-0.5 rounded border transition cursor-pointer ${filter === 'mpu6050' ? 'bg-slate-800 border-cyan-500/50 text-cyan-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
              >
                IMU
              </button>
              <button 
                onClick={() => setFilter('pid')} 
                className={`px-1.5 py-0.5 rounded border transition cursor-pointer ${filter === 'pid' ? 'bg-slate-800 border-cyan-500/50 text-cyan-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
              >
                PID
              </button>
              <button 
                onClick={() => setFilter('mqtt')} 
                className={`px-1.5 py-0.5 rounded border transition cursor-pointer ${filter === 'mqtt' ? 'bg-slate-800 border-cyan-500/50 text-cyan-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
              >
                MQTT
              </button>
            </div>
          </div>
        </div>

        {/* Terminal Screen log viewport */}
        <div ref={terminalContainerRef} className="flex-grow min-h-[210px] max-h-[210px] rounded bg-slate-950 border border-slate-850 p-2 overflow-y-auto font-mono text-[10px] leading-relaxed select-text scrollbar-thin">
          {filteredLogs.length === 0 ? (
            <div className="text-slate-600 italic text-center py-20">Mencari sinyal output serial...</div>
          ) : (
            filteredLogs.map((log) => (
              <div key={log.id} className="hover:bg-slate-900/40 px-1 py-0.5 rounded transition duration-75 flex gap-1.5">
                <span className="text-slate-600 select-none">[{log.timestamp}]</span>
                <span className="text-slate-550 select-none">[{log.tag}]</span>
                <span className={getLogColorClass(log.type, log.tag)}>{log.message}</span>
              </div>
            ))
          )}
        </div>

        {/* Footer controls */}
        <div className="mt-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-[10px]">
          <div className="flex items-center gap-4 text-slate-550 font-mono">
            <label className="flex items-center gap-1.5 cursor-pointer select-none">
              <input 
                type="checkbox" 
                checked={autoScroll} 
                onChange={(e) => setAutoScroll(e.target.checked)}
                className="rounded accent-cyan-500 bg-slate-950 border-slate-800"
              />
              Auto-Scroll
            </label>
            <div>Baud Rate: <span className="text-cyan-400 font-bold">115200</span></div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button 
              onClick={clearLogs}
              className="flex items-center justify-center gap-1 px-3 py-1.5 rounded border border-slate-800 hover:border-slate-700 bg-slate-800/20 hover:bg-slate-800 text-slate-400 font-mono font-bold cursor-pointer transition w-full sm:w-auto"
            >
              <RotateCcw className="w-3 h-3" />
              RESET SERIAL
            </button>
          </div>
        </div>

      </div>

    </div>
  );
};
