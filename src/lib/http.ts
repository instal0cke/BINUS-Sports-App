export async function parseJsonSafe<T = Record<string, unknown>>(
  res: Response
): Promise<{ data: T | null; errorText: string | null }> {
  const text = await res.text();
  if (!text || !text.trim()) {
    return {
      data: null,
      errorText: `Server mengembalikan respons kosong (HTTP ${res.status}). Pastikan database sudah di-setup (npm run setup) dan cek terminal server.`,
    };
  }

  try {
    return { data: JSON.parse(text) as T, errorText: null };
  } catch {
    return {
      data: null,
      errorText: `Server mengembalikan respons tidak valid (HTTP ${res.status}). Cek log terminal server.`,
    };
  }
}
