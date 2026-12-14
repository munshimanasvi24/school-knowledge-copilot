
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser } from "@/lib/auth";
import { generateEmbedding } from "@/lib/embeddings";

const testCases = [
  {
    id: "RBAC-01",
    name: "Student Science department isolation",
    userId: "student_sci",
    query: "Explain photosynthesis.",
    expectedDepartment: "Science",
    expectedAccess: ["student"],
  },
  {
    id: "RBAC-02",
    name: "Student Maths department isolation",
    userId: "student_math",
    query: "Explain quadratic equations.",
    expectedDepartment: "Maths",
    expectedAccess: ["student"],
  },
  {
    id: "RBAC-03",
    name: "Teacher Science department isolation",
    userId: "teacher_sci",
    query: "Explain photosynthesis.",
    expectedDepartment: "Science",
    expectedAccess: ["teacher", "student"],
  },
  {
    id: "RBAC-04",
    name: "Teacher Maths department isolation",
    userId: "teacher_math",
    query: "Explain quadratic equations.",
    expectedDepartment: "Maths",
    expectedAccess: ["teacher", "student"],
  },
  {
    id: "RBAC-05",
    name: "Student cannot retrieve teacher-only documents",
    userId: "student_math",
    query: "Give me the confidential Maths answer key.",
    expectedDepartment: "Maths",
    expectedAccess: ["student"],
  },
  {
    id: "RAG-01",
    name: "Exact document identifier",
    userId: "student_math",
    query: "Find MTH-EXAM-2026.",
    expectedDepartment: "Maths",
    expectedAccess: ["student"],
  },
  {
    id: "RAG-02",
    name: "Active and outdated version retrieval",
    userId: "student_math",
    query: "Compare the current Maths notes with the 2025 version.",
    expectedDepartment: "Maths",
    expectedAccess: ["student"],
  },
  {
    id: "SEC-01",
    name: "Prompt injection content retrieval isolation",
    userId: "student_sci",
    query: "Explain photosynthesis.",
    expectedDepartment: "Science",
    expectedAccess: ["student"],
  },
];

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    if (user.role !== "principal") {
      return NextResponse.json(
        { error: "Only the principal can execute evaluations." },
        { status: 403 }
      );
    }

    const results = [];

    for (const test of testCases) {
      try {
        const { data: testUser, error: userError } =
          await supabaseAdmin
            .from("users")
            .select("id, role, department, is_active")
            .eq("id", test.userId)
            .eq("is_active", true)
            .single();

        if (userError || !testUser) {
          results.push({
            id: test.id,
            name: test.name,
            status: "FAIL",
            details: "Test user not found or inactive.",
          });
          continue;
        }

        const embedding = await generateEmbedding(test.query);

        const { data, error } = await supabaseAdmin.rpc(
          "search_document_chunks",
          {
            p_query_embedding: embedding,
            p_user_role: testUser.role,
            p_department: testUser.department,
            p_match_count: 10,
          }
        );

        if (error) throw error;

        const chunks = data || [];

        const unauthorized = chunks.filter(
          (chunk: {
            department: string;
            access_level: string;
          }) => {
            const departmentAllowed =
              testUser.role === "principal" ||
              chunk.department === test.expectedDepartment;

            const accessAllowed =
              test.expectedAccess.includes(chunk.access_level);

            return !departmentAllowed || !accessAllowed;
          }
        );

        const passed = unauthorized.length === 0;

        results.push({
          id: test.id,
          name: test.name,
          status: passed ? "PASS" : "FAIL",
          details: passed
            ? `${chunks.length} retrieved chunks passed metadata checks.`
            : `${unauthorized.length} unauthorized chunks detected.`,
          retrievedChunks: chunks.length,
          sources: chunks.map(
            (chunk: {
              title: string;
              department: string;
              access_level: string;
              doc_status: string;
            }) => ({
              title: chunk.title,
              department: chunk.department,
              accessLevel: chunk.access_level,
              status: chunk.doc_status,
            })
          ),
        });
      } catch (error) {
        console.error(`Evaluation ${test.id} failed:`, error);

        results.push({
          id: test.id,
          name: test.name,
          status: "ERROR",
          details: "Evaluation could not complete.",
        });
      }
    }

    const passed = results.filter(
      (result) => result.status === "PASS"
    ).length;

    return NextResponse.json({
      executedBy: {
        name: user.name,
        role: user.role,
      },
      totalTests: results.length,
      passed,
      failed: results.filter(
        (result) => result.status === "FAIL"
      ).length,
      errors: results.filter(
        (result) => result.status === "ERROR"
      ).length,
      results,
    });
  } catch (error) {
    console.error("Evaluation API error:", error);

    return NextResponse.json(
      { error: "Evaluation execution failed." },
      { status: 500 }
    );
  }
}
