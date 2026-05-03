/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { Compass, UtensilsCrossed, LineChart, Menu, X, Landmark, MapPin, Sparkles, Radio, Save } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { AssistantMode } from './types';
import ChatWindow from './components/ChatWindow';
import { SYSTEM_INSTRUCTIONS } from './lib/gemini';
import LiveSession from './components/LiveSession';

const MODES: { id: AssistantMode; label: string; icon: any; description: string; color: string }[] = [
  { 
    id: 'tourism', 
    label: 'Khám phá Đồng Văn', 
    icon: Compass, 
    description: 'Tư vấn du lịch, Mã Pì Lèng, Lễ hội...',
    color: 'bg-emerald-600'
  },
  { 
    id: 'restaurant', 
    label: 'Nhà hàng CND', 
    icon: UtensilsCrossed, 
    description: 'Đặt bàn, tư vấn món ăn đặc sắc',
    color: 'bg-orange-600'
  },
  { 
    id: 'marketing', 
    label: 'Quản trị & Marketing', 
    icon: LineChart, 
    description: 'Hỗ trợ doanh nghiệp, chiến lược vùng',
    color: 'bg-indigo-600'
  },
];

export default function App() {
  const [mode, setMode] = useState<AssistantMode>('tourism');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLiveActive, setIsLiveActive] = useState(() => localStorage.getItem('is_live_active') === 'true');
  const [robotName, setRobotName] = useState<string>(() => localStorage.getItem('robot_name') || 'đồng văn');
  const [geminiVoice, setGeminiVoice] = useState<string>(() => localStorage.getItem('gemini_voice') || 'Aoede');
  const [customContext, setCustomContext] = useState<string>(() => {
    return localStorage.getItem('dongvan_custom_context') || '';
  });
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  useEffect(() => {
    localStorage.setItem('is_live_active', isLiveActive.toString());
  }, [isLiveActive]);

  useEffect(() => {
    // ==========================================
    // 1. TÍNH NĂNG GIỮ MÀN HÌNH LUÔN SÁNG (Wake Lock)
    // ==========================================
    let wakeLock: any = null;

    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator) {
          wakeLock = await (navigator as any).wakeLock.request('screen');
          console.log('Thành công: Màn hình đã được khóa luôn sáng!');
          
          wakeLock.addEventListener('release', () => {
            console.log('Khóa màn hình bị ngắt. Đang chờ cấp lại...');
          });
        }
      } catch (err: any) {
        // Silently handle permission policy errors in development iframe
        if (err.name === 'NotAllowedError' || err.message.includes('permissions policy')) {
          console.warn("Wake Lock is restricted by browser policy (common in iframes). It will work when deployed directly.");
        } else {
          console.error(`Lỗi Wake Lock: ${err.message}`);
        }
      }
    };

    // Kích hoạt ngay khi web vừa tải xong
    requestWakeLock();

    const handleVisibilityChange = async () => {
      if (wakeLock !== null && document.visibilityState === 'visible') {
        await requestWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    // ==========================================
    // 2. TÍNH NĂNG TỰ ĐỘNG KẾT NỐI KHI CÓ MẠNG (Online/Offline)
    // ==========================================
    const handleOnline = () => {
      console.log("Đã có mạng trở lại! Đang tải lại kết nối API...");
      // Ensure we stay in live mode after reload
      localStorage.setItem('is_live_active', 'true');
      setTimeout(() => {
        window.location.reload();
      }, 2000); 
    };

    const handleOffline = () => {
      console.warn("Cảnh báo: Mất kết nối mạng. Hệ thống đang chờ mạng...");
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // ==========================================
    // 3. TỰ ĐỘNG REFRESH LÚC 3H SÁNG (Dọn dẹp RAM)
    // ==========================================
    const refreshInterval = setInterval(() => {
      const now = new Date();
      if (now.getHours() === 3 && now.getMinutes() === 0) {
        localStorage.setItem('is_live_active', 'true');
        window.location.reload();
      }
    }, 60000);

    // ==========================================
    // 4. CHẾ ĐỘ NGHỈ QUÁ LÂU (>20 PHÚT) -> REFRESH
    // ==========================================
    let inactivityTimer: any;
    const resetInactivityTimer = () => {
      clearTimeout(inactivityTimer);
      // 20 minutes = 20 * 60 * 1000 ms
      inactivityTimer = setTimeout(() => {
        console.log("Inactivity limit reached (20m). Refreshing...");
        localStorage.setItem('is_live_active', 'true');
        window.location.reload();
      }, 1200000); 
    };

    // Track user activity to reset timer
    const activityEvents = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    activityEvents.forEach(event => {
      window.addEventListener(event, resetInactivityTimer);
    });

    // Start initial timer
    resetInactivityTimer();

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(refreshInterval);
      clearTimeout(inactivityTimer);
      activityEvents.forEach(event => {
        window.removeEventListener(event, resetInactivityTimer);
      });
      if (wakeLock) {
        wakeLock.release().then(() => {
          wakeLock = null;
        });
      }
    };
  }, []);

  // ==========================================
  // WAKE WORD LISTENER (Web Speech API)
  // ==========================================
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition || isLiveActive) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.lang = 'vi-VN';
    recognition.interimResults = false;

    recognition.onresult = (event: any) => {
      const lastIndex = event.results.length - 1;
      const transcript = event.results[lastIndex][0].transcript.toLowerCase().trim();
      
      let shouldWakeUp = false;
      const targetName = robotName.toLowerCase().trim();

      if (targetName === "") {
        if (transcript.length > 0) shouldWakeUp = true;
      } else {
        if (transcript.includes(targetName)) shouldWakeUp = true;
      }

      if (shouldWakeUp) {
        console.log("Wake word detected:", transcript);
        setIsLiveActive(true);
      }
    };

    recognition.onend = () => {
      if (!isLiveActive) {
        try {
          recognition.start();
        } catch (e) {
          // Ignore state tracking errors
        }
      }
    };

    try {
      recognition.start();
    } catch (e) {
      // Recognition already started
    }

    return () => {
      recognition.stop();
    };
  }, [isLiveActive, robotName]);

  const handleSaveContext = () => {
    setSaveStatus('saving');
    localStorage.setItem('dongvan_custom_context', customContext);
    setTimeout(() => {
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2000);
    }, 500);
  };

  const activeMode = MODES.find(m => m.id === mode)!;

  return (
    <div className="flex h-screen bg-stone-50 overflow-hidden">
      {/* Live Session Overlay */}
      <AnimatePresence>
        {isLiveActive && (
          <LiveSession 
            onClose={() => setIsLiveActive(false)} 
            systemInstruction={`${customContext ? `DỮ LIỆU ƯU TIÊN TỪ NGƯỜI DÙNG: ${customContext}\n\n` : ''}${SYSTEM_INSTRUCTIONS[mode]}`}
            voice={geminiVoice}
          />
        )}
      </AnimatePresence>
      {/* Sidebar Mobile Toggle */}
      <button 
        onClick={() => setIsSidebarOpen(true)}
        className="lg:hidden fixed top-4 left-4 z-20 p-2 bg-white rounded-full shadow-md border border-stone-200"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Sidebar Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="lg:hidden fixed inset-0 bg-black/20 backdrop-blur-sm z-30"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 w-72 bg-white border-r border-stone-200 z-40 transform transition-transform duration-300 lg:relative lg:translate-x-0 overflow-y-auto flex flex-col",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="p-6 flex flex-col items-center border-b border-stone-100">
          <div className="w-16 h-16 bg-olive-800 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-olive-800/20">
            <Landmark className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-stone-800">Đồng Văn AI</h1>
          <p className="text-xs text-stone-400 font-medium tracking-wider uppercase mt-1 text-center">Trợ lý cao cấp vùng địa đầu</p>
        </div>

        {/* PROMINENT LIVE BUTTON - REFINED FOR MAXIMUM VISIBILITY */}
        <div className="p-4 pt-2">
          {!import.meta.env.VITE_GEMINI_API_KEY && (
            <div className="mb-2 px-4 py-2 bg-amber-50 border border-amber-200 rounded-lg">
              <p className="text-[10px] text-amber-700 font-bold uppercase text-center">⚠️ Thiếu API Key trong biến môi trường</p>
            </div>
          )}
          <button 
            onClick={() => setIsLiveActive(true)}
            className="w-full relative group transform transition-all duration-300 active:scale-95"
          >
            {/* Glowing background effect */}
            <div className="absolute -inset-2 bg-gradient-to-r from-red-600 via-rose-500 to-orange-500 rounded-[2rem] blur-xl opacity-40 group-hover:opacity-70 transition duration-500 animate-pulse"></div>
            
            <div className="relative flex items-center justify-between gap-4 py-8 px-8 bg-gradient-to-br from-red-600 to-rose-700 rounded-[1.5rem] shadow-2xl border border-rose-400 overflow-hidden">
              {/* Decorative elements */}
              <div className="absolute top-0 right-0 -mr-8 -mt-8 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
              <div className="absolute bottom-0 left-0 -ml-8 -mb-8 w-24 h-24 bg-red-400/20 rounded-full blur-xl"></div>
              
              <div className="flex items-center gap-6 z-10">
                <div className="relative flex items-center justify-center">
                  <div className="absolute w-16 h-16 bg-white/20 rounded-full animate-ping"></div>
                  <div className="relative w-14 h-14 bg-white rounded-2xl flex items-center justify-center shadow-lg transform group-hover:rotate-12 transition-transform duration-300">
                    <Radio className="w-8 h-8 text-red-600" />
                  </div>
                </div>
                
                <div className="text-left">
                  <h2 className="text-2xl font-black text-white tracking-tight uppercase leading-none">Robot Trực Tuyến</h2>
                  <p className="text-white/80 text-[10px] font-bold uppercase tracking-[0.2em] mt-2 flex items-center gap-1.5">
                    <span className="w-2 h-2 bg-white rounded-full animate-pulse"></span>
                    Hỏi đáp bằng giọng nói 24/7
                  </p>
                </div>
              </div>

              <div className="bg-white/10 backdrop-blur-md px-4 py-2 rounded-xl text-white font-serif italic text-sm border border-white/20 transform group-hover:-translate-y-1 transition-transform">
                Start Call
              </div>
            </div>
          </button>
        </div>

        <div className="px-4 py-2">
          <div className="h-px bg-stone-100 w-full" />
        </div>

        <nav className="flex-1 p-4 space-y-2 mt-4">
          {MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => {
                setMode(m.id);
                setIsSidebarOpen(false);
              }}
              className={cn(
                "w-full flex items-center gap-3 p-3 rounded-xl transition-all duration-200 group text-left",
                mode === m.id 
                  ? "bg-olive-800 text-white shadow-md shadow-olive-800/10" 
                  : "hover:bg-stone-100 text-stone-600"
              )}
            >
              <div className={cn(
                "p-2 rounded-lg transition-colors",
                mode === m.id ? "bg-white/20" : "bg-stone-100 group-hover:bg-stone-200"
              )}>
                <m.icon className="w-5 h-5" />
              </div>
              <div>
                <p className="font-semibold text-sm">{m.label}</p>
                <p className={cn(
                  "text-[10px] leading-tight mt-0.5",
                  mode === m.id ? "text-stone-100/70" : "text-stone-400"
                )}>{m.description}</p>
              </div>
            </button>
          ))}
        </nav>

        {/* KIOSK SETTINGS PANEL */}
        <div className="p-4 border-t border-stone-100 bg-stone-50/50">
          <div className="flex items-center gap-2 mb-4">
            <Menu className="w-4 h-4 text-stone-400" />
            <h3 className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em]">Cài đặt Robot</h3>
          </div>
          
          <div className="space-y-3">
            <div>
              <label className="block text-[10px] text-stone-500 font-bold uppercase mb-1">Tên Robot (Wake Word):</label>
              <input 
                type="text" 
                value={robotName}
                onChange={(e) => {
                  const val = e.target.value;
                  setRobotName(val);
                  localStorage.setItem('robot_name', val);
                }}
                placeholder="Ví dụ: Đồng Văn..."
                className="w-full p-2 text-xs bg-white border border-stone-200 rounded-lg focus:ring-1 focus:ring-olive-800 outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] text-stone-500 font-bold uppercase mb-1">Giọng nói Robot:</label>
              <select 
                value={geminiVoice}
                onChange={(e) => {
                  const val = e.target.value;
                  setGeminiVoice(val);
                  localStorage.setItem('gemini_voice', val);
                }}
                className="w-full p-2 text-xs bg-white border border-stone-200 rounded-lg focus:ring-1 focus:ring-olive-800 outline-none"
              >
                <option value="Aoede">Aoede (Nữ trầm ấm)</option>
                <option value="Kore">Kore (Nữ thanh)</option>
                <option value="Puck">Puck (Nam trầm)</option>
                <option value="Charon">Charon (Nam trung)</option>
                <option value="Fenrir">Fenrir (Nam mạnh mẽ)</option>
              </select>
            </div>
            
            <p className="text-[9px] text-stone-400 italic">
              {robotName === "" 
                ? "Chế độ mọi tiếng động (Robot thưa khi có âm thanh)" 
                : `Gọi "${robotName}" để đánh thức Robot.`}
            </p>
          </div>
        </div>

        <div className="p-4 mt-auto">
          <div className="bg-stone-50 rounded-xl p-4 border border-stone-100">
            <div className="flex items-center gap-2 mb-2">
              <MapPin className="w-4 h-4 text-olive-800" />
              <span className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Thời tiết hôm nay</span>
            </div>
            <div className="flex justify-between items-end">
              <div>
                <p className="text-2xl font-serif font-bold text-stone-800">18°C</p>
                <p className="text-[10px] text-stone-400 mt-1 uppercase">Đang có nắng nhẹ</p>
              </div>
              <Sparkles className="w-8 h-8 text-yellow-500 animate-pulse" />
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full items-center justify-center relative bg-stone-50">
        <header className="absolute top-0 left-0 right-0 h-16 bg-white/50 backdrop-blur-md border-b border-stone-200/50 flex items-center justify-between px-6 lg:px-12 z-10">
          <div className="flex items-center gap-2">
            <div className={cn("w-2 h-2 rounded-full", activeMode.color)} />
            <h2 className="font-bold text-stone-700 tracking-tight">{activeMode.label}</h2>
          </div>

          <button 
            onClick={() => setIsLiveActive(true)}
            className="flex items-center gap-2 px-4 py-1.5 bg-red-500 hover:bg-red-600 text-white rounded-full text-xs font-bold transition-all shadow-lg shadow-red-500/20 active:scale-95"
          >
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            LIVE MODE
          </button>
        </header>

        <div className="w-full max-w-4xl mx-auto h-full pt-16 flex flex-col relative">
          {/* External Custom Knowledge Base Area */}
          <div className="px-4 pb-4">
            <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-olive-100 flex items-center justify-center">
                    <Sparkles className="w-4 h-4 text-olive-800" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-stone-700 uppercase tracking-wider">Kho kiến thức ưu tiên</h3>
                    <p className="text-[10px] text-stone-400 italic">Robot sẽ ưu tiên dữ liệu này để trả lời</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {saveStatus === 'saved' && (
                    <span className="text-[10px] text-green-600 font-bold bg-green-50 px-2 py-1 rounded-full animate-pulse border border-green-200">ĐÃ CẬP NHẬT!</span>
                  )}
                  <button
                    onClick={handleSaveContext}
                    disabled={saveStatus === 'saving'}
                    className={cn(
                      "py-1.5 px-4 rounded-full text-[10px] font-black uppercase tracking-widest transition-all shadow-sm active:scale-95 flex items-center gap-2",
                      saveStatus === 'saving' ? "bg-stone-100 text-stone-400" : "bg-stone-900 text-white hover:bg-black"
                    )}
                  >
                    {saveStatus === 'saving' ? "Đang xử lý..." : <><Save className="w-3 h-3" /> Lưu kiến thức</>}
                  </button>
                </div>
              </div>
              <textarea
                value={customContext}
                onChange={(e) => setCustomContext(e.target.value)}
                placeholder="Dán nội dung từ tài liệu, link, hoặc thông báo khẩn cấp tại đây..."
                className="w-full h-20 p-3 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-olive-800/10 focus:border-olive-800 outline-none resize-none transition-all placeholder:text-stone-400 shadow-inner"
              />
            </div>
          </div>

          <ChatWindow mode={mode} customContext={customContext} />
        </div>
      </main>
    </div>
  );
}
