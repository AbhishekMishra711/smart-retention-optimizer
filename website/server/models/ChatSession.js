import mongoose from "mongoose";

const MessageSchema = new mongoose.Schema({
  role: { type: String, enum: ["user", "assistant"], required: true },
  content: { type: String, required: true },
  tool_used: { type: String, default: null },
  structured_data: { type: mongoose.Schema.Types.Mixed, default: null },
  createdAt: { type: Date, default: Date.now },
});

const ChatSessionSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true, unique: true },
    messages: [MessageSchema],
  },
  { timestamps: true }
);

export const ChatSession = mongoose.model("ChatSession", ChatSessionSchema);
