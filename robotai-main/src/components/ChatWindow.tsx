import { useState, useRef, useEffect } from 'react';
import { Send, User, Bot, Mountain, Loader2, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { streamChat } from '../lib/gemini';
import { Message, AssistantMode } from '../types';
import { cn } from '../lib/utils';
import QuickActions from './QuickActions';

interface ChatWindowProps {
  mode: AssistantMode;
  customContext?: string;
}

const INITIAL_MESSAGES: Record<AssistantMode, string> = {
  tourism: "Xin chào! Tôi là **Trợ lý Du lịch Đồng Văn**. Bạn cần thông tin về Mã Pì Lèng, Phố cổ hay Lễ hội hoa Tam giác mạch hôm nay?",
  restaurant: "Chào mừng bạn đến với **Nhà hàng CND**! Tôi có thể giúp bạn đặt bàn hoặc tư vấn các món đặc sản vùng cao. Bạn muốn xem menu hay đặt chỗ?",
  marketing: "Chào chủ doanh nghiệp. Tôi đã sẵn sàng hỗ trợ các tác vụ quản lý và marketing. Chúng ta sẽ bắt đầu bằng một chiến lược mới cho mùa này chứ?"
};

export default function ChatWindow({ mode, customContext }: ChatWindowProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages([{ role: 'model', content: INITIAL_MESSAGES[mode] }]);
  }, [mode]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userMessage: Message = { role: 'user', content: text };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    const updatedMessages = [...messages, userMessage];

    try {
      let assistantResponse = '';
      const stream = streamChat(updatedMessages, mode, customContext);
      
      setMessages(prev => [...prev, { role: 'model', content: '' }]);

      for await (const chunk of stream) {
        assistantResponse += chunk;
        setMessages(prev => {
          const newMessages = [...prev];
          newMessages[newMessages.length - 1] = { role: 'model', content: assistantResponse };
          return newMessages;
        });
      }
    } catch (error) {
      console.error("Chat Error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSend(input);
  };

  return (
    <div className="flex flex-col h-full bg-white lg:rounded-t-3xl shadow-2xl shadow-stone-200 border-x border-stone-200 overflow-hidden">
      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 lg:p-8 space-y-6 scrollbar-hide">
        {messages.length === 1 && (
           <div className="py-10 text-center space-y-4">
              <div className="w-16 h-16 bg-stone-50 border border-stone-200 rounded-full flex items-center justify-center mx-auto shadow-sm">
                <Sparkles className="w-8 h-8 text-olive-800 animate-pulse" />
              </div>
              <h3 className="text-lg font-serif font-bold text-stone-800">Bắt đầu trò chuyện</h3>
              <p className="text-xs text-stone-400 max-w-xs mx-auto">Chọn một gợi ý bên dưới hoặc nhập câu hỏi của bạn để khám phá Đồng Văn ngay bây giờ.</p>
           </div>
        )}

        <AnimatePresence initial={false}>
          {messages.map((message, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn(
                "flex w-full items-start gap-4",
                message.role === 'user' ? "flex-row-reverse" : "flex-row"
              )}
            >
              <div className={cn(
                "w-9 h-9 rounded-full flex items-center justify-center shrink-0 border shadow-sm transition-all",
                message.role === 'user' 
                  ? "bg-stone-800 text-white border-stone-800" 
                  : "bg-white text-olive-800 border-stone-200"
              )}>
                {message.role === 'user' ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
              </div>
              
              <div className={cn(
                "max-w-[85%] lg:max-w-[80%] p-4 lg:p-5 rounded-2xl text-sm leading-relaxed shadow-sm",
                message.role === 'user'
                  ? "bg-stone-800 text-white rounded-tr-none"
                  : "bg-stone-50 text-stone-800 rounded-tl-none border border-stone-100"
              )}>
                <div className={cn(
                  "prose prose-sm max-w-none",
                  message.role === 'user' ? "prose-invert" : "prose-stone"
                )}>
                  <ReactMarkdown>{message.content}</ReactMarkdown>
                </div>
                {message.content === '' && (
                   <div className="flex gap-1 py-1">
                      <span className="w-1.5 h-1.5 bg-stone-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
                      <span className="w-1.5 h-1.5 bg-stone-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
                      <span className="w-1.5 h-1.5 bg-stone-400 rounded-full animate-bounce" />
                   </div>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 lg:p-6 bg-stone-50 border-t border-stone-200">
        <QuickActions mode={mode} onSelect={handleSend} />
        
        <form onSubmit={handleSubmit} className="relative flex items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              mode === 'tourism' ? "Hỏi về Mã Pì Lèng, Phố cổ..." : 
              mode === 'restaurant' ? "Tôi muốn đặt bàn 4 người tối nay..." : 
              "Lên ý tưởng marketing cho mùa lễ hội..."
            }
            className="w-full bg-white border border-stone-300 rounded-2xl py-4 pl-6 pr-14 text-sm focus:outline-none focus:ring-2 focus:ring-olive-800/20 focus:border-olive-800 transition-all shadow-sm"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="absolute right-2 p-2.5 bg-olive-800 text-white rounded-xl hover:bg-olive-900 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md active:scale-95"
          >
            {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          </button>
        </form>
        <p className="text-[10px] text-center text-stone-400 mt-4 uppercase tracking-widest font-medium opacity-70">
          Chương trình được hỗ trợ bởi Trí tuệ Nhân tạo Gemini 3
        </p>
      </div>
    </div>
  );
}
