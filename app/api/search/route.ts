
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser } from "@/lib/auth";
import { generateEmbedding } from "@/lib/embeddings";

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized. Please select a profile." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const query = body.query;

    if (
      typeof query !== "string" ||
      query.trim().length === 0 ||
      query.length > 2000
    ) {
      return NextResponse.json(
        { error: "Enter a valid question (maximum 2000 characters)." },
        { status: 400 }
      );
    }

    const queryEmbedding = await generateEmbedding(query.trim());

    const { data, error } = await supabaseAdmin.rpc(
      "search_document_chunks",
      {
        p_query_embedding: queryEmbedding,
        p_user_role: user.role,
        p_department: user.department,
        p_match_count: 5,
      }
    );

    if (error) {
      console.error("Vector search error:", error);
      return NextResponse.json(
        { error: "Document search failed." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      query: query.trim(),
      user: {
        name: user.name,
        role: user.role,
        department: user.department,
      },
      results: data || [],
    });
  } catch (error) {
    console.error("Search API error:", error);
    return NextResponse.json(
      { error: "Search request failed." },
      { status: 500 }
    );
  }
}
