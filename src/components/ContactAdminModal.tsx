"use client";

import React, { useState } from "react";
import { useApp } from "@/context/AppContext";
import { errorMessage, useUi } from "@/components/ui/Dialogs";
import { Headphones, Lightbulb, Send, Wrench, X } from "lucide-react";

interface ContactAdminModalProps {
  open: boolean;
  onClose: () => void;
}

const CATEGORIES = [
  { id: "Đề xuất cập nhật", label: "💡 Đề xuất cập nhật / tính năng" },
  { id: "Báo lỗi hệ thống", label: "🛠️ Báo lỗi hệ thống" },
  { id: "Hỗ trợ tài khoản", label: "🔑 Hỗ trợ tài khoản" },
  { id: "Góp ý khác", label: "💬 Góp ý khác" },
];

export function ContactAdminModal({ open, onClose }: ContactAdminModalProps) {
  const { contactAdmin, setMiniChatRoom } = useApp();
  const { toast } = useUi();
  const [category, setCategory] = useState(CATEGORIES[0].id);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) {
      toast("Vui lòng nhập nội dung cần gửi Quản trị viên.", "error");
      return;
    }
    setSending(true);
    try {
      const roomKey = await contactAdmin(category, message.trim());
      setMessage("");
      onClose();
      if (roomKey) setMiniChatRoom(roomKey);
      toast("Đã gửi tin nhắn tới Quản trị viên!", "success");
    } catch (err) {
      toast(errorMessage(err, "Không thể gửi tin nhắn."), "error");
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#102848]/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#DFF0F1] space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-[#E6F7F8] text-[#36A6AA] flex items-center justify-center">
              <Headphones className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-extrabold text-[#102848]">
                Liên hệ Quản trị viên
              </h3>
              <p className="text-[11px] text-[#102848]/55">
                Nhắn đề xuất update, báo lỗi hoặc hỗ trợ trực tiếp
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-[#F4FAFA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3 py-2 rounded-xl text-left text-xs font-bold border transition cursor-pointer ${
                category === cat.id
                  ? "bg-[#E6F7F8] border-[#4DC0C4] text-[#102848]"
                  : "bg-[#F9FDFD] border-[#DFF0F1] text-[#102848]/70 hover:border-[#4DC0C4]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#102848]/80 mb-1.5">
            Nội dung tin nhắn
          </label>
          <textarea
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Nhập đề xuất tính năng cần cập nhật hoặc vấn đề bạn muốn Admin hỗ trợ..."
            className="w-full resize-none px-3.5 py-2.5 rounded-xl border border-[#DFF0F1] bg-[#F9FDFD] text-sm focus:outline-none focus:border-[#4DC0C4] focus:bg-white"
          />
        </div>

        <div className="flex items-center justify-between pt-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] text-[#102848]/55">
            {category === "Báo lỗi hệ thống" ? (
              <Wrench className="w-3.5 h-3.5 text-amber-500" />
            ) : (
              <Lightbulb className="w-3.5 h-3.5 text-[#4DC0C4]" />
            )}
            Gửi thẳng vào hộp thư Admin
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#DFF0F1] text-xs font-semibold text-[#102848] cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={sending || !message.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {sending ? "Đang gửi..." : "Gửi cho Admin"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
