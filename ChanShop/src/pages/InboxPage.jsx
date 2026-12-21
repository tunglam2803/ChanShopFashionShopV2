import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import Header from "../components/Header";
import ChatPanel from "../components/ChatPanel";
import { useInbox } from "../hooks/useInbox";

import {session} from "../services/shop";
export default function InboxPage() {
  const inbox = useInbox();
  const userId = Number(session()?.sub);

  if (!userId) {
    return (
      <div className="min-h-screen bg-subtle font-['Roboto']">
        <Header />
        <main className="mx-auto max-w-lg px-6 py-24 text-center">
          <MessageCircle className="mx-auto mb-4 text-muted" size={40} />
          <h1 className="font-['Montserrat'] text-2xl font-black uppercase">Inbox</h1>
          <p className="my-4 text-[13px] text-muted">Vui lòng đăng nhập để nhắn tin với ChanShop.</p>
          <Link to="/login" className="inline-block rounded bg-primary px-6 py-3 text-xs font-bold uppercase tracking-widest text-on-primary">
            Đăng nhập
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="customer-chat h-screen overflow-hidden bg-subtle font-['Roboto']">
      <Header />
      <main className="mx-auto h-[calc(100vh-64px)] max-w-4xl overflow-hidden px-4 py-6 sm:px-6">
        <div className="mb-6">
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted">Hỗ trợ trực tuyến</p>
          <h1 className="font-['Montserrat'] text-[28px] font-black uppercase tracking-tight text-ink">Inbox</h1>
        </div>
        <div className="h-[calc(100%-74px)] min-h-0 overflow-hidden rounded-lg border border-line bg-surface shadow-sm">
          <div className="flex h-full flex-col">
            <div className="border-b border-line px-5 py-4">
              <p className="font-['Montserrat'] text-[14px] font-bold uppercase">ChanShop Support</p>
              <p className="text-[11px] text-muted">Phản hồi từ đội ngũ quản trị</p>
            </div>
            <ChatPanel
              messages={inbox.messages}
              currentUserId={userId}
              loading={inbox.loading}
              sending={inbox.sending}
              error={inbox.error}
              onSend={inbox.sendMessage}
              onUpload={inbox.uploadImage}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
