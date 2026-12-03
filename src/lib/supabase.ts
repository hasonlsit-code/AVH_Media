/**
 * Upload ảnh hoặc video thật lên máy chủ (lưu gốc tại public/uploads/ hoặc Cloudinary nếu đã cấu hình).
 */
export async function uploadMediaFile(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch("/api/upload", {
    method: "POST",
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Tải file lên thất bại.");
  }

  return data.url as string;
}
