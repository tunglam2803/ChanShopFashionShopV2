import { MessageCircle } from "lucide-react";
import ChatPanel from "../../components/ChatPanel";
import { useInbox } from "../../hooks/useInbox";

import {session} from "../../services/shop";
export default function AdminInbox() {
  const inbox = useInbox({ admin: true });
  const userId = Number(session()?.sub);

  return (
    <div>
      <div className="mb-6">
        <p className="text-[11px] font-bold uppercase tracking-widest text-muted">Tin nhắn khách hàng</p>
        <h1 className="font-['Montserrat'] text-[24px] font-black uppercase tracking-tight text-ink">Inbox</h1>
      </div>

      <div className="admin-chat flex h-[calc(100vh-170px)] min-h-0 overflow-hidden rounded-lg border border-line bg-surface">
        <aside className="w-72 border-r border-line bg-subtle">
          <div className="border-b border-line px-4 py-4 text-[11px] font-bold uppercase tracking-widest text-muted">
            Hội thoại
          </div>
          <div className="overflow-y-auto">
            {inbox.conversations.map((conversation) => (
              <button
                key={conversation.id}
                onClick={() => inbox.selectConversation(conversation.id)}
                className={`w-full border-b border-line px-4 py-4 text-left ${
                  inbox.activeConversationId === conversation.id ? "chat-current bg-surface" : "hover:bg-surface"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[13px] font-bold text-ink">{conversation.customerName}</p>
                  {conversation.adminUnreadCount > 0 && (
                    <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-on-primary">
                      {conversation.adminUnreadCount}
                    </span>
                  )}
                </div>
                <p className="mt-1 truncate text-[11px] text-muted">
                  {conversation.lastMessagePreview || "Chưa có tin nhắn"}
                </p>
              </button>
            ))}
            {inbox.conversations.length === 0 && !inbox.loading && (
              <div className="px-4 py-10 text-center text-[12px] text-muted">
                <MessageCircle className="mx-auto mb-2" size={24} />
                Chưa có hội thoại.
              </div>
            )}
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {inbox.activeConversationId ? (
            <ChatPanel
              messages={inbox.messages}
              currentUserId={userId}
              loading={inbox.loading}
              sending={inbox.sending}
              error={inbox.error}
              onSend={inbox.sendMessage}
              onUpload={inbox.uploadImage}
            />
          ) : (
            <div className="flex flex-1 items-center justify-center text-[13px] text-muted">
              Chọn một hội thoại để bắt đầu.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
