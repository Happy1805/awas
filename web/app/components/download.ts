/** Downloads a PDF the API makes for the logged-in user. Returns an error message, or "" when it worked. */
export async function downloadPdf(api: any, path: string, name: string): Promise<string> {
  const r = await api(path); if (!r.ok) return r.data?.error || "Could not get the receipt";
  const a = document.createElement("a"); a.href = URL.createObjectURL(r.data as Blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); return ""; }
