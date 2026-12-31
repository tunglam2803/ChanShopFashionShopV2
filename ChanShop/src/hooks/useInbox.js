import { useCallback, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import axiosClient from "../api/axiosClient";

const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:49266/api";

const socketUrl = apiBaseUrl.startsWith("http")
  ? new URL(apiBaseUrl).origin
  : window.location.origin;

import { session } from "../services/shop";
export const useInbox = ({ admin = false } = {}) => {
  const [token,setToken]=useState(()=>sessionStorage.getItem("access_token"));
  useEffect(()=>{
    const update=()=>setToken(sessionStorage.getItem("access_token"));
    window.addEventListener("session-refreshed",update);
    return ()=>window.removeEventListener("session-refreshed",update);
  },[]);
  const authorized = Boolean(token && session()?.role === (admin ? "Admin" : "User"));
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(authorized);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(authorized ? "" : "Vui lòng đăng nhập để sử dụng inbox.");
  const socketRef = useRef(null);
  const activeConversationRef = useRef(null);
  const conversationsRef = useRef([]);

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  const loadMessages = useCallback(async (conversationId) => {
    if (!conversationId) return;
    const response = await axiosClient.get(`/inbox/conversations/${conversationId}/messages`);
    setMessages(response.Data || []);
    await axiosClient.post(`/inbox/conversations/${conversationId}/read`);
  }, []);

  const selectConversation = useCallback(
    async (conversationId) => {
      activeConversationRef.current = conversationId;
      setActiveConversationId(conversationId);
      setMessages([]);
      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                adminUnreadCount: admin ? 0 : conversation.adminUnreadCount,
                customerUnreadCount: admin ? conversation.customerUnreadCount : 0,
              }
            : conversation,
        ),
      );
      try {
        await loadMessages(conversationId);
      } catch {
        setError("Không tải được nội dung hội thoại.");
      }
    },
    [admin, loadMessages],
  );

  useEffect(() => {
    if (!authorized) return;

    let cancelled = false;
    const initialize = async () => {
      try {
        const response = await axiosClient.get("/inbox/conversations");
        const data = response.Data || [];
        if (cancelled) return;
        setConversations(data);

        if (admin) {
          if (data.length > 0) await selectConversation(data[0].id);
        } else {
          const conversationResponse = await axiosClient.get("/inbox/conversation");
          const conversation = conversationResponse.Data;
          setConversations([conversation]);
          await selectConversation(conversation.id);
        }
      } catch {
        if (!cancelled) setError("Không tải được inbox.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    initialize();

    const socket = io(socketUrl, {
      auth: { token },
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    socket.on("connect", () => setError(""));
    socket.on("connect_error", () => setError("Không thể kết nối realtime."));
    socket.on("inbox:message", (message) => {
      const isActive = message.conversationId === activeConversationRef.current;
      if (isActive) {
        setMessages((current) =>
          current.some((item) => item.id === message.id) ? current : [...current, message],
        );
      }
      setConversations((current) =>
        current.some((conversation) => conversation.id === message.conversationId)
          ? current.map((conversation) =>
          conversation.id === message.conversationId
            ? {
                ...conversation,
                lastMessageAt: message.createdAt,
                lastMessagePreview: message.content || "Đã gửi một hình ảnh",
                adminUnreadCount:
                  admin && message.senderRole !== "Admin" && !isActive
                    ? conversation.adminUnreadCount + 1
                    : admin
                      ? 0
                      : conversation.adminUnreadCount,
                customerUnreadCount:
                  !admin && message.senderRole === "Admin" && !isActive
                    ? conversation.customerUnreadCount + 1
                    : !admin
                      ? 0
                      : conversation.customerUnreadCount,
              }
            : conversation,
          )
          : current,
      );
      if (
        admin &&
        !conversationsRef.current.some(
          (conversation) => conversation.id === message.conversationId,
        )
      ) {
        axiosClient.get("/inbox/conversations").then((response) => {
          setConversations(response.Data || []);
        });
      }
    });

    return () => {
      cancelled = true;
      socket.disconnect();
      socketRef.current = null;
    };
  }, [admin, authorized, selectConversation, token]);

  const sendMessage = useCallback(
    async ({ content, imageUrl }) => {
      if (!activeConversationId || (!content?.trim() && !imageUrl)) return;
      setSending(true);
      setError("");
      try {
        const response = await new Promise((resolve, reject) => {
          const socket = socketRef.current;
          if (!socket) {
            reject(new Error("Kết nối realtime chưa sẵn sàng."));
            return;
          }

          const emitMessage = () =>
            socket.emit(
              "inbox:send",
              { conversationId: activeConversationId, content, imageUrl },
              (result) =>
                result?.ok
                  ? resolve(result.message)
                  : reject(new Error(result?.message || "Không gửi được tin nhắn.")),
            );

          if (socket.connected) {
            emitMessage();
          } else {
            socket.once("connect", emitMessage);
            socket.once("connect_error", (connectionError) =>
              reject(new Error(connectionError.message || "Không thể kết nối realtime.")),
            );
            socket.connect();
          }
        });
        setMessages((current) =>
          current.some((item) => item.id === response.id) ? current : [...current, response],
        );
      } catch (requestError) {
        setError(requestError.message || "Không gửi được tin nhắn.");
      } finally {
        setSending(false);
      }
    },
    [activeConversationId],
  );

  const uploadImage = useCallback(async (file) => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await axiosClient.post("/inbox/upload-image", formData, {
      headers: { "Content-Type": undefined },
    });
    return response.ImageUrl;
  }, []);

  return {
    conversations,
    activeConversationId,
    messages,
    loading,
    sending,
    error,
    selectConversation,
    sendMessage,
    uploadImage,
  };
};
