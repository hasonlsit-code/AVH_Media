"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { useUi } from "@/components/ui/Dialogs";
import { formatRelativeTime } from "@/lib/birthdays";
import { makeDmRoomKey, SupportTicket, SupportTicketStatus } from "@/types";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Headphones,
  Inbox,
  KeyRound,
  Lightbulb,
  Loader2,
  MessageCircle,
  MessageSquare,
  Search,
  Send,
  Trash2,
  Wrench,
} from "lucide-react";

const STATUS_META: Record<
  SupportTicketStatus,
  {
    label: string;
    pillClass: string;
    dotClass: string;
  }
> = {
  open: {
    label: "Chờ xử lý",
    pillClass: "bg-amber-50 text-amber-700 border-amber-200",
    dotClass: "bg-amber-500",
  },
  in_progress: {
    label: "Đang xử lý",
    pillClass: "bg-sky-50 text-sky-700 border-sky-200",
    dotClass: "bg-sky-500",
  },
  resolved: {
    label: "Đã giải quyết",
    pillClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dotClass: "bg-emerald-500",
  },
};

function getCategoryStyle(category: string) {
  if (category.includes("lỗi")) {
    return {
      icon: Wrench,
      badge: "bg-rose-50 text-rose-700 border-rose-200",
    };
  }
  if (category.includes("tài khoản")) {
    return {
      icon: KeyRound,
      badge: "bg-violet-50 text-violet-700 border-violet-200",
    };
  }
  if (category.includes("Đề xuất")) {
    return {
      icon: Lightbulb,
      badge: "bg-[#E6F7F8] text-[#0E7490] border-[#BCE6E9]",
    };
  }
  return {
    icon: MessageCircle,
    badge: "bg-slate-50 text-slate-700 border-slate-200",
  };
}

