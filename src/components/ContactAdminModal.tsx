"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useApp } from "@/context/AppContext";
import { errorMessage, useUi } from "@/components/ui/Dialogs";
import { formatRelativeTime } from "@/lib/birthdays";
import { SupportTicket } from "@/types";
import {
  CheckCircle2,
  Clock,
  Headphones,
  Lightbulb,
  Loader2,
  Send,
  Wrench,
  X,
} from "lucide-react";

interface ContactAdminModalProps {
  open: boolean;
  initialTab?: "new" | "history";
  onClose: () => void;
}

const CATEGORIES = [
  { id: "Đề xuất cập nhật", label: "💡 Đề xuất cập nhật / tính năng" },
  { id: "Báo lỗi hệ thống", label: "🛠️ Báo lỗi hệ thống" },
  { id: "Hỗ trợ tài khoản", label: "🔑 Hỗ trợ tài khoản" },
  { id: "Góp ý khác", label: "💬 Góp ý khác" },
];

export function ContactAdminModal({
  open,
  initialTab = "new",
  onClose,
}: ContactAdminModalProps) {
  const { contactAdmin } = useApp();
  const { toast } = useUi();

  const [tab, setTab] = useState<"new" | "history">(initialTab);
  const [category, setCategory] = useState(CATEGORIES[0].id);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const [myTickets, setMyTickets] = useState<SupportTicket[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadMyTickets = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch("/api/contact-admin", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setMyTickets(data.tickets || []);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      loadMyTickets();
    }
  }, [open, initialTab, loadMyTickets]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) {
      toast("Vui lòng nhập nội dung cần gửi Quản trị viên.", "error");
      return;
    }
    setSending(true);
    try {
      await contactAdmin(category, message.trim());
      setMessage("");
      toast("Đã gửi yêu cầu hỗ trợ tới hộp thư Quản trị viên!", "success");
      await loadMyTickets();
      setTab("history");
    } catch (err) {
      toast(errorMessage(err, "Không thể gửi yêu cầu."), "error");
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#102848]/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-[#DFF0F1] space-y-4 max-h-[88vh] flex flex-col"
      >
        <div className="flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-[#E6F7F8] text-[#36A6AA] flex items-center justify-center">
              <Headphones className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-extrabold text-[#102848]">
                Liên hệ Quản trị viên
              </h3>
              <p className="text-[11px] text-[#102848]/55">
                Gửi đề xuất, báo lỗi & theo dõi phản hồi từ Admin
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

        {/* Chuyển nhanh: Gửi yêu cầu mới | Yêu cầu đã gửi */}
        <div className="grid grid-cols-2 gap-1.5 bg-[#F4FAFA] p-1 rounded-xl border border-[#DFF0F1] shrink-0">
          <button
            type="button"
            onClick={() => setTab("new")}
            className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              tab === "new"
                ? "bg-[#4DC0C4] text-white shadow-xs"
                : "text-[#102848]/70 hover:text-[#102848]"
            }`}
          >
            Gửi yêu cầu mới
          </button>
          <button
            type="button"
            onClick={() => setTab("history")}
            className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              tab === "history"
                ? "bg-[#102848] text-white shadow-xs"
                : "text-[#102848]/70 hover:text-[#102848]"
            }`}
          >
            Yêu cầu đã gửi ({myTickets.length})
          </button>
        </div>

        {tab === "new" ? (
          <form onSubmit={handleSubmit} className="space-y-4">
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
                Nội dung yêu cầu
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
                Gửi vào Hộp thư Hỗ trợ Admin
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-[#DFF0F1] text-xs font-semibold text-[#102848] cursor-pointer"
                >
                  Đóng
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
        ) : (
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5">
            {loadingHistory ? (
              <p className="text-center text-xs text-[#102848]/55 py-8">
                Đang tải danh sách yêu cầu...
              </p>
            ) : myTickets.length === 0 ? (
              <p className="text-center text-xs text-[#102848]/55 py-8">
                Bạn chưa gửi yêu cầu hỗ trợ nào.
              </p>
            ) : (
              myTickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-2xl border border-[#DFF0F1] bg-[#F9FDFD] p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#0E7490]">
                      {t.category}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        t.status === "resolved"
                          ? "bg-emerald-50 text-emerald-700"
                          : t.status === "in_progress"
                          ? "bg-sky-50 text-sky-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {t.status === "resolved" ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : t.status === "in_progress" ? (
                        <Loader2 className="w-3 h-3" />
                      ) : (
                        <Clock className="w-3 h-3" />
                      )}
                      {t.status === "resolved"
                        ? "Đã giải quyết"
                        : t.status === "in_progress"
                        ? "Đang xử lý"
                        : "Chờ xử lý"}
                    </span>
                  </div>
                  <p className="text-xs text-[#102848] whitespace-pre-wrap leading-relaxed">
                    {t.message}
                  </p>
                  {t.adminReply && (
                    <div className="rounded-xl bg-white border border-[#BCE6E9] p-2.5 text-xs text-[#102848]">
                      <div className="text-[10px] font-extrabold text-[#36A6AA] mb-0.5">
                        🛡️ Phản hồi từ Quản trị viên
                      </div>
                      <p className="whitespace-pre-wrap">{t.adminReply}</p>
                    </div>
                  )}
                  <div className="text-[10px] text-[#102848]/45">
                    #{t.id} • {formatRelativeTime(t.createdAt)}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
