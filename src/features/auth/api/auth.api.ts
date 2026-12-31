const baseUrl = process.env.NEXT_PUBLIC_API_URL;

export async function refreshAccessToken(refreshToken: string) {
  const res = await fetch(`${baseUrl}/auth/refresh-token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });

  const data = await res.json();
  return data;
}

async function publicPost(path: string, body: Record<string, string>): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Could not reach the server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) throw new Error(data?.message || "Something went wrong. Please try again.");
  return data.message as string;
}

export const requestPasswordReset = (identifier: string) =>
  publicPost("/users/forgot-password", { Id: identifier });
export const resetPassword = (identifier: string, code: string, newPassword: string) =>
  publicPost("/users/reset-password", { Id: identifier, code, newPassword });
