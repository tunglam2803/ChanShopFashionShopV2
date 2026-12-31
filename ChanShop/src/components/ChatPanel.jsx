import api from "../api/axiosClient";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Send, X } from "lucide-react";
import { resolveAssetUrl } from "../utils/assetUrl";

const formatTime = (value) =>
  new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));

export default function ChatPanel({
  messages,
  currentUserId,
  loading,
  sending,
  error,
  onSend,
  onUpload,
}) {
  const [content, setContent] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [uploadError, setUploadError] = useState("");
  const messagesRef = useRef(null);
  const previewUrlRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const container = messagesRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [messages]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const handleImageChange = (event) => {
    const file = event.target.files?.[0] || null;
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = file ? URL.createObjectURL(file) : null;
    setImagePreview(previewUrlRef.current || "");
    setImageFile(file);
    setUploadError("");
  };

  const clearImage = () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setImageFile(null);
    setImagePreview("");
    setUploadError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!content.trim() && !imageFile) return;

    try {
      const imageUrl = imageFile ? await onUpload(imageFile) : undefined;
      await onSend({ content: content.trim(), imageUrl });
      setContent("");
      clearImage();
    } catch (requestError) {
      setUploadError(requestError.response?.data?.Message || requestError.message || "Không gửi được tin nhắn.");
    }
  };

  return (
    <div className="chat-panel flex min-h-0 flex-1 flex-col bg-surface">
      <div ref={messagesRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-14 animate-pulse rounded-lg bg-soft" />
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center text-[13px] text-muted">
            Bắt đầu cuộc trò chuyện với ChanShop.
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((message) => {
              const mine = message.senderId === currentUserId;
              return (
                <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[78%] rounded-lg px-4 py-3 text-[13px] ${
                      mine
                        ? "bg-outgoing text-outgoing-ink"
                        : "border border-line bg-subtle text-ink"
                    }`}
                  >
                    {!mine && (
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-muted">
                        {message.senderName}
                      </p>
                    )}
                    {message.imageUrl && (
                      <MessageImage
                        path={message.imageUrl}
                        alt="Ảnh trong tin nhắn"
                        className="mb-2 max-h-72 w-full rounded object-cover"
                      />
                    )}
                    {message.content && <p className="whitespace-pre-wrap break-words">{message.content}</p>}
                    <p className={`mt-1 text-right text-[10px] ${mine ? "text-outgoing-time" : "text-hint"}`}>
                      {formatTime(message.createdAt)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {imagePreview && (
        <div className="border-t border-line px-4 py-3">
          <div className="relative inline-block">
            <img src={imagePreview} alt="Ảnh chuẩn bị gửi" className="h-24 w-24 rounded object-cover" />
            <button
              type="button"
              onClick={clearImage}
              className="absolute -right-2 -top-2 rounded-full bg-primary p-1 text-on-primary"
              aria-label="Xóa ảnh"
            >
              <X size={12} />
            </button>
          </div>
        </div>
      )}

      {(error || uploadError) && (
        <p className="border-t border-red-100 bg-red-50 px-4 py-2 text-[11px] text-red-600">
          {error || uploadError}
        </p>
      )}

      <form onSubmit={handleSubmit} className="border-t border-line p-4">
        <div className="flex items-end gap-2">
          <label className="cursor-pointer rounded border border-line p-3 text-muted hover:border-primary hover:text-primary">
            <ImagePlus size={18} />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleImageChange}
            />
          </label>
          <textarea
            value={content}
            onChange={(event) => setContent(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) handleSubmit(event);
            }}
            rows={1}
            maxLength={2000}
            placeholder="Nhập tin nhắn..."
            className="max-h-32 min-h-11 flex-1 resize-none rounded border border-line px-3 py-3 text-[13px] outline-none focus:border-primary"
          />
          <button
            type="submit"
            disabled={sending || (!content.trim() && !imageFile)}
            className="rounded bg-primary p-3 text-on-primary hover:bg-primary-hover disabled:bg-disabled"
            aria-label="Gửi tin nhắn"
          >
            <Send size={18} />
          </button>
        </div>
      </form>
    </div>
  );
}

function MessageImage({path,...props}){
 const [url,set]=useState("");
 useEffect(()=>{
   if(!/^\/api\/inbox\/files\/\d+-[\da-f-]{36}\.webp$/.test(path)) return;
   let href,closed=false;
   api.get(path.slice(4),{responseType:"blob"}).then(blob=>{
     if(!closed){href=URL.createObjectURL(blob);set(href);}
   }).catch(()=>{});
   return ()=>{closed=true;if(href)URL.revokeObjectURL(href);};
 },[path]);
 const src=path.startsWith("/images/")?resolveAssetUrl(path):url;
 return src?<img {...props} src={src}/>:null;
}
