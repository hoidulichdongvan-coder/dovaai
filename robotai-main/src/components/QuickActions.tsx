import { Map, Utensils, Zap, Info } from 'lucide-react';
import { AssistantMode } from '../types';

interface QuickActionsProps {
  mode: AssistantMode;
  onSelect: (query: string) => void;
}

const ACTIONS: Record<AssistantMode, { label: string; icon: any; query: string }[]> = {
  tourism: [
    { label: 'Thông tin Mã Pì Lèng', icon: Map, query: 'Cho tôi thông tin chi tiết về đèo Mã Pì Lèng và thời điểm tham quan đẹp nhất' },
    { label: 'Lễ hội hoa Tam giác mạch', icon: Zap, query: 'Năm nay lễ hội hoa Tam giác mạch diễn ra khi nào và ở đâu?' },
    { label: 'Phố cổ Đồng Văn', icon: Info, query: 'Phố cổ Đồng Văn có gì đặc sắc vào buổi tối?' }
  ],
  restaurant: [
    { label: 'Thực đơn đặc sản', icon: Utensils, query: 'Cho tôi xem thực đơn các món đặc sản tại nhà hàng CND' },
    { label: 'Đặt bàn tối nay', icon: Zap, query: 'Tôi muốn đặt bàn cho 4 người vào lúc 19h tối nay' },
    { label: 'Món Thắng cố CND', icon: Info, query: 'Món Thắng cố tại nhà hàng có gì khác biệt?' }
  ],
  marketing: [
    { label: 'Kế hoạch mùa hoa', icon: Zap, query: 'Đề xuất kế hoạch marketing thu hút khách dịp mùa hoa Tam giác mạch' },
    { label: 'Quản lý nhân sự', icon: Info, query: 'Gợi ý quy trình quản lý nhân sự hiệu quả cho nhà hàng vùng cao' },
    { label: 'Phát triển thương hiệu', icon: Zap, query: 'Làm sao để phát triển thương hiệu du lịch bền vững tại Đồng Văn?' }
  ]
};

export default function QuickActions({ mode, onSelect }: QuickActionsProps) {
  return (
    <div className="flex flex-wrap gap-2 mb-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
      {ACTIONS[mode].map((action, i) => (
        <button
          key={i}
          onClick={() => onSelect(action.query)}
          className="flex items-center gap-2 px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-600 text-xs font-medium rounded-lg transition-colors border border-stone-200 shadow-sm"
        >
          <action.icon className="w-3.5 h-3.5" />
          {action.label}
        </button>
      ))}
    </div>
  );
}
