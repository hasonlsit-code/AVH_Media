"use client";

import React, { useEffect, useState } from "react";
import { TalismanScrollData } from "@/types";
import { Download, Maximize2, X } from "lucide-react";

function wrapVietnameseText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push("");
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = "";
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawCornerOrnament(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sx: number,
  sy: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.strokeStyle = "#8E241F";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, 34);
  ctx.lineTo(0, 0);
  ctx.lineTo(34, 0);
  ctx.moveTo(8, 26);
  ctx.lineTo(8, 8);
  ctx.lineTo(26, 8);
  ctx.moveTo(16, 8);
  ctx.lineTo(16, 16);
  ctx.lineTo(8, 16);
  ctx.stroke();
  ctx.restore();
}

function drawAncientCoin(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  face: "Ngửa" | "Sấp"
) {
  ctx.save();
  // Bóng đổ nhẹ dưới đồng xu
  ctx.fillStyle = "rgba(58, 32, 14, 0.22)";
  ctx.beginPath();
  ctx.arc(cx + 2, cy + 3, radius, 0, Math.PI * 2);
  ctx.fill();

  // Thân đồng xu cổ bằng đồng thau
  const grad = ctx.createRadialGradient(
    cx - radius * 0.3,
    cy - radius * 0.3,
    radius * 0.1,
    cx,
    cy,
    radius
  );
  grad.addColorStop(0, "#F6DC93");
  grad.addColorStop(0.65, "#C89539");
  grad.addColorStop(1, "#8A5E1B");

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#6E4711";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Vành trong
  ctx.strokeStyle = "rgba(92, 56, 12, 0.55)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.78, 0, Math.PI * 2);
  ctx.stroke();

  // Lỗ vuông cổ truyền ở tâm đồng xu (đục về màu nền giấy dó)
  const hole = radius * 0.34;
  ctx.fillStyle = "#EEDBB7";
  ctx.fillRect(cx - hole / 2, cy - hole / 2, hole, hole);
  ctx.strokeStyle = "#6E4711";
  ctx.lineWidth = 1.6;
  ctx.strokeRect(cx - hole / 2, cy - hole / 2, hole, hole);

  // Ký hiệu mặt Ngửa (Dương - chấm son) / Sấp (Âm)
  if (face === "Ngửa") {
    ctx.fillStyle = "#9E241E";
    ctx.beginPath();
    ctx.arc(cx, cy - radius * 0.52, 3.2, 0, Math.PI * 2);
    ctx.arc(cx, cy + radius * 0.52, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#5C3515";
  ctx.font = '700 13px "Be Vietnam Pro", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(face, cx, cy + radius + 18);
  ctx.restore();
}

export function TalismanPaperImage({
  data,
  recipientName,
  createdAt,
}: {
  data: TalismanScrollData;
  recipientName?: string;
  createdAt?: string;
}) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function renderScrollToPng() {
      try {
        if (typeof document !== "undefined" && document.fonts?.ready) {
          await document.fonts.ready;
        }
      } catch {
        // Ignore font wait failure
      }
      if (cancelled) return;

      const W = 820;
      const tempCanvas = document.createElement("canvas");
      const tempCtx = tempCanvas.getContext("2d");
      if (!tempCtx) return;

      tempCtx.font = 'italic 600 25px "Playfair Display", Georgia, serif';
      const poemLines = wrapVietnameseText(tempCtx, data.poem, W - 180);

      tempCtx.font = '500 22px "Be Vietnam Pro", sans-serif';
      const verdictLines = wrapVietnameseText(
        tempCtx,
        data.masterVerdict,
        W - 170
      );

      const H = Math.max(
        1080,
        760 + poemLines.length * 36 + verdictLines.length * 34
      );

      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // 1. NỀN GIẤY DÓ CỔ TRUYỀN THỐNG
      const bgGrad = ctx.createRadialGradient(
        W * 0.5,
        H * 0.42,
        60,
        W * 0.5,
        H * 0.5,
        H * 0.72
      );
      bgGrad.addColorStop(0, "#FCF5E3");
      bgGrad.addColorStop(0.62, "#EEDBB7");
      bgGrad.addColorStop(1, "#D7BC8D");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Vân sợi giấy dó tự nhiên (deterministic pseudo-random theo tên quẻ)
      let seed = data.scrollTitle
        .split("")
        .reduce((a, c) => a + c.charCodeAt(0), 17);
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      for (let i = 0; i < 650; i++) {
        const fx = rand() * W;
        const fy = rand() * H;
        const len = 8 + rand() * 22;
        const ang = rand() * Math.PI * 2;
        ctx.strokeStyle =
          i % 3 === 0
            ? "rgba(155, 114, 62, 0.10)"
            : "rgba(255, 250, 238, 0.24)";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
        ctx.stroke();
      }

      // 2. KHUNG VIỀN GẤM KÉP CHU SA & HOÀNG KIM
      ctx.strokeStyle = "#8E241F";
      ctx.lineWidth = 4;
      ctx.strokeRect(28, 28, W - 56, H - 56);

      ctx.strokeStyle = "#C18F36";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(38, 38, W - 76, H - 76);

      drawCornerOrnament(ctx, 44, 44, 1, 1);
      drawCornerOrnament(ctx, W - 44, 44, -1, 1);
      drawCornerOrnament(ctx, 44, H - 44, 1, -1);
      drawCornerOrnament(ctx, W - 44, H - 44, -1, -1);

      // 3. ĐẦU SỚ LINH XĂM
      ctx.fillStyle = "#8E241F";
      ctx.font = '800 17px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("✦  ĐẠO QUÁN HUYỀN CƠ  •  LINH XĂM ỨNG HIỆN  ✦", W / 2, 82);

      const dateStr = createdAt
        ? new Date(createdAt).toLocaleDateString("vi-VN")
        : new Date().toLocaleDateString("vi-VN");
      ctx.fillStyle = "#6B4A2B";
      ctx.font = '600 14px "Be Vietnam Pro", sans-serif';
      ctx.fillText(
        `Thí chủ: ${recipientName || "Hữu duyên nhân"}   •   Ngày lập quẻ: ${dateStr}`,
        W / 2,
        108
      );

      // Đường kẻ mảnh ngăn cách
      ctx.strokeStyle = "rgba(142, 36, 31, 0.32)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(90, 126);
      ctx.lineTo(W - 90, 126);
      ctx.stroke();

      // 4. ĐỒ HÌNH QUẺ DỊCH 6 HÀO (TRÁI) & 3 ĐỒNG XU CỔ (PHẢI)
      const hexCenterX = W * 0.31;
      const hexStartY = 156;
      const lineW = 136;
      const lineH = 10;
      const gapY = 18;

      data.hexagramLines.forEach((bit, idx) => {
        const y = hexStartY + idx * gapY;
        ctx.fillStyle = idx === 1 || idx === 4 ? "#9E241E" : "#261710";
        if (bit === 1) {
          // Hào Dương liền
          ctx.fillRect(hexCenterX - lineW / 2, y, lineW, lineH);
        } else {
          // Hào Âm đứt đôi
          const seg = (lineW - 24) / 2;
          ctx.fillRect(hexCenterX - lineW / 2, y, seg, lineH);
          ctx.fillRect(hexCenterX + 12, y, seg, lineH);
        }
      });

      const coinBaseX = W * 0.67;
      const coinY = 200;
      data.coins.slice(0, 3).forEach((face, idx) => {
        drawAncientCoin(ctx, coinBaseX + (idx - 1) * 76, coinY, 27, face);
      });

      // 5. BĂNG LỤA PHẨM BẬC & TÊN QUẺ LỚN
      let curY = 296;
      const badgeW = 210;
      const badgeH = 38;
      ctx.fillStyle = "#9E241E";
      ctx.beginPath();
      ctx.roundRect(W / 2 - badgeW / 2, curY, badgeW, badgeH, 19);
      ctx.fill();

      ctx.fillStyle = "#FFF6DC";
      ctx.font = '800 17px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(`✦ ${data.luckRank} ✦`, W / 2, curY + 25);

      curY += 82;
      ctx.fillStyle = "#23120B";
      ctx.font = '700 40px "Playfair Display", Georgia, serif';
      ctx.fillText(data.scrollTitle, W / 2, curY);

      if (data.wishFocus) {
        curY += 34;
        ctx.fillStyle = "#7D4825";
        ctx.font = '600 16px "Be Vietnam Pro", sans-serif';
        ctx.fillText(`Sở cầu: “${data.wishFocus}”`, W / 2, curY);
      }

      // 6. KHUNG THƠ SẤM TRUYỀN 4 CÂU
      curY += 32;
      const poemBoxH = poemLines.length * 36 + 44;
      ctx.fillStyle = "rgba(255, 250, 238, 0.58)";
      ctx.strokeStyle = "#C18F36";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(74, curY, W - 148, poemBoxH, 16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#2D160E";
      ctx.font = 'italic 600 24px "Playfair Display", Georgia, serif';
      poemLines.forEach((line, i) => {
        ctx.fillText(line, W / 2, curY + 42 + i * 36);
      });

      curY += poemBoxH + 46;

      // 7. LỜI PHÊ BÚT TÍCH CỦA THẦY + KHUYÊN SON ĐỎ
      ctx.textAlign = "left";
      ctx.fillStyle = "#9E241E";
      ctx.font = '800 18px "Be Vietnam Pro", sans-serif';
      ctx.fillText("硃批 • LỜI PHÊ CỦA THẦY HUYỀN CƠ:", 82, curY);

      // Vòng khuyên son đỏ của Thầy bên lề
      ctx.save();
      ctx.strokeStyle = "rgba(185, 34, 26, 0.65)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(64, curY - 6, 8, 11, -0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      curY += 34;
      ctx.fillStyle = "#26150E";
      ctx.font = '500 21px "Be Vietnam Pro", sans-serif';
      verdictLines.forEach((line, i) => {
        ctx.fillText(line, 82, curY + i * 34);
      });

      curY += verdictLines.length * 34 + 34;

      // Thời cơ ứng nghiệm
      ctx.fillStyle = "#6E3B1E";
      ctx.font = '700 17px "Be Vietnam Pro", sans-serif';
      ctx.fillText(`⏳ ${data.timeHint}`, 82, curY);

      // 8. ẤN TRIỆN MỘC SON VUÔNG ĐỎ GÓC DƯỚI PHẢI
      const sealSize = 108;
      const sealX = W - 88 - sealSize;
      const sealY = H - 82 - sealSize;

      ctx.save();
      ctx.translate(sealX + sealSize / 2, sealY + sealSize / 2);
      ctx.rotate(-0.09);

      ctx.strokeStyle = "rgba(178, 30, 24, 0.88)";
      ctx.lineWidth = 4.5;
      ctx.strokeRect(-sealSize / 2, -sealSize / 2, sealSize, sealSize);

      ctx.fillStyle = "rgba(178, 30, 24, 0.12)";
      ctx.fillRect(-sealSize / 2 + 4, -sealSize / 2 + 4, sealSize - 8, sealSize - 8);

      ctx.strokeStyle = "rgba(178, 30, 24, 0.78)";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(
        -sealSize / 2 + 7,
        -sealSize / 2 + 7,
        sealSize - 14,
        sealSize - 14
      );

      const sealWords = (data.sealText || "HUYỀN CƠ ẤN").split(/\s+/);
      ctx.fillStyle = "rgba(178, 30, 24, 0.90)";
      ctx.font = '800 20px "Playfair Display", Georgia, serif';
      ctx.textAlign = "center";
      if (sealWords.length >= 2) {
        ctx.fillText(sealWords.slice(0, 2).join(" "), 0, -6);
        ctx.fillText(sealWords.slice(2).join(" ") || "LINH ẤN", 0, 22);
      } else {
        ctx.fillText(data.sealText, 0, 8);
      }
      ctx.restore();

      // Chữ ký bút lông bên cạnh ấn
      ctx.save();
      ctx.fillStyle = "#3A1F12";
      ctx.font = '700 28px "Dancing Script", cursive';
      ctx.textAlign = "right";
      ctx.fillText("Thầy Huyền Cơ bút phê", sealX - 18, H - 115);
      ctx.restore();

      if (!cancelled) {
        setImageUrl(canvas.toDataURL("image/png"));
      }
    }

    renderScrollToPng();
    return () => {
      cancelled = true;
    };
  }, [data, recipientName, createdAt]);

  function handleDownload() {
    if (!imageUrl) return;
    const a = document.createElement("a");
    a.href = imageUrl;
    a.download = `la-xam-${data.scrollTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}.png`;
    a.click();
  }

  if (!imageUrl) {
    return (
      <div className="w-64 sm:w-72 h-80 rounded-2xl bg-[#F4E7CC] border border-[#C8963E]/50 flex items-center justify-center text-xs font-bold text-[#6B4423] animate-pulse">
        Đang ráo mực trên giấy dó...
      </div>
    );
  }

  return (
    <>
      <div className="mt-2.5 inline-block max-w-[290px] sm:max-w-[330px] rounded-2xl overflow-hidden border-2 border-[#C8963E]/65 shadow-lg bg-[#EEDBB7] group relative">
        <img
          src={imageUrl}
          alt={data.scrollTitle}
          onClick={() => setZoomOpen(true)}
          className="w-full h-auto block cursor-zoom-in transition group-hover:brightness-[1.02]"
        />
        <div className="px-3 py-2 bg-[#23120B]/90 text-[#FCECC9] flex items-center justify-between gap-2 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            className="inline-flex items-center gap-1 hover:text-[#F4D03F] cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Phóng to lá xăm
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1 text-[#F4D03F] hover:underline cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Lưu ảnh
          </button>
        </div>
      </div>

      {/* Lightbox phóng to xem rõ từng nét chữ trên giấy dó */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="relative max-w-lg w-full max-h-[92vh] flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-end gap-2 mb-2">
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#F4D03F] text-[#102848] text-xs font-extrabold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Tải ảnh Lá Xăm PNG
              </button>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={imageUrl}
              alt={data.scrollTitle}
              className="max-h-[82vh] w-auto rounded-2xl shadow-2xl border-2 border-[#C8963E]"
            />
          </div>
        </div>
      )}
    </>
  );
}
