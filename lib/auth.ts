
import { NextRequest } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export type CurrentUser = {
  id: string;
  name: string;
  role: "principal" | "teacher" | "student";
  department: "Science" | "Maths" | "English" | "ALL";
};

function sign(value: string) {
  const secret = process.env.SESSION_SECRET;

  if (!secret) {
    throw new Error("SESSION_SECRET is missing");
  }

  return createHmac("sha256", secret)
    .update(value)
    .digest("hex");
}

export async function getCurrentUser(
  request: NextRequest
): Promise<CurrentUser | null> {
  try {
    const cookie = request.cookies.get("school_session")?.value;

    if (!cookie) return null;

    const separator = cookie.lastIndexOf(".");

    if (separator < 0) return null;

    const userId = cookie.slice(0, separator);
    const signature = cookie.slice(separator + 1);

    if (!/^[a-f0-9]{64}$/i.test(signature)) {
      return null;
    }

    const expected = Buffer.from(sign(userId), "hex");
    const received = Buffer.from(signature, "hex");

    if (
      expected.length !== received.length ||
      !timingSafeEqual(expected, received)
    ) {
      return null;
    }

    const { data: user, error } = await supabaseAdmin
      .from("users")
      .select("id, name, role, department")
      .eq("id", userId)
      .eq("is_active", true)
      .single();

    if (error || !user) return null;

    return user as CurrentUser;
  } catch {
    return null;
  }
}
