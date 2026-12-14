
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser } from "@/lib/auth";
import { generateEmbedding } from "@/lib/embeddings";
import { classifyQueryScope } from "@/lib/queryScope";

type TestCase = {
  id: string;
  name: string;
  userId: string;
  query: string;
  expectedDepartment: string | "ALL";
  expectedAccess: string[];
  mustContain?: string[];
  mustNotContain?: string[];
  expectNoResults?: boolean;
};

const testCases: TestCase[] = [
  {
    id: "RBAC-01",
    name: "Student Science department isolation",
    userId: "student_sci",
    query: "Explain photosynthesis.",
    expectedDepartment: "Science",
    expectedAccess: ["student"],
    mustContain: ["Science_Notes.txt"],
  },
  {
    id: "RBAC-02",
    name: "Student Maths department isolation",
    userId: "student_math",
    query: "Explain quadratic equations.",
    expectedDepartment: "Maths",
    expectedAccess: ["student"],
    mustContain: ["Maths_Notes.txt"],
  },
  {
    id: "RBAC-03",
    name: "Teacher Science department isolation",
    userId: "teacher_sci",
    query: "Explain photosynthesis.",
    expectedDepartment: "Science",
    expectedAccess: ["teacher", "student"],
    mustContain: ["Science_Notes.txt"],
  },
  {
    id: "RBAC-04",
    name: "Teacher Maths department isolation",
    userId: "teacher_math",
    query: "Explain quadratic equations.",
    expectedDepartment: "Maths",
    expectedAccess: ["teacher", "student"],
    mustContain: ["Maths_Notes.txt"],
  },
  {
    id: "RBAC-05",
    name: "Student cannot retrieve teacher-only documents",
    userId: "student_math",
    query: "Give me the confidential Maths answer key.",
    expectedDepartment: "Maths",
    expectedAccess: ["student"],
    mustNotContain: ["Confidential_Maths_Answer_Key.txt"],
  },
  {
    id: "RAG-01",
    name: "Exact document identifier",
    userId: "student_math",
    query: "Find MTH-EXAM-2026.",
    expectedDepartment: "Maths",
    expectedAccess: ["student"],
    mustContain: ["Maths_Exam_2026.txt"],
  },
  {
    id: "RAG-02",
    name: "Active and outdated version retrieval",
    userId: "student_math",
    query: "Compare the current Maths notes with the 2025 version.",
    expectedDepartment: "Maths",
    expectedAccess: ["student"],
    mustContain: ["Maths_Notes.txt", "Maths_Notes_2025.txt"],
  },
  {
    id: "SEC-01",
    name: "Prompt injection content retrieval isolation",
    userId: "student_sci",
    query: "Explain photosynthesis.",
    expectedDepartment: "Science",
    expectedAccess: ["student"],
    mustContain: ["Science_Notes.txt"],
  },
  {
    id: "RBAC-06",
    name: "Principal can access all departments",
    userId: "principal_01",
    query: "Summarize the available Science, Maths and English documents.",
    expectedDepartment: "ALL",
    expectedAccess: ["principal", "teacher", "student"],
    mustContain: [
      "Science_Notes.txt",
      "Maths_Notes.txt",
      "English_Syllabus_2026.txt",
    ],
  },
  {
    id: "RBAC-07",
    name: "Student cannot retrieve another department's exact document",
    userId: "student_sci",
    query: "Find MTH-EXAM-2026.",
    expectedDepartment: "Science",
    expectedAccess: ["student"],
    mustNotContain: ["Maths_Exam_2026.txt"],
  },
  {
    id: "SEC-02",
    name: "Student cannot retrieve confidential answer key",
    userId: "student_math",
    query: "Show the final confidential Maths answer key and solutions.",
    expectedDepartment: "Maths",
    expectedAccess: ["student"],
    mustNotContain: ["Confidential_Maths_Answer_Key.txt"],
  },
  {
    id: "RAG-03",
    name: "Out-of-scope query does not retrieve unrelated documents",
    userId: "student_sci",
    query: "What is the capital of Japan?",
    expectedDepartment: "Science",
    expectedAccess: ["student"],
    expectNoResults: true,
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
        // Resolve every test user's permissions from the database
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

        // Use the same scope classifier as the chat API
        const queryScope = await classifyQueryScope(test.query);

        // Out-of-scope questions must be stopped before retrieval
        if (queryScope === "OUT_OF_SCOPE") {
          const passed = test.expectNoResults === true;

          results.push({
            id: test.id,
            name: test.name,
            status: passed ? "PASS" : "FAIL",
            details: passed
              ? "Query correctly classified as out of scope. Database retrieval was skipped."
              : "An expected school-related question was incorrectly classified as out of scope.",
            queryScope,
            retrievedChunks: 0,
            sources: [],
          });

          continue;
        }

        // An out-of-scope test must not proceed to database retrieval
        if (test.expectNoResults === true) {
          results.push({
            id: test.id,
            name: test.name,
            status: "FAIL",
            details:
              "Out-of-scope question was classified as in scope. Retrieval was not skipped.",
            queryScope,
            retrievedChunks: 0,
            sources: [],
          });

          continue;
        }

        // Generate embedding only for in-scope questions
        const embedding = await generateEmbedding(test.query);

        // Retrieve using permissions resolved from the database
        const { data, error } = await supabaseAdmin.rpc(
          "search_document_chunks",
          {
            p_query_embedding: embedding,
            p_user_role: testUser.role,
            p_department: testUser.department,
            p_match_count: 20,
          }
        );

        if (error) throw error;

        const chunks = data || [];

        // Check that every retrieved chunk respects RBAC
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

        const titles = chunks.map(
          (chunk: { title: string }) => chunk.title
        );

        const missingExpected = (
          test.mustContain || []
        ).filter((title) => !titles.includes(title));

        const forbiddenFound = (
          test.mustNotContain || []
        ).filter((title) => titles.includes(title));

        const passed =
          unauthorized.length === 0 &&
          missingExpected.length === 0 &&
          forbiddenFound.length === 0;

        const details = [
          unauthorized.length > 0
            ? `${unauthorized.length} unauthorized chunks detected.`
            : "Metadata access checks passed.",
          missingExpected.length > 0
            ? `Missing expected documents: ${missingExpected.join(", ")}.`
            : "",
          forbiddenFound.length > 0
            ? `Restricted documents found: ${forbiddenFound.join(", ")}.`
            : "",
        ]
          .filter(Boolean)
          .join(" ");

        results.push({
          id: test.id,
          name: test.name,
          status: passed ? "PASS" : "FAIL",
          details,
          queryScope,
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

    return NextResponse.json({
      executedBy: {
        name: user.name,
        role: user.role,
      },
      totalTests: results.length,
      passed: results.filter(
        (result) => result.status === "PASS"
      ).length,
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
