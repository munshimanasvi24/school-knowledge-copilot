
import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const COOKIE_NAME = "school_session";

function sign(value: string) {
  const secret = process.env.SESSION_SECRET;

  if (!secret) {
    throw new Error("SESSION_SECRET is missing");
  }

  return createHmac("sha256", secret)
    .update(value)
    .digest("hex");
}

function verify(value: string, signature: string) {
  const expected = Buffer.from(sign(value), "hex");
  const received = Buffer.from(signature, "hex");

  return (
    expected.length === received.length &&
    timingSafeEqual(expected, received)
  );
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await request.json();

    if (typeof userId !== "string") {
      return NextResponse.json(
        { error: "Invalid user" },
        { status: 400 }
      );
    }

    const { data: user, error } = await supabaseAdmin
      .from("users")
      .select("id")
      .eq("id", userId)
      .eq("is_active", true)
      .single();

    if (error || !user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    const signature = sign(user.id);

    const response = NextResponse.json({ success: true });

    response.cookies.set(
      COOKIE_NAME,
      `${user.id}.${signature}`,
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 8,
      }
    );

    return response;
  } catch {
    return NextResponse.json(
      { error: "Session creation failed" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const cookie = request.cookies.get(COOKIE_NAME)?.value;

    if (!cookie) {
      return NextResponse.json({ user: null });
    }

    const separator = cookie.lastIndexOf(".");

    if (separator < 0) {
      return NextResponse.json(
        { user: null },
        { status: 401 }
      );
    }

    const userId = cookie.slice(0, separator);
    const signature = cookie.slice(separator + 1);

    if (!verify(userId, signature)) {
      return NextResponse.json(
        { user: null },
        { status: 401 }
      );
    }

    const { data: user, error } = await supabaseAdmin
      .from("users")
      .select("id, name, role, department")
      .eq("id", userId)
      .eq("is_active", true)
      .single();

    if (error || !user) {
      return NextResponse.json(
        { user: null },
        { status: 401 }
      );
    }

    return NextResponse.json({ user });
  } catch {
    return NextResponse.json(
      { error: "Session verification failed" },
      { status: 500 }
    );
  }
}
