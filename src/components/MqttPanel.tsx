import React, { useState } from 'react';
import { Send, Server, Network, ShieldCheck, ArrowRightLeft, Radio, FileText } from 'lucide-react';
import { MqttMessage } from '../types';

interface MqttPanelProps {
  mqttMessages: MqttMessage[];
  mqttConnected: boolean;
  brokerConnected: boolean;
  brokerUrl: string;
  setBrokerUrl: (url: string) => void;
  setBrokerConnected: (connected: boolean) => void;
  handleIncomingMqtt: (topic: string, message: string) => void;
  addConsoleLog: (tag: 'ESP32' | 'MPU6050' | 'MQTT' | 'PID' | 'WIFI', message: string, type?: 'info' | 'warn' | 'error') => void;
}

export const MqttPanel: React.FC<MqttPanelProps> = ({
  mqttMessages,
  mqttConnected,
  brokerConnected,
  brokerUrl,
  setBrokerUrl,
  setBrokerConnected,
  handleIncomingMqtt,
  addConsoleLog,
}) => {
  const [topic, setTopic] = useState<string>('esp32/drone/cmd');
  const [payload, setPayload] = useState<string>('{"command": "ARM"}');
  const [preset, setPreset] = useState<string>('arm');
  const [expandedMessageId, setExpandedMessageId] = useState<string | null>(null);

  // Apply JSON Presets
  const handlePresetChange = (presetKey: string) => {
    setPreset(presetKey);
    switch (presetKey) {
      case 'arm':
        setTopic('esp32/drone/cmd');
        setPayload('{\n  "command": "ARM"\n}');
        break;
      case 'disarm':
        setTopic('esp32/drone/cmd');
        setPayload('{\n  "command": "DISARM"\n}');
        break;
      case 'reset':
        setTopic('esp32/drone/cmd');
        setPayload('{\n  "command": "RESET"\n}');
        break;
      case 'throttle_50':
        setTopic('esp32/drone/cmd');
        setPayload('{\n  "throttle": 50\n}');
        break;
      case 'tilt_right':
        setTopic('esp32/drone/cmd');
        setPayload('{\n  "targetRoll": 15,\n  "targetPitch": 0\n}');
        break;
      case 'tune_roll_pid':
        setTopic('esp32/drone/pid');
        setPayload('{\n  "axis": "roll",\n  "kp": 1.8,\n  "ki": 0.15,\n  "kd": 0.45\n}');
        break;
      case 'add_wind':
        setTopic('esp32/drone/wind');
        setPayload('{\n  "intensity": 6,\n  "direction": 120\n}');
        break;
      default:
        break;
    }
  };

  const handlePublish = () => {
    if (!mqttConnected) {
      addConsoleLog('MQTT', 'Tidak dapat mengirim pesan. Broker terputus!', 'error');
      return;
    }

    try {
      // Validate JSON
      JSON.parse(payload);
      handleIncomingMqtt(topic, payload);
    } catch (e) {
      addConsoleLog('MQTT', 'Kesalahan Format JSON: Gagal menerbitkan pesan ke broker.', 'error');
      alert('Format JSON tidak valid! Silakan periksa kembali tanda kurung dan tanda kutip.');
    }
  };

  const toggleBroker = () => {
    if (brokerConnected) {
      setBrokerConnected(false);
      addConsoleLog('MQTT', 'Koneksi ke Broker Cloud luar diputuskan. Menggunakan Simulator Lokal.', 'warn');
    } else {
      addConsoleLog('MQTT', `Mencoba koneksi ke WebSockets MQTT Broker: wss://${brokerUrl}/mqtt...`);
      setTimeout(() => {
        setBrokerConnected(true);
        addConsoleLog('MQTT', `Koneksi MQTT Broker Cloud [${brokerUrl}] Berhasil. Tersinkronisasi dengan baik.`, 'info');
      }, 1000);
    }
  };

  const toggleExpandMessage = (id: string) => {
    setExpandedMessageId(expandedMessageId === id ? null : id);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full" id="mqtt_dashboard_network_view">
      
      {/* MQTT Network Settings & Injector */}
      <div className="lg:col-span-5 p-4 rounded bg-slate-900/30 border border-slate-800 flex flex-col justify-between min-h-[400px]">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Server className="w-4 h-4 text-cyan-400" />
            <h3 className="font-bold text-slate-200 text-xs tracking-wider font-mono uppercase">MQTT PACKET INJECTOR</h3>
          </div>
          
          {/* Connection status card */}
          <div className="p-3 rounded bg-slate-950 border border-slate-850 mb-4">
            <div className="flex items-center justify-between border-b border-slate-850 pb-2 mb-2.5">
              <div className="flex items-center gap-2">
                <Radio className={`w-3.5 h-3.5 ${mqttConnected ? 'text-pink-500 animate-pulse' : 'text-slate-600'}`} />
                <span className="text-[10px] font-mono font-bold text-slate-400 tracking-wider">GATEWAY NETWORK</span>
              </div>
              <div className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-pink-500/10 text-pink-400 border border-pink-500/20">
                MQTT V3.1.1
              </div>
            </div>

            <div className="space-y-1.5 text-[10px] font-mono">
              <div className="flex justify-between">
                <span className="text-slate-500">Status Gateway:</span>
                <span className="text-emerald-400 font-bold">ONLINE (LOCAL SIM)</span>
              </div>
              
              <div className="flex flex-col gap-1 pt-2 border-t border-slate-850">
                <label className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Cloud Broker (Opsi):</label>
                <div className="flex gap-1.5">
                  <input 
                    type="text" 
                    value={brokerUrl}
                    onChange={(e) => setBrokerUrl(e.target.value)}
                    disabled={brokerConnected}
                    placeholder="broker.hivemq.com" 
                    className="flex-grow bg-slate-900 border border-slate-800 rounded px-2 py-1 text-[11px] text-slate-300 font-mono focus:outline-none focus:border-cyan-500/50 disabled:opacity-50"
                  />
                  <button 
                    onClick={toggleBroker}
                    className={`px-3 py-1 rounded text-[10px] font-bold font-mono cursor-pointer transition whitespace-nowrap border ${brokerConnected ? 'bg-amber-950 border-amber-500 text-amber-400' : 'bg-slate-900 border-pink-500/50 text-pink-400 hover:bg-pink-950/20'}`}
                  >
                    {brokerConnected ? 'Disconnect' : 'Connect'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Preset templates selector */}
          <div className="space-y-3">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-mono text-slate-500 font-bold uppercase tracking-wider">Template Preset Perintah:</label>
              <select 
                value={preset} 
                onChange={(e) => handlePresetChange(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-[11px] text-slate-300 font-mono focus:outline-none focus:border-cyan-500/50"
              >
                <option value="arm">🚀 ARM Drone (Siap Terbang)</option>
                <option value="disarm">🛑 DISARM Drone (Matikan Mesin)</option>
                <option value="reset">🔄 RESET Koordinat & Orientasi</option>
                <option value="throttle_50">⚡ SET THROTTLE (50%)</option>
                <option value="tilt_right">📐 TILT KANAN (Roll 15°)</option>
                <option value="tune_roll_pid">⚙️ TUNE PID ROLL (Kp, Ki, Kd)</option>
                <option value="add_wind">💨 INTRODUCE WIND DISTURBANCE</option>
              </select>
            </div>

            {/* Custom inputs */}
            <div className="space-y-2">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-mono text-slate-500 font-bold uppercase tracking-wider">Topic:</label>
                <input 
                  type="text" 
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-[11px] text-slate-300 font-mono focus:outline-none focus:border-cyan-500/50"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-mono text-slate-500 font-bold uppercase tracking-wider">Payload (JSON):</label>
                <textarea 
                  value={payload}
                  onChange={(e) => setPayload(e.target.value)}
                  rows={4}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-[11px] text-slate-300 font-mono focus:outline-none focus:border-cyan-500/50 resize-none h-[100px]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Publish Action Button */}
        <button 
          onClick={handlePublish}
          className="mt-3 flex items-center justify-center gap-1.5 w-full py-2 rounded bg-slate-900 border border-pink-500/50 text-pink-400 font-bold font-mono cursor-pointer transition text-[11px] hover:bg-pink-950/25 active:scale-[0.99] shadow-[0_0_8px_rgba(244,63,94,0.1)]"
        >
          <Send className="w-3.5 h-3.5" />
          KIRIM PESAN (MQTT PUB)
        </button>

      </div>

      {/* MQTT Message Stream Logger Timeline */}
      <div className="lg:col-span-7 p-4 rounded bg-slate-900/30 border border-slate-800 flex flex-col justify-between min-h-[400px]">
        <div>
          <div className="flex items-center justify-between mb-3 border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4 text-cyan-400" />
              <h3 className="font-bold text-slate-200 text-xs tracking-wider font-mono uppercase">LIVE MQTT PACKET STREAM</h3>
            </div>
            <div className="text-[10px] font-mono text-slate-500">
              Total: <span className="text-slate-300 font-bold">{mqttMessages.length} PKTS</span>
            </div>
          </div>
          
          <p className="text-[11px] text-slate-400 mb-3 font-sans">
            Memantau paket yang dikirim (<span className="text-emerald-400 font-semibold">PUB</span>) dan diterima (<span className="text-cyan-400 font-semibold">SUB</span>) oleh chip ESP32 secara real-time.
          </p>
        </div>

        {/* Rolling Packet Timeline Stream */}
        <div className="flex-grow min-h-[250px] max-h-[250px] rounded bg-slate-950 border border-slate-850 p-2 overflow-y-auto space-y-1.5 scrollbar-thin">
          {mqttMessages.length === 0 ? (
            <div className="text-slate-650 italic text-center py-20 font-mono text-[11px]">Menunggu transmisi paket data MQTT pertama...</div>
          ) : (
            mqttMessages.map((msg) => {
              const isOut = msg.direction === 'out';
              const isExpanded = expandedMessageId === msg.id;
              
              return (
                <div 
                  key={msg.id} 
                  className={`border rounded transition duration-700 overflow-hidden cursor-pointer ${isOut ? 'border-emerald-950 bg-emerald-950/10 hover:bg-emerald-950/20' : 'border-cyan-950 bg-cyan-950/10 hover:bg-cyan-950/20'}`}
                  onClick={() => toggleExpandMessage(msg.id)}
                >
                  {/* Message header summary row */}
                  <div className="px-2 py-1.5 flex items-center justify-between text-[11px] font-mono">
                    <div className="flex items-center gap-2 overflow-hidden">
                      <span className={`px-1 py-0.5 rounded text-[8px] font-bold uppercase flex items-center gap-0.5 ${isOut ? 'bg-emerald-500/15 text-emerald-400' : 'bg-cyan-500/15 text-cyan-400'}`}>
                        {isOut ? 'PUB' : 'SUB'}
                      </span>
                      <span className="text-slate-400 truncate max-w-[150px] sm:max-w-[220px]" title={msg.topic}>
                        {msg.topic}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0 text-[9px] text-slate-500">
                      <span>{msg.timestamp}</span>
                      <span className="text-slate-600">{isExpanded ? '▲' : '▼'}</span>
                    </div>
                  </div>

                  {/* Expandable full JSON payload view */}
                  {isExpanded ? (
                    <div className="border-t border-slate-900 bg-slate-950/90 p-2 font-mono text-[9px] leading-relaxed text-slate-300 select-text overflow-x-auto whitespace-pre">
                      {(() => {
                        try {
                          return JSON.stringify(JSON.parse(msg.payload), null, 2);
                        } catch (e) {
                          return msg.payload;
                        }
                      })()}
                    </div>
                  ) : (
                    <div className="px-2 pb-1.5 text-[9px] font-mono text-slate-500 truncate">
                      {msg.payload.replace(/\s+/g, ' ')}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Informative MQTT Topics map board */}
        <div className="mt-3 p-2.5 rounded bg-slate-950 border border-slate-850 grid grid-cols-2 gap-x-2.5 text-[9px] font-mono">
          <div className="flex flex-col gap-0.5">
            <span className="text-slate-500 font-bold uppercase tracking-wider">SUBSCRIBE TOPICS:</span>
            <span className="text-cyan-400 font-semibold">esp32/drone/cmd</span>
            <span className="text-cyan-400 font-semibold">esp32/drone/pid</span>
          </div>
          <div className="flex flex-col gap-0.5 border-l border-slate-850 pl-3">
            <span className="text-slate-500 font-bold uppercase tracking-wider">PUBLISH TOPICS:</span>
            <span className="text-emerald-400 font-semibold">esp32/drone/telemetry</span>
          </div>
        </div>

      </div>

    </div>
  );
};
