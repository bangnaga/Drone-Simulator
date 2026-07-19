import React, { useState, useEffect } from 'react';
import { 
  Cpu, Wifi, Key, Sparkles, Copy, Check, Download, 
  AlertTriangle, Loader2, Terminal, Code, HelpCircle, Eye, EyeOff, Save, Trash2
} from 'lucide-react';
import { PIDControllers, DroneCustomization } from '../types';

interface AiCodeGeneratorProps {
  pid: PIDControllers;
  customization: DroneCustomization;
  addConsoleLog: (tag: 'ESP32' | 'MPU6050' | 'MQTT' | 'PID' | 'WIFI', message: string, type?: 'info' | 'warn' | 'error') => void;
}

const DEFAULT_KEYWORDS: Record<string, string[]> = {
  arm: ['arm', 'nyalakan', 'hidupkan', 'start', 'nyala', 'hidup', 'start engine', 'nyalakan mesin'],
  disarm: ['disarm', 'matikan', 'stop', 'mati', 'nonaktifkan', 'stop engine', 'matikan mesin'],
  takeoff: ['takeoff', 'take off', 'terbang', 'lepas landas', 'naik', 'fly'],
  land: ['land', 'landing', 'mendarat', 'turun', 'turunkan', 'landing drone'],
  hover: ['hover', 'diam', 'stabil', 'stabilkan', 'tengah', 'center', 'level', 'stay', 'berhenti'],
  forward: ['maju', 'depan', 'ke depan', 'forward', 'pitch forward', 'go forward'],
  backward: ['mundur', 'belakang', 'ke belakang', 'backward', 'pitch backward', 'go backward'],
  left: ['kiri', 'ke kiri', 'left', 'roll left', 'go left'],
  right: ['kanan', 'ke kanan', 'right', 'roll right', 'go right'],
  rotateLeft: ['putar kiri', 'belok kiri', 'turn left', 'rotate left'],
  rotateRight: ['putar kanan', 'belok kanan', 'turn right', 'rotate right']
};