export function AdminSupportInbox({
  onOpenCountChange,
}: {
  onOpenCountChange?: (openCount: number) => void;
}) {
  const { currentUser, setMiniChatRoom, openUserProfile } = useApp();
  const { confirm, toast } = useUi();

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [counts, setCounts] = useState({
    open: 0,
    inProgress: 0,
    resolved: 0,
    total: 0,
  });
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState<"all" | SupportTicketStatus>(
    "all"
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileShowDetail, setMobileShowDetail] = useState(false);

  const [replyDraft, setReplyDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const loadTickets = useCallback(async () => {
    try {
      const res = await fetch("/api/contact-admin", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const list: SupportTicket[] = data.tickets || [];
      setTickets(list);
      const nextCounts = data.counts || {
        open: list.filter((t) => t.status === "open").length,
        inProgress: list.filter((t) => t.status === "in_progress").length,
        resolved: list.filter((t) => t.status === "resolved").length,
        total: list.length,
      };
      setCounts(nextCounts);
      onOpenCountChange?.(nextCounts.open);
      setSelectedId((prev) => {
        if (prev && list.some((t) => t.id === prev)) return prev;
        return list[0]?.id || null;
      });
    } finally {
      setLoading(false);
    }
  }, [onOpenCountChange]);

  useEffect(() => {
    loadTickets();
    const onUpdated = () => loadTickets();
    window.addEventListener("avm:support_updated", onUpdated);
    return () => window.removeEventListener("avm:support_updated", onUpdated);
  }, [loadTickets]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (categoryFilter !== "all" && t.category !== categoryFilter)
        return false;
      if (!q) return true;
      return (
        t.senderName.toLowerCase().includes(q) ||
        t.message.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q)
      );
    });
  }, [tickets, statusFilter, categoryFilter, search]);

  const selectedTicket = useMemo(
    () =>
      filteredTickets.find((t) => t.id === selectedId) ||
      tickets.find((t) => t.id === selectedId) ||
      filteredTickets[0] ||
      null,
    [filteredTickets, tickets, selectedId]
  );

  useEffect(() => {
    setReplyDraft(selectedTicket?.adminReply || "");
  }, [selectedTicket?.id, selectedTicket?.adminReply]);

  async function updateTicket(
    id: string,
    payload: { status?: SupportTicketStatus; adminReply?: string },
    successMsg: string
  ) {
    setSaving(true);
    try {
      const res = await fetch("/api/contact-admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Không thể cập nhật yêu cầu.", "error");
        return;
      }
      toast(successMsg, "success");
      await loadTickets();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTicket(ticket: SupportTicket) {
    const ok = await confirm({
      title: `Xóa phiếu hỗ trợ #${ticket.id}?`,
      message: `Yêu cầu từ ${ticket.senderName} sẽ bị xóa vĩnh viễn.`,
      confirmText: "Xóa phiếu",
      tone: "danger",
    });
    if (!ok) return;
    const res = await fetch(
      `/api/contact-admin?id=${encodeURIComponent(ticket.id)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setMobileShowDetail(false);
      toast("Đã xóa phiếu hỗ trợ.", "info");
      await loadTickets();
    }
  }

  const categories = [
    "Đề xuất cập nhật",
    "Báo lỗi hệ thống",
    "Hỗ trợ tài khoản",
    "Góp ý khác",
  ];

  return (
    <div className="space-y-4">
      {/* 4 Thẻ tổng quan trạng thái (click lọc nhanh) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
            statusFilter === "all"
              ? "bg-[#102848] text-white border-[#102848] shadow-sm"
              : "bg-white border-[#DFF0F1] hover:border-[#4DC0C4] text-[#102848]"
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold opacity-75">
            <span>Tổng yêu cầu</span>
            <Inbox className="w-4 h-4" />
          </div>
          <div className="text-2xl font-extrabold mt-1">{counts.total}</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("open")}
          className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
            statusFilter === "open"
              ? "bg-amber-500 text-white border-amber-500 shadow-sm"
              : "bg-white border-[#DFF0F1] hover:border-amber-300 text-[#102848]"
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold opacity-80">
            <span>Chờ xử lý</span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="text-2xl font-extrabold mt-1">{counts.open}</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("in_progress")}
          className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
            statusFilter === "in_progress"
              ? "bg-[#4DC0C4] text-white border-[#4DC0C4] shadow-sm"
              : "bg-white border-[#DFF0F1] hover:border-[#4DC0C4] text-[#102848]"
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold opacity-80">
            <span>Đang xử lý</span>
            <Loader2 className="w-4 h-4" />
          </div>
          <div className="text-2xl font-extrabold mt-1">
            {counts.inProgress}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("resolved")}
          className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
            statusFilter === "resolved"
              ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
              : "bg-white border-[#DFF0F1] hover:border-emerald-300 text-[#102848]"
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold opacity-80">
            <span>Đã giải quyết</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="text-2xl font-extrabold mt-1">{counts.resolved}</div>
        </button>
      </div>

      {/* Bộ lọc phân loại + Tìm kiếm */}
      <div className="bg-white rounded-2xl border border-[#DFF0F1] p-3 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              categoryFilter === "all"
                ? "bg-[#102848] text-white"
                : "bg-[#F4FAFA] text-[#102848]/70 hover:bg-[#E6F7F8]"
            }`}
          >
            Tất cả loại
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                categoryFilter === cat
                  ? "bg-[#4DC0C4] text-white"
                  : "bg-[#F4FAFA] text-[#102848]/70 hover:bg-[#E6F7F8]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-60">
          <Search className="w-3.5 h-3.5 text-[#4DC0C4] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm người gửi, nội dung..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#F4FAFA] border border-[#DFF0F1] text-xs focus:outline-none focus:border-[#4DC0C4] focus:bg-white"
          />
        </div>
      </div>

      {/* Khung Hộp Thư Master-Detail dạng Helpdesk */}
      <div className="bg-white rounded-2xl border border-[#DFF0F1] shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[520px]">
        {/* Cột Trái: Danh sách phiếu hỗ trợ */}
        <div
          className={`${
            mobileShowDetail ? "hidden md:flex" : "flex"
          } md:col-span-5 md:border-r border-[#DFF0F1] flex-col bg-[#F9FDFD] max-h-[620px] overflow-y-auto`}
        >
          <div className="px-4 py-3 border-b border-[#DFF0F1] bg-white sticky top-0 z-10 flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#102848] flex items-center gap-1.5">
              <Headphones className="w-4 h-4 text-[#4DC0C4]" />
              Danh sách yêu cầu ({filteredTickets.length})
            </span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-[#102848]/55">
              Đang tải hộp thư hỗ trợ...
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-[#E6F7F8] text-[#4DC0C4] flex items-center justify-center mx-auto">
                <Inbox className="w-6 h-6" />
              </div>
              <p className="text-xs font-bold text-[#102848]">
                Chưa có yêu cầu nào phù hợp bộ lọc.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EBF6F7]">
              {filteredTickets.map((t) => {
                const active = selectedTicket?.id === t.id;
                const st = STATUS_META[t.status];
                const catStyle = getCategoryStyle(t.category);
                const CatIcon = catStyle.icon;

                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(t.id);
                      setMobileShowDetail(true);
                    }}
                    className={`w-full p-3.5 text-left transition cursor-pointer block ${
                      active
                        ? "bg-[#E6F7F8]/90 border-l-4 border-l-[#4DC0C4]"
                        : "hover:bg-white border-l-4 border-l-transparent"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${catStyle.badge}`}
                      >
                        <CatIcon className="w-3 h-3" />
                        {t.category}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${st.pillClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${st.dotClass}`} />
                        {st.label}
                      </span>
                    </div>

                    <p className="text-xs font-semibold text-[#102848] line-clamp-2 leading-relaxed">
                      {t.message}
                    </p>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={t.senderAvatar}
                          alt={t.senderName}
                          className="w-6 h-6 rounded-full object-cover shrink-0"
                        />
                        <span className="text-[11px] font-bold text-[#102848]/80 truncate">
                          {t.senderName}
                        </span>
                      </div>
                      <span className="text-[10px] text-[#102848]/45 shrink-0">
                        {formatRelativeTime(t.createdAt)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Cột Phải: Chi tiết phiếu & Phản hồi xử lý */}
        <div
          className={`${
            mobileShowDetail ? "flex" : "hidden md:flex"
          } md:col-span-7 flex-col bg-white`}
        >
          {!selectedTicket ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
              <div className="w-14 h-14 rounded-2xl bg-[#F4FAFA] text-[#4DC0C4] flex items-center justify-center mb-3">
                <Headphones className="w-7 h-7" />
              </div>
              <p className="text-sm font-bold text-[#102848]">
                Chọn một yêu cầu bên trái để xem chi tiết và xử lý
              </p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col">
              {/* Header chi tiết phiếu */}
              <div className="px-4 sm:px-5 py-4 border-b border-[#DFF0F1] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowDetail(false)}
                    className="md:hidden w-8 h-8 -ml-1 rounded-xl hover:bg-[#F4FAFA] flex items-center justify-center text-[#102848] cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openUserProfile(selectedTicket.senderId)}
                    className="shrink-0 cursor-pointer"
                  >
                    <img
                      src={selectedTicket.senderAvatar}
                      alt={selectedTicket.senderName}
                      className="w-10 h-10 rounded-full object-cover ring-2 ring-[#E6F7F8]"
                    />
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-[#102848] truncate">
                        {selectedTicket.senderName}
                      </span>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-[#F4FAFA] text-[#102848]/60">
                        #{selectedTicket.id}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#102848]/55 truncate">
                      {selectedTicket.senderJobTitle} •{" "}
                      {selectedTicket.senderEmail}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {currentUser && selectedTicket.senderId !== currentUser.id && (
                    <button
                      type="button"
                      onClick={() =>
                        setMiniChatRoom(
                          makeDmRoomKey(currentUser.id, selectedTicket.senderId)
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E6F7F8] hover:bg-[#4DC0C4] text-[#102848] hover:text-white text-xs font-bold transition cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Nhắn DM
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteTicket(selectedTicket)}
                    title="Xóa phiếu"
                    className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Nội dung chi tiết & Chuyển trạng thái */}
              <div className="p-4 sm:p-5 space-y-5 flex-1 overflow-y-auto">
                {/* Thanh trạng thái 1 chạm */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F8FCFC] border border-[#E6F3F4] rounded-2xl p-3">
                  <div className="text-xs font-bold text-[#102848]/70">
                    Trạng thái xử lý:
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      ["open", "in_progress", "resolved"] as SupportTicketStatus[]
                    ).map((stKey) => {
                      const st = STATUS_META[stKey];
                      const active = selectedTicket.status === stKey;
                      return (
                        <button
                          key={stKey}
                          type="button"
                          disabled={saving || active}
                          onClick={() =>
                            updateTicket(
                              selectedTicket.id,
                              { status: stKey },
                              `Đã chuyển trạng thái sang "${st.label}".`
                            )
                          }
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer disabled:cursor-default ${
                            active
                              ? `${st.pillClass} ring-2 ring-offset-1 ring-[#4DC0C4]/50`
                              : "bg-white border-[#DFF0F1] text-[#102848]/65 hover:border-[#4DC0C4]"
                          }`}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Hộp nội dung yêu cầu */}
                <div className="rounded-2xl border border-[#DFF0F1] bg-[#F9FDFD] p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                        getCategoryStyle(selectedTicket.category).badge
                      }`}
                    >
                      {selectedTicket.category}
                    </span>
                    <span className="text-[11px] text-[#102848]/50">
                      Gửi lúc {formatRelativeTime(selectedTicket.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-[#102848] whitespace-pre-wrap leading-relaxed pt-1">
                    {selectedTicket.message}
                  </p>
                </div>

                {/* Khung phản hồi chính thức từ Admin */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-extrabold text-[#102848]">
                      Phản hồi chính thức tới {selectedTicket.senderName}
                    </label>
                    {selectedTicket.repliedAt && (
                      <span className="text-[11px] text-emerald-600 font-semibold">
                        Đã phản hồi {formatRelativeTime(selectedTicket.repliedAt)}
                      </span>
                    )}
                  </div>
                  <textarea
                    rows={4}
                    value={replyDraft}
                    onChange={(e) => setReplyDraft(e.target.value)}
                    placeholder="Nhập nội dung phản hồi hoặc hướng xử lý gửi trực tiếp tới thành viên..."
                    className="w-full px-3.5 py-3 rounded-2xl border border-[#DFF0F1] bg-[#F9FDFD] focus:bg-white focus:border-[#4DC0C4] text-sm focus:outline-none resize-none"
                  />
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={saving || !replyDraft.trim()}
                      onClick={() =>
                        updateTicket(
                          selectedTicket.id,
                          {
                            adminReply: replyDraft.trim(),
                            status:
                              selectedTicket.status === "open"
                                ? "in_progress"
                                : selectedTicket.status,
                          },
                          "Đã gửi phản hồi tới thành viên!"
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#102848] hover:bg-[#1D406B] text-white text-xs font-bold cursor-pointer disabled:opacity-45"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Gửi phản hồi
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        updateTicket(
                          selectedTicket.id,
                          {
                            adminReply: replyDraft.trim(),
                            status: "resolved",
                          },
                          "Đã phản hồi và đánh dấu hoàn tất!"
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-45"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Hoàn tất yêu cầu
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
