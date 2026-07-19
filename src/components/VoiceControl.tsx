import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Mic, MicOff, Volume2, VolumeX, HelpCircle, 
  CornerDownLeft, Play, Shield, Navigation, Sliders, Info, Cpu, Check,
  Trash2, Plus, RotateCcw, Settings2
} from 'lucide-react';
import { DroneState } from '../types';

interface VoiceControlProps {
  droneState: DroneState;
  armDrone: (armed: boolean) => void;
  setThrottle: (val: number) => void;
  setAttitudeTargets: (roll: number, pitch: number, yaw: number) => void;
  addConsoleLog: (tag: 'ESP32' | 'MPU6050' | 'MQTT' | 'PID' | 'WIFI', message: string, type?: 'info' | 'warn' | 'error') => void;
  onListeningChange?: (listening: boolean) => void;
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

const COMMAND_LABELS: Record<string, { label: string; desc: string; category: string }> = {
  arm: { label: 'ARM SYSTEM', desc: 'Menghidupkan flight controller / motor drone', category: 'POWER' },
  disarm: { label: 'DISARM SYSTEM', desc: 'Mematikan flight controller / motor secara darurat', category: 'POWER' },
  takeoff: { label: 'TAKEOFF', desc: 'Auto-arm & menerbangkan drone ke level aman (Throttle 52%)', category: 'MOTION' },
  land: { label: 'LANDING', desc: 'Menurunkan drone secara vertikal (Throttle 0%)', category: 'MOTION' },
  hover: { label: 'HOVER / STABILIZE', desc: 'Mengembalikan sudut kemiringan (Roll, Pitch) ke 0°', category: 'CONTROL' },
  forward: { label: 'FORWARD (MAJU)', desc: 'Memiringkan drone ke depan (Pitch -15°)', category: 'CONTROL' },
  backward: { label: 'BACKWARD (MUNDUR)', desc: 'Memiringkan drone ke belakang (Pitch +15°)', category: 'CONTROL' },
  left: { label: 'BANK LEFT (KIRI)', desc: 'Memiringkan drone ke kiri (Roll -15°)', category: 'CONTROL' },
  right: { label: 'BANK RIGHT (KANAN)', desc: 'Memiringkan drone ke kanan (Roll +15°)', category: 'CONTROL' },
  rotateLeft: { label: 'ROTATE LEFT', desc: 'Memutar orientasi kepala drone ke kiri (-45° Yaw)', category: 'CONTROL' },
  rotateRight: { label: 'ROTATE RIGHT', desc: 'Memutar orientasi kepala drone ke kanan (+45° Yaw)', category: 'CONTROL' }
};

export const VoiceControl: React.FC<VoiceControlProps> = ({
  droneState,
  armDrone,
  setThrottle,
  setAttitudeTargets,
  addConsoleLog,
  onListeningChange,
}) => {
  const [isListening, setIsListening] = useState<boolean>(false);
  const [isContinuous, setIsContinuous] = useState<boolean>(() => {
    return localStorage.getItem('drone_voice_continuous') === 'true';
  });
  const wantsToListenRef = useRef<boolean>(false);
  const [transcript, setTranscript] = useState<string>('');
  const [lastCommand, setLastCommand] = useState<{ raw: string; matched: string; success: boolean } | null>(null);
  const [isSpeechEnabled, setIsSpeechEnabled] = useState<boolean>(true);
  const [manualInput, setManualInput] = useState<string>('');
  const [speechSupported, setSpeechSupported] = useState<boolean>(true);
  
  // Accordion status
  const [showCheatSheet, setShowCheatSheet] = useState<boolean>(false);
  const [showConfigPanel, setShowConfigPanel] = useState<boolean>(true);

  // Load custom keywords from LocalStorage
  const [keywords, setKeywords] = useState<Record<string, string[]>>(() => {
    const saved = localStorage.getItem('drone_voice_keywords');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Ensure all required fields exist
        const merged = { ...DEFAULT_KEYWORDS };
        Object.keys(DEFAULT_KEYWORDS).forEach(key => {
          if (Array.isArray(parsed[key])) {
            merged[key] = parsed[key];
          }
        });
        return merged;
      } catch (e) {
        console.error('Error parsing stored keywords:', e);
      }
    }
    return DEFAULT_KEYWORDS;
  });

  // State to handle keyword inputs in customization GUI
  const [newKeywordInput, setNewKeywordInput] = useState<Record<string, string>>({});

  const recognitionRef = useRef<any>(null);

  // Notify parent component about listening status
  useEffect(() => {
    if (onListeningChange) {
      onListeningChange(isListening);
    }
  }, [isListening, onListeningChange]);

  // Handle saving customization
  const addKeyword = (actionKey: string) => {
    const val = (newKeywordInput[actionKey] || '').trim().toLowerCase();
    if (!val) return;

    if (keywords[actionKey].includes(val)) {
      setNewKeywordInput(prev => ({ ...prev, [actionKey]: '' }));
      return;
    }

    const updated = {
      ...keywords,
      [actionKey]: [...keywords[actionKey], val]
    };
    setKeywords(updated);
    localStorage.setItem('drone_voice_keywords', JSON.stringify(updated));
    setNewKeywordInput(prev => ({ ...prev, [actionKey]: '' }));
    addConsoleLog('WIFI', `Voice Control: Ditambahkan kata kunci "${val}" ke aksi ${actionKey.toUpperCase()}`, 'info');
  };

  const removeKeyword = (actionKey: string, keywordToRemove: string) => {
    const updatedList = keywords[actionKey].filter(k => k !== keywordToRemove);
    const updated = {
      ...keywords,
      [actionKey]: updatedList
    };
    setKeywords(updated);
    localStorage.setItem('drone_voice_keywords', JSON.stringify(updated));
    addConsoleLog('WIFI', `Voice Control: Dihapus kata kunci "${keywordToRemove}" dari aksi ${actionKey.toUpperCase()}`, 'info');
  };

  const resetToDefaultKeywords = () => {
    if (window.confirm('Apakah Anda yakin ingin menyetel ulang semua perintah ke setelan bawaan pabrik?')) {
      setKeywords(DEFAULT_KEYWORDS);
      localStorage.setItem('drone_voice_keywords', JSON.stringify(DEFAULT_KEYWORDS));
      addConsoleLog('WIFI', 'Voice Control: Perintah suara disetel ulang ke default pabrik', 'info');
    }
  };

  // Initialize Speech Synthesis helper
  const speakResponse = useCallback((message: string) => {
    if (!isSpeechEnabled) return;
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(message);
        
        // Match appropriate language (ID vs EN)
        const isIndonesian = /[a-z]/i.test(message) && (
          message.toLowerCase().includes('terbang') || 
          message.toLowerCase().includes('mendarat') || 
          message.toLowerCase().includes('matikan') || 
          message.toLowerCase().includes('nyalakan') || 
          message.toLowerCase().includes('stabil') || 
          message.toLowerCase().includes('maju') || 
          message.toLowerCase().includes('mundur') || 
          message.toLowerCase().includes('kiri') || 
          message.toLowerCase().includes('kanan') ||
          message.toLowerCase().includes('diatur') ||
          message.toLowerCase().includes('aktif')
        );
        
        if (isIndonesian) {
          utterance.lang = 'id-ID';
          
          // Try to locate Google Bahasa Indonesia voice
          const voices = window.speechSynthesis.getVoices();
          let googleIdVoice = voices.find(v => 
            v.lang.toLowerCase().replace('_', '-').startsWith('id') && 
            (v.name.toLowerCase().includes('google') || v.name.toLowerCase().includes('bahasa'))
          );
          
          if (!googleIdVoice) {
            // Fallback to any indonesian voice
            googleIdVoice = voices.find(v => v.lang.toLowerCase().replace('_', '-').startsWith('id'));
          }
          
          if (googleIdVoice) {
            utterance.voice = googleIdVoice;
          }
        } else {
          utterance.lang = 'en-US';
        }
        
        utterance.rate = 1.05;
        utterance.pitch = 1.0;
        
        window.speechSynthesis.speak(utterance);
      } catch (e) {
        console.error('Speech synthesis error:', e);
      }
    }
  }, [isSpeechEnabled]);

  // Handle asynchronous voice loading in some browsers (like Chrome)
  useEffect(() => {
    if ('speechSynthesis' in window) {
      const handleVoicesChanged = () => {
        // Just triggering getVoices to cache/load them
        window.speechSynthesis.getVoices();
      };
      window.speechSynthesis.addEventListener('voiceschanged', handleVoicesChanged);
      return () => {
        window.speechSynthesis.removeEventListener('voiceschanged', handleVoicesChanged);
      };
    }
  }, []);

  // Command Parser Engine with Custom Keywords
  const executeCommand = useCallback((text: string): boolean => {
    const cleanText = text.toLowerCase().trim().replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, "");
    
    if (!cleanText) return false;

    addConsoleLog('WIFI', `Voice Control parsed: "${cleanText}"`, 'info');

    // Helper helper function to match customized keywords
    const matchAction = (actionKey: string): boolean => {
      const list = keywords[actionKey] || [];
      return list.some(cmd => cleanText === cmd || cleanText.includes(cmd));
    };

    // 1. ARM DRONE
    if (matchAction('arm')) {
      if (droneState.isArmed) {
        setLastCommand({ raw: text, matched: 'ARM DRONE (ALREADY ARMED)', success: true });
        speakResponse('Sistem drone sudah menyala dan aktif.');
      } else {
        armDrone(true);
        setLastCommand({ raw: text, matched: 'ARM DRONE', success: true });
        speakResponse('Sistem diaktifkan. Flight controller siap terbang.');
      }
      return true;
    }

    // 2. DISARM DRONE
    if (matchAction('disarm')) {
      if (!droneState.isArmed) {
        setLastCommand({ raw: text, matched: 'DISARM DRONE (ALREADY DISARMED)', success: true });
        speakResponse('Sistem drone sudah dalam keadaan mati.');
      } else {
        armDrone(false);
        setThrottle(0);
        setLastCommand({ raw: text, matched: 'DISARM DRONE', success: true });
        speakResponse('Mesin dimatikan. Sistem aman.');
      }
      return true;
    }

    // 3. TAKEOFF
    if (matchAction('takeoff')) {
      if (!droneState.isArmed) {
        armDrone(true);
      }
      setThrottle(52);
      setAttitudeTargets(0, 0, droneState.targetYaw);
      setLastCommand({ raw: text, matched: 'TAKEOFF (THROTTLE 52%)', success: true });
      speakResponse('Terbang lepas landas. Menstabilkan ketinggian.');
      return true;
    }

    // 4. LAND
    if (matchAction('land')) {
      setThrottle(0);
      setAttitudeTargets(0, 0, droneState.targetYaw);
      setLastCommand({ raw: text, matched: 'LAND (THROTTLE 0%)', success: true });
      speakResponse('Mendaratkan drone secara vertikal.');
      return true;
    }

    // 5. HOVER / STABILIZE
    if (matchAction('hover')) {
      setAttitudeTargets(0, 0, droneState.targetYaw);
      setLastCommand({ raw: text, matched: 'HOVER (LEVEL ATTITUDE)', success: true });
      speakResponse('Mode hover aktif. Menstabilkan gyro.');
      return true;
    }

    // 6. DIRECTIONAL FLIGHTS
    // Forward / Maju
    if (matchAction('forward')) {
      setAttitudeTargets(droneState.targetRoll, -15, droneState.targetYaw);
      setLastCommand({ raw: text, matched: 'FORWARD (PITCH -15°)', success: true });
      speakResponse('Maju ke depan.');
      return true;
    }

    // Backward / Mundur
    if (matchAction('backward')) {
      setAttitudeTargets(droneState.targetRoll, 15, droneState.targetYaw);
      setLastCommand({ raw: text, matched: 'BACKWARD (PITCH +15°)', success: true });
      speakResponse('Mundur ke belakang.');
      return true;
    }

    // Left / Kiri
    if (matchAction('left')) {
      setAttitudeTargets(-15, droneState.targetPitch, droneState.targetYaw);
      setLastCommand({ raw: text, matched: 'BANK LEFT (ROLL -15°)', success: true });
      speakResponse('Bergeser kiri.');
      return true;
    }

    // Right / Kanan
    if (matchAction('right')) {
      setAttitudeTargets(15, droneState.targetPitch, droneState.targetYaw);
      setLastCommand({ raw: text, matched: 'BANK RIGHT (ROLL +15°)', success: true });
      speakResponse('Bergeser kanan.');
      return true;
    }

    // 7. ROTATION (YAW / HEADING)
    // Turn Left / Putar Kiri
    if (matchAction('rotateLeft')) {
      const nextYaw = (droneState.targetYaw - 45 + 360) % 360;
      setAttitudeTargets(droneState.targetRoll, droneState.targetPitch, nextYaw);
      setLastCommand({ raw: text, matched: `TURN LEFT (YAW ${nextYaw}°)`, success: true });
      speakResponse(`Putar kiri ke ${nextYaw} derajat.`);
      return true;
    }

    // Turn Right / Putar Kanan
    if (matchAction('rotateRight')) {
      const nextYaw = (droneState.targetYaw + 45) % 360;
      setAttitudeTargets(droneState.targetRoll, droneState.targetPitch, nextYaw);
      setLastCommand({ raw: text, matched: `TURN RIGHT (YAW ${nextYaw}°)`, success: true });
      speakResponse(`Putar kanan ke ${nextYaw} derajat.`);
      return true;
    }

    // 8. THROTTLE CONTROL (REGEX MATCHING)
    const throttleKeywords = ['throttle', 'daya', 'power', 'speed', 'kecepatan'];
    const hasThrottleKeyword = throttleKeywords.some(keyword => cleanText.includes(keyword));
    
    const numberMatch = cleanText.match(/\d+/);
    if (hasThrottleKeyword && numberMatch) {
      const targetVal = Math.min(100, Math.max(0, parseInt(numberMatch[0], 10)));
      setThrottle(targetVal);
      setLastCommand({ raw: text, matched: `SET THROTTLE ${targetVal}%`, success: true });
      speakResponse(`Daya motor diatur ke ${targetVal} persen.`);
      return true;
    }

    // Support typical text phrases for throttle
    if (cleanText.includes('throttle penuh') || cleanText.includes('daya penuh') || cleanText.includes('max throttle')) {
      setThrottle(100);
      setLastCommand({ raw: text, matched: 'THROTTLE 100%', success: true });
      speakResponse('Mesin daya penuh.');
      return true;
    }
    if (cleanText.includes('matikan throttle') || cleanText.includes('throttle nol') || cleanText.includes('min throttle')) {
      setThrottle(0);
      setLastCommand({ raw: text, matched: 'THROTTLE 0%', success: true });
      speakResponse('Throttle idle.');
      return true;
    }

    // If we reach here, no strict command matched
    setLastCommand({ raw: text, matched: 'UNKNOWN COMMAND', success: false });
    speakResponse('Perintah tidak dimengerti.');
    return false;
  }, [droneState.isArmed, droneState.targetYaw, droneState.targetRoll, droneState.targetPitch, armDrone, setThrottle, setAttitudeTargets, addConsoleLog, speakResponse, keywords]);

  const executeCommandRef = useRef(executeCommand);
  useEffect(() => {
    executeCommandRef.current = executeCommand;
  }, [executeCommand]);

  const handleToggleContinuous = (checked: boolean) => {
    setIsContinuous(checked);
    localStorage.setItem('drone_voice_continuous', String(checked));
    addConsoleLog('WIFI', `Voice Control: Mode pendengaran terus-menerus (continuous) di${checked ? 'aktifkan' : 'nonaktifkan'}.`, 'info');
  };

  // Hook Speech Recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      setSpeechSupported(false);
      return;
    }

    const rec = new SpeechRecognition();
    rec.continuous = isContinuous;
    rec.interimResults = false;
    rec.lang = 'id-ID'; 

    rec.onstart = () => {
      setIsListening(true);
      setTranscript('Mendengarkan...');
    };

    rec.onerror = (event: any) => {
      if (event.error !== 'aborted') {
        console.error('Speech recognition error:', event.error);
        if (event.error === 'not-allowed') {
          addConsoleLog('WIFI', 'Voice Control: Akses mikrofon ditolak atau diblokir iframe.', 'warn');
        }
      }
      setIsListening(false);
    };

    rec.onend = () => {
      setIsListening(false);
      // If continuous listening is enabled and user hasn't stopped it, auto-restart
      if (isContinuous && wantsToListenRef.current) {
        try {
          const timeoutId = setTimeout(() => {
            if (isContinuous && wantsToListenRef.current && recognitionRef.current && !isListening) {
              try {
                recognitionRef.current.start();
              } catch (startErr) {
                // If already running or has issues, catch it
              }
            }
          }, 400);
          return () => clearTimeout(timeoutId);
        } catch (err) {
          console.error('Failed to auto-restart continuous listening:', err);
        }
      }
    };

    rec.onresult = (event: any) => {
      const resultIndex = event.resultIndex;
      const resultText = event.results[resultIndex][0].transcript;
      setTranscript(resultText);
      executeCommandRef.current(resultText);
    };

    recognitionRef.current = rec;

    // Auto-boot if the user was already listening and we just updated the `continuous` setting
    if (wantsToListenRef.current) {
      try {
        rec.start();
      } catch (e) {
        // Safe catch
      }
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, [addConsoleLog, isContinuous]);

  // Toggle listening state
  const toggleListening = () => {
    if (!speechSupported) {
      addConsoleLog('WIFI', 'Sistem suara tidak didukung pada browser ini. Silakan gunakan input manual di bawah.', 'warn');
      return;
    }

    if (isListening) {
      wantsToListenRef.current = false;
      recognitionRef.current.stop();
    } else {
      try {
        wantsToListenRef.current = true;
        recognitionRef.current.lang = 'id-ID';
        recognitionRef.current.start();
      } catch (err) {
        console.error('Failed to start recognition:', err);
      }
    }
  };

  // Submit typed command as fallback
  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    executeCommand(manualInput);
    setManualInput('');
  };

  return (
    <div className="space-y-4 animate-fadeIn" id="voice_control_module">
      
      {/* 1. MAIN SPEAKING STAGE CARD */}
      <div className="p-4 rounded bg-slate-950 border border-slate-850 flex flex-col items-center justify-center text-center space-y-3 relative overflow-hidden">
        
        {isListening && (
          <div className="absolute inset-0 bg-cyan-500/5 animate-pulse pointer-events-none" />
        )}

        <div className="flex items-center justify-between w-full border-b border-slate-900 pb-2">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-cyan-400" />
            ESP32 COGNITIVE VOICE CORE
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleToggleContinuous(!isContinuous)}
              className={`px-2 py-1.5 rounded border transition cursor-pointer text-[9px] font-mono font-bold tracking-tight ${
                isContinuous 
                  ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/5' 
                  : 'border-slate-800 text-slate-500 bg-slate-900/40'
              } hover:opacity-80`}
              title="Aktifkan pendengaran terus menerus tanpa mati otomatis"
            >
              CONTINUOUS: {isContinuous ? 'ON' : 'OFF'}
            </button>
            <button 
              type="button"
              onClick={() => setIsSpeechEnabled(!isSpeechEnabled)}
              className={`p-1.5 rounded border transition cursor-pointer ${isSpeechEnabled ? 'border-cyan-500/20 text-cyan-400 bg-cyan-500/5' : 'border-slate-800 text-slate-500 bg-slate-900/40'} hover:opacity-80`}
              title={isSpeechEnabled ? 'Matikan Suara Balasan' : 'Nyalakan Suara Balasan'}
            >
              {isSpeechEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Floating pulse button */}
        <div className="relative flex items-center justify-center py-2">
          {isListening && (
            <>
              <div className="absolute w-20 h-20 bg-cyan-500/25 rounded-full animate-ping" />
              <div className="absolute w-16 h-16 bg-cyan-500/40 rounded-full animate-pulse" />
            </>
          )}
          <button
            type="button"
            onClick={toggleListening}
            className={`relative z-10 w-14 h-14 rounded-full flex items-center justify-center transition border shadow-lg ${isListening ? 'bg-red-950 border-red-500 text-red-400 shadow-red-500/20' : 'bg-slate-900 border-slate-800 text-cyan-400 hover:border-cyan-500/50 shadow-black/60'} cursor-pointer`}
          >
            {isListening ? <MicOff className="w-6 h-6 animate-pulse" /> : <Mic className="w-6 h-6" />}
          </button>
        </div>

        {/* Listening / Result text */}
        <div className="space-y-1 w-full max-w-sm">
          <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
            {isListening ? 'SEDANG MENDENGAR...' : 'KLIK TOMBOL UNTUK MULAI'}
          </div>
          <div className={`text-xs font-mono py-1.5 px-3 rounded bg-slate-900/50 border border-slate-900 min-h-[32px] flex items-center justify-center leading-relaxed ${isListening ? 'text-cyan-400 font-bold' : 'text-slate-300'}`}>
            {transcript || 'Menunggu perintah suara...'}
          </div>
        </div>

        {/* Last action output details */}
        {lastCommand && (
          <div className={`w-full text-[10px] px-3 py-1.5 rounded border text-left font-mono space-y-0.5 ${lastCommand.success ? 'bg-emerald-950/20 border-emerald-900/80 text-emerald-400' : 'bg-rose-950/20 border-rose-900/80 text-rose-400'}`}>
            <div className="flex justify-between font-bold">
              <span>HASIL DECODER:</span>
              <span>{lastCommand.success ? 'PARSED ✓' : 'FAILED ✗'}</span>
            </div>
            <div className="truncate"><span className="text-slate-500">Input:</span> "{lastCommand.raw}"</div>
            <div className="truncate"><span className="text-slate-500">Aksi:</span> {lastCommand.matched}</div>
          </div>
        )}

        {!speechSupported && (
          <div className="p-2 rounded bg-amber-950/20 border border-amber-900/50 text-[9px] text-amber-500 flex gap-1.5 text-left leading-normal">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>Browser ini tidak mendukung SpeechRecognition secara internal (atau diblokir iframe). Gunakan input manual di bawah.</span>
          </div>
        )}
      </div>

      {/* 2. MANUAL KEYBOARD FALLBACK FORM */}
      <form onSubmit={handleManualSubmit} className="flex gap-2 p-2.5 rounded bg-slate-950 border border-slate-850">
        <input
          type="text"
          value={manualInput}
          onChange={(e) => setManualInput(e.target.value)}
          placeholder="Ketik perintah (contoh: 'terbang', 'maju', 'matikan')"
          className="flex-grow bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-[10px] font-mono text-slate-200 placeholder:text-slate-600 outline-none focus:border-cyan-500/50"
        />
        <button
          type="submit"
          className="bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[9px] font-bold text-cyan-400 px-3 py-1.5 rounded flex items-center gap-1 transition cursor-pointer"
        >
          <CornerDownLeft className="w-3 h-3" />
          KIRIM
        </button>
      </form>

      {/* 3. DYNAMIC VOICE COMMANDS CUSTOMIZER */}
      <div className="rounded border border-slate-850 bg-slate-900/10 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowConfigPanel(!showConfigPanel)}
          className="w-full px-3 py-2 bg-slate-950 border-b border-slate-900 flex justify-between items-center text-[10px] font-bold text-slate-400 tracking-wider cursor-pointer hover:bg-slate-900/60 transition"
        >
          <span className="flex items-center gap-1.5 text-cyan-400">
            <Settings2 className="w-3.5 h-3.5 text-cyan-400 animate-spin-slow" />
            KUSTOMISASI PERINTAH SUARA (CUSTOM TRiggers)
          </span>
          <span className="text-slate-500">{showConfigPanel ? '▲ SEMBUNYIKAN' : '▼ EDIT PERINTAH'}</span>
        </button>

        {showConfigPanel && (
          <div className="p-3 bg-slate-950/30 space-y-4 max-h-[350px] overflow-y-auto scrollbar-thin">
            <div className="flex items-center justify-between pb-2 border-b border-slate-900">
              <span className="text-[9px] text-slate-400 font-sans">
                Tambahkan atau hapus kata pemicu untuk setiap aksi manuver drone.
              </span>
              <button
                type="button"
                onClick={resetToDefaultKeywords}
                className="flex items-center gap-1 text-[8px] font-bold text-rose-500 hover:text-rose-400 bg-rose-500/5 hover:bg-rose-500/10 border border-rose-500/20 px-2 py-1 rounded transition cursor-pointer"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                RESET DEFAULT
              </button>
            </div>

            <div className="space-y-3.5">
              {Object.keys(keywords).map((key) => {
                const info = COMMAND_LABELS[key] || { label: key.toUpperCase(), desc: '', category: 'MOTION' };
                const kwList = keywords[key] || [];

                return (
                  <div key={key} className="p-2 rounded bg-slate-900/50 border border-slate-900 space-y-2">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`text-[8px] font-bold px-1 py-0.5 rounded ${
                            info.category === 'POWER' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                            info.category === 'MOTION' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                            'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                          }`}>
                            {info.category}
                          </span>
                          <span className="text-[10px] font-bold text-slate-200">{info.label}</span>
                        </div>
                        <p className="text-[8px] text-slate-500 mt-0.5 font-sans leading-normal">{info.desc}</p>
                      </div>
                    </div>

                    {/* Word tags */}
                    <div className="flex flex-wrap gap-1.5">
                      {kwList.map((kw) => (
                        <span 
                          key={kw} 
                          className="inline-flex items-center gap-1 pl-1.5 pr-1 py-0.5 rounded bg-slate-950 border border-slate-800 text-[9px] font-mono text-cyan-300"
                        >
                          <span>"{kw}"</span>
                          <button
                            type="button"
                            onClick={() => removeKeyword(key, kw)}
                            className="p-0.5 hover:text-rose-400 text-slate-600 rounded transition cursor-pointer"
                            title="Hapus kata kunci"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        </span>
                      ))}
                      {kwList.length === 0 && (
                        <span className="text-[8px] text-rose-500 italic">Tidak ada pemicu (mati)</span>
                      )}
                    </div>

                    {/* Add new keyword input */}
                    <div className="flex gap-1.5 max-w-xs">
                      <input
                        type="text"
                        value={newKeywordInput[key] || ''}
                        onChange={(e) => setNewKeywordInput(prev => ({ ...prev, [key]: e.target.value }))}
                        placeholder="Tambah kata kunci (e.g. 'dorong')"
                        className="bg-slate-950 border border-slate-800 rounded px-2 py-0.5 text-[9px] font-mono text-slate-200 placeholder:text-slate-600 outline-none flex-grow focus:border-cyan-500/30"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addKeyword(key);
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => addKeyword(key)}
                        className="bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[9px] text-cyan-400 p-1 px-2 rounded transition cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 4. CHEATSHEET ACCORDION */}
      <div className="rounded border border-slate-850 bg-slate-900/10 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowCheatSheet(!showCheatSheet)}
          className="w-full px-3 py-2 bg-slate-950 border-b border-slate-900 flex justify-between items-center text-[10px] font-bold text-slate-400 tracking-wider cursor-pointer hover:bg-slate-900/60 transition"
        >
          <span className="flex items-center gap-1.5">
            <HelpCircle className="w-3.5 h-3.5 text-cyan-400" />
            PETUNJUK CEPAT / FORMAT THROTTLE
          </span>
          <span>{showCheatSheet ? '▲ SEMBUNYIKAN' : '▼ TAMPILKAN'}</span>
        </button>
        
        {showCheatSheet && (
          <div className="p-3 text-[9px] leading-relaxed space-y-3 font-mono bg-slate-950/20 divide-y divide-slate-900/60">
            <div className="space-y-1">
              <span className="text-slate-500 font-bold uppercase tracking-wider block">Kontrol Daya Spesifik (Numerical Throttle)</span>
              <p className="text-slate-400 text-[8px] leading-relaxed font-sans">
                Ucapkan kata kunci daya (<span className="text-cyan-400">"throttle"</span>, <span className="text-cyan-400">"daya"</span>, <span className="text-cyan-400">"speed"</span>, atau <span className="text-cyan-400">"kecepatan"</span>) diikuti oleh angka dari <span className="text-cyan-400 font-bold">0 hingga 100</span>.
              </p>
              <div className="bg-slate-950 p-1.5 rounded border border-slate-900 text-[9px] text-cyan-400 space-y-0.5">
                <div>• "set throttle 50" &rarr; Mengatur throttle ke 50%</div>
                <div>• "daya motor sembilan puluh" &rarr; Mengatur throttle ke 90%</div>
                <div>• "throttle penuh" / "daya penuh" &rarr; Mengatur throttle ke 100%</div>
              </div>
            </div>
          </div>
        )}
      </div>

    </div>
  );
};
