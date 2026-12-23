/**
 * imageUploadClient.ts — Nén ảnh WebP siêu nhẹ ngay trên trình duyệt trước khi upload lên VPS.
 * Giảm ảnh 4–6MB từ điện thoại xuống ~100–180KB để tiết kiệm ổ đĩa & tải trang cực nhanh.
 */

export async function compressImageToWebp(
  file: File,
  options?: { maxWidth?: number; maxHeight?: number; quality?: number }
): Promise<File> {
  const maxWidth = options?.maxWidth ?? 1600;
  const maxHeight = options?.maxHeight ?? 1200;
  const quality = options?.quality ?? 0.82;

  if (typeof window === "undefined" || file.type === "image/gif") {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (width <= 0 || height <= 0) {
        resolve(file);
        return;
      }
      const ratio = Math.min(1, maxWidth / width, maxHeight / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
          resolve(new File([blob], `${baseName}.webp`, { type: "image/webp" }));
        },
        "image/webp",
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export async function uploadSchoolSiteImage(
  file: File,
  options?: { schoolId?: string; maxWidth?: number }
): Promise<{ success: boolean; url?: string; message?: string }> {
  try {
    const compressed = await compressImageToWebp(file, {
      maxWidth: options?.maxWidth ?? 1600,
    });
    const formData = new FormData();
    formData.append("file", compressed);

    const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    if (options?.schoolId) headers["x-school-id"] = options.schoolId;

    const res = await fetch("/api/admin/site/upload", {
      method: "POST",
      headers,
      body: formData,
    });
    const json = await res.json();
    if (json.success && json.data?.url) {
      return { success: true, url: String(json.data.url) };
    }
    return { success: false, message: json.message || "Tải ảnh thất bại!" };
  } catch {
    return { success: false, message: "Lỗi kết nối khi tải ảnh lên máy chủ!" };
  }
}
