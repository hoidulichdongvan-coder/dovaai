import { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { Mic, MicOff, X, Radio, AudioLines as Wave, Loader2, Volume2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AudioHandler } from '../lib/audio-utils';
import { cn } from '../lib/utils';

interface LiveSessionProps {
  onClose: () => void;
  systemInstruction?: string;
  voice?: string;
}

export default function LiveSession({ onClose, systemInstruction, voice }: LiveSessionProps) {
  const [isActive, setIsActive] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [transcription, setTranscription] = useState<string>('');
  const [modelTranscription, setModelTranscription] = useState<string>('');
  
  const audioHandlerRef = useRef<AudioHandler>(new AudioHandler());
  const aiRef = useRef<any>(null);
  const sessionRef = useRef<any>(null);

  useEffect(() => {
    // Auto-start session on mount
    startSession();
    
    // Cleanup on unmount
    return () => {
      stopSession();
    };
  }, []);

  const startSession = async () => {
    setIsConnecting(true);
    try {
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
      if (!apiKey) {
        setIsActive(false);
        setIsConnecting(false);
        alert("CHƯA CÓ API KEY: Vui lòng thiết lập VITE_GEMINI_API_KEY trong biến môi trường Netlify để sử dụng tính năng này.");
        onClose();
        return;
      }
      const ai = new GoogleGenAI({ apiKey });
      aiRef.current = ai;

      const sessionPromise = ai.live.connect({
        model: "gemini-3.1-flash-live-preview",
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: systemInstruction || "Bạn là một trợ lý du lịch nhiệt tình tại Đồng Văn.",
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: voice || "Aoede" } },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            console.log("Live session opened");
            setIsActive(true);
            setIsConnecting(false);
            
            // Start mic
            audioHandlerRef.current.startSidebar((base64) => {
              if (sessionRef.current) {
                sessionRef.current.sendRealtimeInput({
                  audio: { data: base64, mimeType: 'audio/pcm;rate=16000' }
                });
              }
            });

            // Trigger initial greeting
            if (sessionRef.current) {
              sessionRef.current.sendRealtimeInput([{ text: "Chào bạn, hãy gửi lời chào mừng nồng nhiệt đến du khách khi vừa bắt đầu phiên trò chuyện trực tiếp này." }]);
            }
          },
          onmessage: (message: LiveServerMessage) => {
            // Handle audio output
            const audioData = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (audioData) {
              audioHandlerRef.current.playPCM(audioData);
            }

            // Handle transcription
            if (message.serverContent?.modelTurn?.parts?.[0]?.text) {
               // Text logic if any
            }

            // Interrupt cleanup
            if (message.serverContent?.interrupted) {
               // In a real app we might want to stop current audio playback
            }
          },
          onclose: () => {
             console.log("Live session closed by server");
             stopSession();
          },
          onerror: (err: any) => {
            console.error("Live session error", err);
            // Handle Graceful exit for session limit reached
            if (err?.message?.includes('GoAway') || err?.message?.includes('duration limit')) {
              console.log("Session limit reached, closing gracefully");
            }
            stopSession();
          }
        }
      });

      sessionRef.current = await sessionPromise;
    } catch (err) {
      console.error("Failed to start live session", err);
      setIsConnecting(false);
    }
  };

  const stopSession = () => {
    if (sessionRef.current) {
      sessionRef.current.close();
      sessionRef.current = null;
    }
    audioHandlerRef.current.stop();
    setIsActive(false);
    setIsConnecting(false);
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/95 backdrop-blur-xl p-4 lg:p-8"
    >
      <button 
        onClick={onClose}
        className="absolute top-8 right-8 text-white/50 hover:text-white transition-colors"
      >
        <X className="w-8 h-8" />
      </button>

      <div className="max-w-2xl w-full flex flex-col items-center text-center space-y-12">
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-red-500 text-xs font-bold uppercase tracking-widest animate-pulse">
            <Radio className="w-3 h-3" /> Live Consultation
          </div>
          <h2 className="text-4xl lg:text-5xl font-serif font-bold text-white tracking-tight">Hỏi đáp trực tiếp với AI</h2>
          <p className="text-white/60 max-w-md mx-auto text-sm lg:text-base">
            Sử dụng giọng nói để trò chuyện tự nhiên với trợ lý bản địa. Hãy hỏi bất cứ điều gì về Đồng Văn.
          </p>
        </div>

        {/* Visualizer Area */}
        <div className="relative w-64 h-64 flex items-center justify-center">
          <div className="absolute inset-0 bg-olive-800/20 rounded-full animate-ping opacity-20" />
          <div className={cn(
            "relative w-48 h-48 rounded-full flex items-center justify-center transition-all duration-500 border-4",
            isActive ? "bg-olive-800 border-white/20 shadow-[0_0_50px_rgba(90,90,64,0.5)]" : "bg-stone-800 border-stone-700"
          )}>
            {isActive ? (
              <motion.div 
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ repeat: Infinity, duration: 1.5 }}
              >
                <Mic className="w-16 h-16 text-white" />
              </motion.div>
            ) : (
              <MicOff className="w-16 h-16 text-white/20" />
            )}
          </div>
          
          {isActive && (
            <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-1">
              {[...Array(5)].map((_, i) => (
                <motion.div
                  key={i}
                  animate={{ height: [10, 30, 10] }}
                  transition={{ repeat: Infinity, duration: 0.5, delay: i * 0.1 }}
                  className="w-1.5 bg-olive-800 rounded-full"
                />
              ))}
            </div>
          )}
        </div>

        <div className="w-full space-y-6">
          {!isActive ? (
            <button
              onClick={startSession}
              disabled={isConnecting}
              className="px-12 py-4 bg-white text-stone-900 rounded-full font-bold text-lg hover:bg-stone-200 transition-all active:scale-95 flex items-center gap-3 mx-auto shadow-xl"
            >
              {isConnecting ? <Loader2 className="w-6 h-6 animate-spin" /> : <Volume2 className="w-6 h-6" />}
              {isConnecting ? "Đang kết nối..." : "Bắt đầu Trò chuyện"}
            </button>
          ) : (
            <button
              onClick={stopSession}
              className="px-12 py-4 bg-red-500 text-white rounded-full font-bold text-lg hover:bg-red-600 transition-all active:scale-95 flex items-center gap-3 mx-auto shadow-xl"
            >
              <MicOff className="w-6 h-6" />
              Kết thúc Phiên
            </button>
          )}

          <div className="pt-8">
             <p className="text-white/40 text-[10px] uppercase tracking-[0.2em] font-medium">
               Tính năng này sử dụng âm thanh thời gian thực. Hãy chắc chắn bạn đang ở nơi yên tĩnh.
             </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
