
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser } from "@/lib/auth";
import { generateEmbedding } from "@/lib/embeddings";
import {
  extractText,
  splitIntoChunks,
} from "@/lib/documentProcessing";

// Automatically categorise uploaded documents
function detectCategory(text: string): string {
  const content = text.toLowerCase();

  if (
    /answer key|question paper|exam paper|final solutions/.test(content)
  ) {
    return "Exam/Answer Key";
  }

  if (
    /grading rubric|marking scheme|assessment criteria/.test(content)
  ) {
    return "Grading Rubric";
  }

  if (
    /confidential|school budget|administrative policy/.test(content)
  ) {
    return "Admin Policy/Budget";
  }

  if (
    /lab experiment|lab assignment|practical assignment|laboratory experiment/.test(content)
  ) {
    return "Lab/Assignment";
  }

  if (
    /writing assignment|mathematics assignment|maths assignment|science assignment|english assignment|practice questions|submission requirements/.test(content)
  ) {
    return "Lab/Assignment";
  }

  if (
    /syllabus|course outline/.test(content)
  ) {
    return "Syllabus";
  }

  return "Study Notes";
}

export async function POST(request: NextRequest) {
  try {
    // 1. Verify the logged-in user using the server-side session
    const user = await getCurrentUser(request);

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized. Please select a profile." },
        { status: 401 }
      );
    }

    // 2. Read the uploaded file
    const formData = await request.formData();
    const file = formData.get("file");
    const requestedAccess = formData.get("accessLevel");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please upload a valid file." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File must be between 1 byte and 10 MB." },
        { status: 400 }
      );
    }

    const extension = file.name.split(".").pop()?.toLowerCase();

    if (!["pdf", "txt", "md", "markdown"].includes(extension || "")) {
      return NextResponse.json(
        { error: "Only PDF, TXT and Markdown files are supported." },
        { status: 400 }
      );
    }

    // 3. Enforce access permissions on the server
    let accessLevel: string;

    if (user.role === "principal") {
      accessLevel =
        typeof requestedAccess === "string"
          ? requestedAccess
          : "principal";

      if (!["principal", "teacher", "student"].includes(accessLevel)) {
        return NextResponse.json(
          { error: "Invalid access level." },
          { status: 400 }
        );
      }
    } else if (user.role === "teacher") {
      accessLevel =
        typeof requestedAccess === "string"
          ? requestedAccess
          : "teacher";

      if (!["teacher", "student"].includes(accessLevel)) {
        return NextResponse.json(
          {
            error:
              "Teachers can only upload teacher or student documents.",
          },
          { status: 403 }
        );
      }
    } else {
      accessLevel = "student";

      if (
        requestedAccess !== null &&
        requestedAccess !== "student"
      ) {
        return NextResponse.json(
          {
            error:
              "Students can only upload student-level documents.",
          },
          { status: 403 }
        );
      }
    }

    // 4. Extract text from the uploaded document
    const buffer = Buffer.from(await file.arrayBuffer());
    const extractedText = await extractText(buffer, file.name);

    if (!extractedText) {
      return NextResponse.json(
        { error: "No readable text found in this document." },
        { status: 400 }
      );
    }

    if (extractedText.length > 200000) {
      return NextResponse.json(
        { error: "Document is too large after text extraction." },
        { status: 400 }
      );
    }

    // 5. Categorise and apply the upload guardrail
    const category = detectCategory(extractedText);

    const sensitiveContent =
      /\b(answer key|confidential grades|student marks|final solutions)\b/i
        .test(extractedText);

    if (accessLevel === "student" && sensitiveContent) {
      return NextResponse.json(
        {
          error:
            "Upload blocked: this document appears to contain confidential answers or grades. Student visibility is not allowed.",
          category,
          guardrailTriggered: true,
        },
        { status: 403 }
      );
    }

    // 6. Split document text into chunks
    const chunks = splitIntoChunks(extractedText);

    if (chunks.length === 0) {
      return NextResponse.json(
        { error: "Could not create document chunks." },
        { status: 400 }
      );
    }

    // 7. Resolve department from the authenticated database user
    const department =
      user.role === "principal" ? "ALL" : user.department;

    // 8. Save document metadata in the shared documents table
    const { data: document, error: documentError } =
      await supabaseAdmin
        .from("documents")
        .insert({
          title: file.name,
          uploaded_by: user.id,
          access_level: accessLevel,
          department,
          category,
          doc_status: "active",
        })
        .select("id, title, category, access_level, department")
        .single();

    if (documentError || !document) {
      return NextResponse.json(
        {
          error:
            documentError?.message || "Document save failed.",
        },
        { status: 500 }
      );
    }

    // 9. Generate embeddings and prepare chunk records
    const chunkRows = await Promise.all(
      chunks.map(async (chunk) => {
        const embedding = await generateEmbedding(chunk);

        return {
          doc_id: document.id,
          title: document.title,
          chunk_text: chunk,
          embedding,
          uploaded_by: user.id,
          uploader_role: user.role,
          access_level: accessLevel,
          department,
          category,
          doc_status: "active",
        };
      })
    );

    // 10. Save chunks in the shared document_chunks table
    const { error: chunksError } = await supabaseAdmin
      .from("document_chunks")
      .insert(chunkRows);

    if (chunksError) {
      // Roll back the parent document if chunk insertion fails
      await supabaseAdmin
        .from("documents")
        .delete()
        .eq("id", document.id);

      return NextResponse.json(
        { error: chunksError.message },
        { status: 500 }
      );
    }

    // 11. Return upload result
    return NextResponse.json({
      success: true,
      message: "Document uploaded and processed successfully.",
      document,
      chunksCreated: chunks.length,
      category,
      guardrailTriggered: false,
    });
  } catch (error) {
    console.error("Document upload error:", error);

    return NextResponse.json(
      { error: "Document processing failed." },
      { status: 500 }
    );
  }
}