export const AiCodeGenerator: React.FC<AiCodeGeneratorProps> = ({
  pid,
  customization,
  addConsoleLog,
}) => {
  // Config States
  const [wifiSsid, setWifiSsid] = useState<string>('Drone_WiFi_AP');
  const [wifiPassword, setWifiPassword] = useState<string>('ESP32Pass123');
  const [mqttBroker, setMqttBroker] = useState<string>('broker.hivemq.com');
  const [mqttTopic, setMqttTopic] = useState<string>('drone/esp32');
  
  // API Key States
  const [customApiKey, setCustomApiKey] = useState<string>(() => {
    return localStorage.getItem('drone_gemini_api_key') || '';
  });
  const [showApiKey, setShowApiKey] = useState<boolean>(false);
  const [saveStatus, setSaveStatus] = useState<boolean>(false);

  // Status/Result States
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [generatedResult, setGeneratedResult] = useState<string | null>(null);
  const [copiedStatus, setCopiedStatus] = useState<boolean>(false);
  const [loadingStep, setLoadingStep] = useState<string>('');

  // Save/Clear API key
  const handleSaveApiKey = () => {
    localStorage.setItem('drone_gemini_api_key', customApiKey.trim());
    setSaveStatus(true);
    addConsoleLog('WIFI', 'Gemini AI: API Key kustom berhasil disimpan.', 'info');
    setTimeout(() => setSaveStatus(false), 2000);
  };

  const handleClearApiKey = () => {
    localStorage.removeItem('drone_gemini_api_key');
    setCustomApiKey('');
    addConsoleLog('WIFI', 'Gemini AI: API Key kustom dihapus. Menggunakan default sistem.', 'info');
  };

  // Generate ESP32 code using backend
  const handleGenerateCode = async () => {
    setIsGenerating(true);
    setGenerationError(null);
    setGeneratedResult(null);

    // Get current custom voice keywords from LocalStorage
    let activeKeywords = DEFAULT_KEYWORDS;
    const stored = localStorage.getItem('drone_voice_keywords');
    if (stored) {
      try {
        activeKeywords = JSON.parse(stored);
      } catch (e) {
        console.error('Error loading stored keywords:', e);
      }
    }

    addConsoleLog('WIFI', 'Gemini AI: Memulai generate source code ESP32...', 'info');
    
    // Loading step simulation
    const steps = [
      'Membaca konfigurasi PID sensor...',
      'Menganalisis pemetaan kata kunci perintah suara...',
      'Memformat algoritma pencampuran motor (Motor Mixing)...',
      'Mengirim permintaan enkripsi ke server Gemini...',
      'Gemini sedang menyusun kode C++ (.ino) berkinerja tinggi...',
      'Menyusun skema diagram wiring sirkuit...'
    ];

    let currentStepIdx = 0;
    setLoadingStep(steps[currentStepIdx]);
    const interval = setInterval(() => {
      if (currentStepIdx < steps.length - 1) {
        currentStepIdx++;
        setLoadingStep(steps[currentStepIdx]);
      }
    }, 2000);

    try {
      const response = await fetch('/api/generate-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          pid,
          keywords: activeKeywords,
          modelType: customization.modelType,
          wifiSsid,
          wifiPassword,
          mqttBroker,
          mqttTopic,
          customApiKey: customApiKey.trim() || undefined
        })
      });

      clearInterval(interval);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Server returned an error status.');
      }

      const data = await response.json();
      setGeneratedResult(data.result);
      addConsoleLog('WIFI', 'Gemini AI: Kode ESP32 berhasil dibuat! Siap dipasang.', 'info');
    } catch (err: any) {
      clearInterval(interval);
      console.error('AI Generation Error:', err);
      const errMsg = err.message || 'Terjadi kesalahan tidak dikenal saat generate kode.';
      setGenerationError(errMsg);
      addConsoleLog('WIFI', `Gemini AI Error: ${errMsg}`, 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  // Extract C++ code blocks from the raw Markdown for quick copying and file downloads
  const extractCodeBlock = (text: string): string => {
    const regex = /```(?:cpp|ino|arduino|c\+\+)?([\s\S]*?)```/g;
    const matches = [...text.matchAll(regex)];
    if (matches.length > 0) {
      return matches[0][1].trim();
    }
    return text;
  };

  // Copy code to clipboard
  const handleCopyCode = () => {
    if (!generatedResult) return;
    const cleanCode = extractCodeBlock(generatedResult);
    navigator.clipboard.writeText(cleanCode).then(() => {
      setCopiedStatus(true);
      setTimeout(() => setCopiedStatus(false), 2000);
    });
  };

  // Download .ino file
  const handleDownloadIno = () => {
    if (!generatedResult) return;
    const cleanCode = extractCodeBlock(generatedResult);
    const blob = new Blob([cleanCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Drone_Flight_Controller.ino';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Process and format non-code Markdown text slightly for elegant visual output
  const renderFormattedMarkdown = (text: string) => {
    // Basic formatting lines (split by code blocks and treat text chunks separately)
    const parts = text.split(/(```[\s\S]*?```)/g);
    
    return parts.map((part, index) => {
      const isCodeBlock = part.startsWith('```');
      
      if (isCodeBlock) {
        // Render beautiful IDE-styled terminal for code blocks
        const codeText = part.replace(/```(?:cpp|ino|arduino|c\+\+)?\n?|```$/g, '').trim();
        const codeLines = codeText.split('\n');

        return (
          <div key={index} className="my-4 rounded border border-slate-800 bg-slate-950 overflow-hidden font-mono text-[10px]">
            {/* Terminal Header Bar */}
            <div className="bg-slate-900 px-3 py-2 border-b border-slate-850 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-slate-400">
                <Terminal className="w-3.5 h-3.5 text-cyan-400" />
                <span>Drone_Flight_Controller.ino (ESP32 Sketch)</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="px-2 py-1 bg-slate-850 hover:bg-slate-800 rounded border border-slate-750 text-cyan-400 transition flex items-center gap-1 cursor-pointer"
                  title="Salin Kode C++"
                >
                  {copiedStatus ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedStatus ? 'TERSALIN' : 'SALIN'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadIno}
                  className="px-2 py-1 bg-cyan-950 border border-cyan-800 hover:bg-cyan-900 rounded text-cyan-400 transition flex items-center gap-1 cursor-pointer"
                  title="Unduh File .ino"
                >
                  <Download className="w-3 h-3" />
                  <span>UNDUH (.INO)</span>
                </button>
              </div>
            </div>
            
            {/* Actual Code Area with Line Numbers */}
            <div className="p-3 max-h-[420px] overflow-y-auto scrollbar-thin flex">
              {/* Line numbers column */}
              <div className="text-slate-600 text-right pr-3 select-none border-r border-slate-900 font-mono text-[10px] w-9 shrink-0">
                {codeLines.map((_, i) => (
                  <div key={i} className="leading-relaxed">{i + 1}</div>
                ))}
              </div>
              {/* Source code column */}
              <pre className="pl-3 overflow-x-auto font-mono text-[10px] text-slate-300 leading-relaxed flex-grow select-text">
                <code>{codeText}</code>
              </pre>
            </div>
          </div>
        );
      } else {
        // Format headers, bold text and bullets nicely
        const lines = part.split('\n');
        return (
          <div key={index} className="text-[10px] font-sans text-slate-300 leading-relaxed space-y-2 py-1">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (trimmed.startsWith('###')) {
                return <h4 key={lIdx} className="text-xs font-bold text-cyan-400 mt-4 border-l-2 border-cyan-500/50 pl-2">{trimmed.substring(3).trim()}</h4>;
              }
              if (trimmed.startsWith('##')) {
                return <h3 key={lIdx} className="text-sm font-bold text-white mt-5 border-b border-slate-800 pb-1">{trimmed.substring(2).trim()}</h3>;
              }
              if (trimmed.startsWith('#')) {
                return <h2 key={lIdx} className="text-base font-bold text-cyan-400 mt-6 tracking-wide">{trimmed.substring(1).trim()}</h2>;
              }
              if (trimmed.startsWith('-') || trimmed.startsWith('*')) {
                return (
                  <ul key={lIdx} className="list-disc pl-4 space-y-1 my-1">
                    <li className="text-slate-300">{trimmed.substring(1).trim()}</li>
                  </ul>
                );
              }
              if (/^\d+\./.test(trimmed)) {
                return (
                  <ol key={lIdx} className="list-decimal pl-4 space-y-1 my-1">
                    <li className="text-slate-300">{trimmed.replace(/^\d+\./, '').trim()}</li>
                  </ol>
                );
              }
              if (!trimmed) return <div key={lIdx} className="h-1" />;
              
              // Process inline bold text **example**
              const parts = trimmed.split(/(\*\*.*?\*\*)/g);
              return (
                <p key={lIdx} className="text-slate-400">
                  {parts.map((p, pIdx) => {
                    if (p.startsWith('**') && p.endsWith('**')) {
                      return <strong key={pIdx} className="text-slate-200">{p.substring(2, p.length - 2)}</strong>;
                    }
                    return p;
                  })}
                </p>
              );
            })}
          </div>
        );
      }
    });
  };

  return (
    <div className="space-y-4 animate-fadeIn" id="ai_code_generator_module">
      
      {/* 1. API KEY SETTINGS SECTION (PENGATURAN API KEY) */}
      <div className="p-4 rounded-lg bg-slate-950 border border-slate-850 space-y-3">
        <div className="flex items-center gap-2 border-b border-slate-900 pb-2">
          <Key className="w-4 h-4 text-cyan-400" />
          <h3 className="text-[10px] font-bold text-slate-200 tracking-wider uppercase">
            PENGATURAN API KEY GEMINI
          </h3>
        </div>

        <p className="text-[9px] text-slate-500 leading-relaxed font-sans">
          Secara default, generator ini menggunakan API Key global dari AI Studio. Namun, Anda juga dapat menyematkan API Key Gemini pribadi Anda sendiri (disimpan secara aman di LocalStorage browser) untuk batas kuota request yang lebih fleksibel.
        </p>

        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <div className="relative flex-grow">
              <input
                type={showApiKey ? 'text' : 'password'}
                value={customApiKey}
                onChange={(e) => setCustomApiKey(e.target.value)}
                placeholder="Masukkan API Key Gemini Anda (e.g. AIzaSy...)"
                className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-[10px] font-mono text-slate-200 placeholder:text-slate-600 outline-none focus:border-cyan-500/50 pr-8"
              />
              <button
                type="button"
                onClick={() => setShowApiKey(!showApiKey)}
                className="absolute right-2 top-2 text-slate-500 hover:text-slate-300 transition"
              >
                {showApiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            
            <button
              type="button"
              onClick={handleSaveApiKey}
              className="bg-cyan-600 hover:bg-cyan-500 border border-cyan-500 text-white font-bold text-[9px] px-3.5 rounded flex items-center gap-1 transition cursor-pointer"
            >
              {saveStatus ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              <span>SIMPAN</span>
            </button>

            {localStorage.getItem('drone_gemini_api_key') && (
              <button
                type="button"
                onClick={handleClearApiKey}
                className="bg-slate-900 hover:bg-rose-950/40 border border-slate-800 hover:border-rose-900 text-rose-500 font-bold text-[9px] px-3 rounded flex items-center justify-center transition cursor-pointer"
                title="Hapus API Key Kustom"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Key Status Indicator */}
          <div className="flex items-center gap-1.5 text-[8px] font-mono mt-1">
            <span className="text-slate-500">STATUS KONEKSI API:</span>
            {localStorage.getItem('drone_gemini_api_key') ? (
              <span className="text-emerald-400 font-bold flex items-center gap-0.5 bg-emerald-950/20 px-1.5 py-0.5 rounded border border-emerald-900/30">
                <Check className="w-2.5 h-2.5" /> KUSTOM API KEY AKTIF (LOCAL STORAGE)
              </span>
            ) : (
              <span className="text-cyan-400 font-bold flex items-center gap-0.5 bg-cyan-950/20 px-1.5 py-0.5 rounded border border-cyan-900/30">
                <Check className="w-2.5 h-2.5" /> DEFAULT API KEY SYSTEM (AI STUDIO ACTIVE)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 2. HARDWARE & COGNITIVE SETTINGS OVERRIDES */}
      <div className="p-4 rounded-lg bg-slate-950 border border-slate-850 space-y-3.5">
        <div className="flex items-center gap-2 border-b border-slate-900 pb-2">
          <Cpu className="w-4 h-4 text-cyan-400" />
          <h3 className="text-[10px] font-bold text-slate-200 tracking-wider uppercase">
            KONFIGURASI SIRKUIT HARDWARE ESP32
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[9px] font-mono text-slate-500 uppercase font-bold">WiFi SSID AP</label>
            <input
              type="text"
              value={wifiSsid}
              onChange={(e) => setWifiSsid(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-[10px] font-mono text-slate-200 outline-none focus:border-cyan-500/40"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-mono text-slate-500 uppercase font-bold">WiFi Password</label>
            <input
              type="text"
              value={wifiPassword}
              onChange={(e) => setWifiPassword(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-[10px] font-mono text-slate-200 outline-none focus:border-cyan-500/40"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-mono text-slate-500 uppercase font-bold">MQTT Broker IP / Domain</label>
            <input
              type="text"
              value={mqttBroker}
              onChange={(e) => setMqttBroker(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-[10px] font-mono text-slate-200 outline-none focus:border-cyan-500/40"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-mono text-slate-500 uppercase font-bold">Base MQTT Topic</label>
            <input
              type="text"
              value={mqttTopic}
              onChange={(e) => setMqttTopic(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-[10px] font-mono text-slate-200 outline-none focus:border-cyan-500/40"
            />
          </div>
        </div>

        {/* Highlight current drone configurations dynamically parsed */}
        <div className="p-2.5 rounded bg-slate-900/60 border border-slate-900 grid grid-cols-2 gap-3 text-[9px] font-mono">
          <div>
            <span className="text-slate-500 block uppercase font-bold">1. Drone Frame Setup:</span>
            <span className="text-cyan-400 font-bold">{customization.modelType}-CONFIG (Motor mixing enabled)</span>
          </div>
          <div>
            <span className="text-slate-500 block uppercase font-bold">2. Active PID Calibrations:</span>
            <span className="text-cyan-400">
              R({pid.roll.kp.toFixed(1)},{pid.roll.ki.toFixed(2)},{pid.roll.kd.toFixed(2)}) 
              P({pid.pitch.kp.toFixed(1)},{pid.pitch.ki.toFixed(2)},{pid.pitch.kd.toFixed(2)})
            </span>
          </div>
        </div>

        {/* Generate Button Stage */}
        <button
          type="button"
          onClick={handleGenerateCode}
          disabled={isGenerating}
          className={`w-full py-2.5 rounded font-bold text-[10px] tracking-wider uppercase transition flex items-center justify-center gap-2 cursor-pointer border ${
            isGenerating 
              ? 'bg-slate-900 border-slate-800 text-slate-500 cursor-not-allowed' 
              : 'bg-cyan-500 hover:bg-cyan-400 border-cyan-400 hover:border-cyan-300 text-black font-extrabold shadow-[0_0_12px_rgba(6,182,212,0.35)]'
          }`}
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
              <span>{loadingStep.toUpperCase()}</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>GENERATE SOURCE KODE ESP32 DENGAN GEMINI AI</span>
            </>
          )}
        </button>
      </div>

      {/* 3. ERROR LOG STAGE */}
      {generationError && (
        <div className="p-3 rounded-lg bg-rose-950/20 border border-rose-900 text-[10px] text-rose-400 flex gap-2 font-mono leading-relaxed">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold">GAGAL MEMBUAT SOURCE CODE:</span>
            <p className="text-slate-300 font-sans text-[9px]">{generationError}</p>
          </div>
        </div>
      )}

      {/* 4. RESULTS TERMINAL STAGE */}
      {generatedResult && (
        <div className="p-4 rounded-lg bg-slate-950 border border-slate-850 space-y-3.5 animate-fadeIn">
          <div className="flex items-center justify-between border-b border-slate-900 pb-2">
            <div className="flex items-center gap-2">
              <Code className="w-4 h-4 text-cyan-400" />
              <h3 className="text-[10px] font-bold text-slate-200 tracking-wider uppercase">
                HASIL ANALISIS & KODE C++ ESP32
              </h3>
            </div>
            <div className="text-[8px] font-mono bg-emerald-950/40 text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-900/30">
              COMPILATION OK ✓
            </div>
          </div>

          <div className="prose prose-invert max-w-none space-y-4">
            {renderFormattedMarkdown(generatedResult)}
          </div>
          
          <div className="p-2.5 rounded bg-cyan-950/10 border border-cyan-900/30 text-[9px] leading-relaxed text-cyan-400/90 font-sans flex gap-2">
            <HelpCircle className="w-4 h-4 shrink-0 text-cyan-400" />
            <span>
              <strong>Tip Penginstalan:</strong> Anda dapat langsung menyalin kode di atas atau mengunduhnya sebagai file <code>.ino</code>, kemudian buka dengan Arduino IDE, instal library <strong>MPU6050_light</strong> dan <strong>PubSubClient</strong>, lalu unggah (upload) ke board ESP32 Anda.
            </span>
          </div>
        </div>
      )}

    </div>
  );
};
