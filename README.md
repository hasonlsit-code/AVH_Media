# An Viet Media Hub — Mạng Xã Hội Nội Bộ

Website mạng xã hội nội bộ cho **An Viet Media** (giao diện Xanh ngọc `#4DC0C4` – Xanh Navy `#102848` – Trắng `#FFFFFF`), hỗ trợ chạy trực tiếp trên máy (SQLite) và deploy **100% Free lên Vercel + PostgreSQL (Neon/Supabase) + Cloudinary**.

---

## Hướng dẫn Deploy lên Vercel (100% Free — ~3 phút)

### Bước 1: Đẩy code lên GitHub
Tạo 1 repository mới trên GitHub (ví dụ `an-viet-media-hub`, có thể để **Private**), sau đó chạy tại thư mục dự án:

```powershell
git remote add origin https://github.com/<TEN_GITHUB_CUA_BAN>/an-viet-media-hub.git
git push -u origin main
```

### Bước 2: Lấy `DATABASE_URL` miễn phí (Neon hoặc Supabase)
- **Cách A — Neon (khuyên dùng, không bị ngủ đông lâu, cực nhanh):**
  1. Vào [https://console.neon.tech](https://console.neon.tech) → **New Project** (chọn Region Singapore).
  2. Copy chuỗi **Connection string (Pooled)** dạng `postgresql://...@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`.
- **Cách B — Supabase:**
  1. Vào [https://supabase.com/dashboard](https://supabase.com/dashboard) → mở Project → bấm **Connect** → chọn tab **ORMs / Transaction Pooler** (port `6543`).
  2. Copy chuỗi `postgresql://postgres.xxx:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres`.

> **Lưu ý:** Bạn **KHÔNG cần chạy tay SQL**! Ứng dụng sẽ tự động khởi tạo toàn bộ bảng PostgreSQL và tạo sẵn duy nhất 1 tài khoản Admin ngay trong lần truy cập đầu tiên.

### Bước 3: Lấy cấu hình Cloudinary miễn phí (Lưu ảnh vĩnh viễn)
1. Vào [https://cloudinary.com/console](https://cloudinary.com/console) → copy **Cloud Name**.
2. Vào **Settings → Upload → Upload presets → Add upload preset**:
   - **Signing Mode:** chọn `Unsigned`
   - Đặt tên preset (ví dụ `an_viet_media_unsigned`) → bấm **Save**.

### Bước 4: Import & Deploy trên Vercel
1. Vào [https://vercel.com/new](https://vercel.com/new) → chọn repo `an-viet-media-hub` từ GitHub.
2. Trong mục **Environment Variables**, thêm các biến sau:

| Biến môi trường | Giá trị |
| :--- | :--- |
| `DATABASE_URL` | Chuỗi PostgreSQL từ Neon hoặc Supabase (Bước 2) |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Cloud Name từ Cloudinary (Bước 3) |
| `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | Tên Unsigned Upload Preset (Bước 3) |
| `ADMIN_EMAIL` | `admin@anvietmedia.vn` (hoặc email Admin bạn muốn) |
| `ADMIN_PASSWORD` | Mật khẩu Admin bạn muốn |
| `ADMIN_FULL_NAME` | Tên hiển thị Admin |
| `CRON_SECRET` | Chuỗi bí mật bất kỳ (ví dụ `anviet-cron-2026`) |

3. Bấm **Deploy** → xong! (File `vercel.json` đã tích hợp sẵn Vercel Cron tự kiểm tra sinh nhật mỗi sáng lúc **07:00 giờ VN**).
4. Mở link Vercel vừa deploy → đăng nhập tài khoản Admin → vào mục **Quản trị Admin** để nhập **Gmail + App Password** là hệ thống gửi mã kích hoạt OTP 6 chữ số về hộp thư thật cho toàn bộ nhân sự khi đăng ký!
