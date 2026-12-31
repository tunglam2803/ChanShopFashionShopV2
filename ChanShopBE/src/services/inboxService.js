import { sql } from "../db.js";
import { getPool } from "../db.js";
import { HttpError } from "../middleware/errors.js";

const mapConversation = (row) => ({
  id: row.Id,
  customerId: row.CustomerId,
  customerName: row.CustomerName,
  customerEmail: row.CustomerEmail,
  adminId: row.AdminId,
  status: row.Status,
  createdAt: row.CreatedAt,
  updatedAt: row.UpdatedAt,
  lastMessageAt: row.LastMessageAt,
  lastMessagePreview: row.LastMessagePreview,
  customerUnreadCount: row.CustomerUnreadCount,
  adminUnreadCount: row.AdminUnreadCount,
});

const mapMessage = (row) => ({
  id: Number(row.Id),
  conversationId: row.ConversationId,
  senderId: row.SenderId,
  senderName: row.SenderName,
  senderRole: row.SenderRole,
  content: row.Content,
  imageUrl: row.ImageUrl,
  createdAt: row.CreatedAt,
  isRead: Boolean(row.IsRead),
});

export const getOrCreateConversation = async (customerId) => {
  const database = await getPool();
  const existing = await database
    .request()
    .input("customerId", sql.Int, customerId)
    .query(`
      SELECT TOP 1 c.*, u.Username AS CustomerName, u.Email AS CustomerEmail
      FROM Conversations c
      JOIN Users u ON u.Id = c.CustomerId
      WHERE c.CustomerId = @customerId
    `);

  if (existing.recordset[0]) return mapConversation(existing.recordset[0]);

  const created = await database
    .request()
    .input("customerId", sql.Int, customerId)
    .query(`
      INSERT INTO Conversations (CustomerId)
      OUTPUT INSERTED.Id
      VALUES (@customerId);
    `);
  const conversationId = created.recordset[0].Id;
  const conversation = await database
    .request()
    .input("conversationId", sql.Int, conversationId)
    .query(`
      SELECT c.*, u.Username AS CustomerName, u.Email AS CustomerEmail
      FROM Conversations c
      JOIN Users u ON u.Id = c.CustomerId
      WHERE c.Id = @conversationId
    `);
  return mapConversation(conversation.recordset[0]);
};

export const getConversations = async (user) => {
  const database = await getPool();
  const request = database.request();
  const roleFilter = user.role === "Admin" ? "" : "WHERE c.CustomerId = @userId";
  if (user.role !== "Admin") request.input("userId", sql.Int, Number(user.sub));

  const result = await request.query(`
    SELECT c.*, u.Username AS CustomerName, u.Email AS CustomerEmail
    FROM Conversations c
    JOIN Users u ON u.Id = c.CustomerId
    ${roleFilter}
    ORDER BY COALESCE(c.LastMessageAt, c.UpdatedAt) DESC
  `);
  return result.recordset.map(mapConversation);
};

export const getConversation = async (conversationId, user) => {
  const database = await getPool();
  const result = await database
    .request()
    .input("conversationId", sql.Int, conversationId)
    .input("userId", sql.Int, Number(user.sub))
    .input("role", sql.NVarChar, user.role)
    .query(`
      SELECT c.*, u.Username AS CustomerName, u.Email AS CustomerEmail
      FROM Conversations c
      JOIN Users u ON u.Id = c.CustomerId
      WHERE c.Id = @conversationId
        AND (@role = 'Admin' OR c.CustomerId = @userId)
    `);

  if (!result.recordset[0]) throw new HttpError(404, "Không tìm thấy hội thoại.");
  return mapConversation(result.recordset[0]);
};

export const getMessages = async (conversationId, user) => {
  await getConversation(conversationId, user);
  const database = await getPool();
  const result = await database
    .request()
    .input("conversationId", sql.Int, conversationId)
    .query(`
      SELECT m.*, u.Username AS SenderName, r.Name AS SenderRole
      FROM Messages m
      JOIN Users u ON u.Id = m.SenderId
      JOIN Roles r ON r.Id = u.RoleId
      WHERE m.ConversationId = @conversationId
      ORDER BY m.CreatedAt ASC, m.Id ASC
    `);
  return result.recordset.map(mapMessage);
};

export const createMessage = async ({ conversationId, sender, content, imageUrl }) => {
  const text = String(content ?? "").trim();
  const image = imageUrl ? String(imageUrl).trim() : null;
  if (!text && !image) throw new HttpError(400, "Tin nhắn không được để trống.");
  if (text.length > 2000) throw new HttpError(400, "Tin nhắn không được vượt quá 2000 ký tự.");
  if (image && !(image.startsWith("/api/inbox/files/"+sender.sub+"-") && /^\/api\/inbox\/files\/\d+-[a-f0-9-]{36}\.webp$/.test(image))) {
    throw new HttpError(400, "Đường dẫn ảnh không hợp lệ.");
  }

  const conversation = await getConversation(conversationId, sender);
  const database = await getPool();
  const isAdmin = sender.role === "Admin";
  const request = database.request();
  request.input("conversationId", sql.Int, conversation.id);
  request.input("senderId", sql.Int, Number(sender.sub));
  request.input("content", sql.NVarChar(2000), text || null);
  request.input("imageUrl", sql.NVarChar(sql.MAX), image);
  request.input("preview", sql.NVarChar(255), text || "Đã gửi một hình ảnh");
  request.input("adminUnread", sql.Int, isAdmin ? 0 : 1);
  request.input("customerUnread", sql.Int, isAdmin ? 1 : 0);
  request.input("adminId", sql.Int, isAdmin ? Number(sender.sub) : null);
  const result = await request.query(`
    INSERT INTO Messages (ConversationId, SenderId, Content, ImageUrl)
    OUTPUT INSERTED.*
    VALUES (@conversationId, @senderId, @content, @imageUrl);

    UPDATE Conversations
    SET LastMessageAt = SYSUTCDATETIME(),
        LastMessagePreview = @preview,
        UpdatedAt = SYSUTCDATETIME(),
        AdminUnreadCount = AdminUnreadCount + @adminUnread,
        CustomerUnreadCount = CustomerUnreadCount + @customerUnread,
        AdminId = COALESCE(AdminId, @adminId)
    WHERE Id = @conversationId;
  `);

  const message = result.recordsets[0][0];
  return {
    ...mapMessage({
      ...message,
      SenderName: sender.name,
      SenderRole: sender.role,
    }),
    conversationId: conversation.id,
    customerId: conversation.customerId,
  };
};

export const markConversationRead = async (conversationId, user) => {
  const conversation = await getConversation(conversationId, user);
  const database = await getPool();
  const isAdmin = user.role === "Admin";
  await database
    .request()
    .input("conversationId", sql.Int, conversation.id)
    .input("userId", sql.Int, Number(user.sub))
    .query(`
      UPDATE Messages
      SET IsRead = 1
      WHERE ConversationId = @conversationId
        AND SenderId <> @userId
        AND IsRead = 0;

      UPDATE Conversations
      SET ${isAdmin ? "AdminUnreadCount = 0" : "CustomerUnreadCount = 0"}
      WHERE Id = @conversationId;
    `);
};
