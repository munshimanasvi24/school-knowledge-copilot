# School Knowledge Copilot
### Role-Aware School Knowledge Copilot – Secure Multi-User RAG

A school-focused AI knowledge assistant that enables Principals, Teachers, and Students to access and understand school information through a shared knowledge base, while enforcing role-based and department-level document permissions.

**Live Demo:** [Add your Vercel URL here]  
**GitHub Repository:** https://github.com/munshimanasvi24/school-knowledge-copilot

---

## 1. Project Overview

School Knowledge Copilot is an AI-powered knowledge assistant designed for a multi-user school environment.

It allows users to upload school documents and ask natural-language questions. The system retrieves relevant information using Retrieval-Augmented Generation (RAG) and generates contextual answers using Google Gemini.

The application enforces access permissions based on the active user's role and department. A Principal can access information across all departments, while Teachers and Students are restricted to their respective departments and permitted document visibility levels.

## 2. Key Features

- **Multi-user access:** Seven seeded demo profiles covering one Principal, three Teachers, and three Students.
- **Role-based access control:** Server-side permissions based on the active user's database record.
- **Department-level isolation:** Science, Maths, and English users can only retrieve documents permitted for their department.
- **Document ingestion:** Upload PDF, TXT, and Markdown files.
- **Automatic document processing:** Text extraction, chunking, and embedding generation.
- **Vector search:** Semantic retrieval using Supabase PostgreSQL and pgvector.
- **AI-powered answers:** Context-aware responses generated using Google Gemini.
- **Query scope classification:** Out-of-scope questions are identified before document retrieval.
- **Document categorisation:** Automatic classification into categories such as Syllabus, Study Notes, Exam/Answer Key, Grading Rubric, Admin Policy/Budget, and Lab/Assignment.
- **Upload guardrails:** Prevents detected confidential answer keys or grades from being uploaded with student visibility.
- **Version awareness:** Prioritises active documents while retaining outdated versions for relevant comparisons.
- **Audit trace:** Displays user role, department, metadata filters, retrieved chunks, and retrieval information.
- **Evaluation dashboard:** Includes 12 automated tests covering access control, retrieval, and security scenarios.

## 3. User Roles and Permissions

The application includes seven seeded demo users:

| User | Role | Department |
|---|---|---|
| Principal | Principal | ALL |
| Teacher 1 | Teacher | Science |
| Teacher 2 | Teacher | Maths |
| Teacher 3 | Teacher | English |
| Student 1 | Student | Science |
| Student 2 | Student | Maths |
| Student 3 | Student | English |

### Access Rules

**Principal**
- Can access documents across all departments.
- Can access principal, teacher, and student visibility levels.

**Teacher**
- Can access teacher-visible and student-visible documents within their own department.
- Cannot access documents belonging to other departments.

**Student**
- Can access only student-visible documents within their own department.
- Cannot access teacher-only or principal-only documents.

Permissions are resolved server-side through the active user record in the database rather than relying on client-submitted role or department information.

## 4. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| Backend | Next.js API Routes |
| Database | Supabase PostgreSQL |
| Vector Database | pgvector |
| Embeddings | Google Gemini Embedding |
| LLM | Google Gemini |
| Authentication / Sessions | Signed HTTP-only session cookies |
| Deployment | Vercel |
| Version Control | Git and GitHub |

## 5. System Architecture

The application follows a Retrieval-Augmented Generation architecture.

### Document Ingestion Workflow

1. A user uploads a PDF, TXT, or Markdown document.
2. The server validates the user's session and permissions.
3. Document metadata, including role, department, and visibility, is derived from the authenticated database user.
4. Text is extracted from the uploaded document.
5. Extracted text is divided into overlapping chunks.
6. Gemini generates vector embeddings for the chunks.
7. Document metadata, chunk text, and embeddings are stored in Supabase PostgreSQL.

### Question Answering Workflow

1. The user submits a natural-language question.
2. The server validates the signed session and retrieves the active user from the database.
3. Gemini classifies whether the query belongs to the supported school knowledge domain.
4. Out-of-scope queries are handled without performing vector retrieval.
5. For in-scope queries, an embedding is generated.
6. Supabase performs vector similarity search with role and department metadata filters applied inside the database query.
7. Retrieved chunks are passed to Gemini as contextual information.
8. Gemini generates a grounded response with source-document citations.
9. The application displays the answer, retrieved sources, and audit information.

## 6. Database Design

The application uses a shared database structure rather than maintaining separate document indexes for different roles or departments.

### Main Tables

**users**
- id
- name
- role
- department
- is_active

**documents**
- id
- title
- uploaded_by
- access_level
- department
- category
- doc_status
- created_at

**document_chunks**
- id
- doc_id
- title
- chunk_text
- embedding
- uploaded_by
- uploader_role
- access_level
- department
- category
- doc_status
- created_at

The document chunks use 1536-dimensional vector embeddings and pgvector similarity search.

Metadata filtering is applied before similarity results are returned, ensuring that users cannot retrieve documents outside their permitted access scope.

## 7. Security and Guardrails

Security is a core part of the application.

Implemented safeguards include:

- Server-side session verification.
- Active-user validation against the database.
- Role and department resolution from trusted database records.
- Database-level metadata filtering before vector retrieval.
- Server-only use of the Supabase secret key.
- File type and file size validation.
- Upload restrictions for detected confidential answer keys and grades.
- Prompt-injection resistance instructions for retrieved document content.
- Out-of-scope query classification before retrieval.
- Grounded answer generation with source citations.
- Audit information for retrieval and access decisions.

**Important limitation:** The profile switcher is intended for demonstration purposes, not as a production identity provider. A production deployment would require institutional authentication, stronger tenant isolation, comprehensive security testing, and additional operational controls.

## 8. Evaluation and Testing

The application includes an evaluation dashboard with 12 automated test cases.

The tests cover:

- Student department isolation.
- Teacher department isolation.
- Teacher versus student visibility restrictions.
- Principal access across departments.
- Exact document identifier retrieval.
- Active and outdated document handling.
- Prompt-injection resistance.
- Restricted document access.
- Out-of-scope query handling.

**Latest observed evaluation result: 12/12 tests passed.**

These results represent the current demonstration test suite and are not a formal security certification.

## 9. Sample Documents

The `sample-documents/` directory contains synthetic school documents covering:

- Science study notes, syllabus, and assignments.
- Maths notes, syllabus, exams, and assignments.
- English notes, literature, syllabus, and writing assignments.
- Outdated document versions.
- Prompt-injection test content.
- School administration and budget policy examples.

These documents demonstrate document ingestion, categorisation, retrieval, version handling, and role-based access restrictions.

## 10. Running the Project Locally

### Prerequisites

- Node.js
- npm
- Supabase project
- Google Gemini API key

### Step 1: Clone the Repository

```bash
git clone https://github.com/munshimanasvi24/school-knowledge-copilot.git

cd school-knowledge-copilot
```

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Configure Environment Variables

Create a `.env.local` file in the project root.

Add the following variables:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_publishable_key
SUPABASE_SECRET_KEY=your_supabase_secret_key
SESSION_SECRET=your_long_random_session_secret
GEMINI_API_KEY=your_google_gemini_api_key
```

Never commit `.env.local` or expose secret keys in client-side code.

### Step 4: Configure Supabase

Set up the required database tables, pgvector extension, indexes, retrieval function, and seven seeded demo users.

### Step 5: Start the Development Server

```bash
npm run dev
```

Open:

http://localhost:3000

### Step 6: Create a Production Build

```bash
npm run build
```

## 11. Project Structure

```text
school-knowledge-copilot/
│
├── app/
│   ├── api/
│   │   ├── chat/
│   │   ├── documents/
│   │   │   └── upload/
│   │   ├── eval/
│   │   ├── search/
│   │   ├── session/
│   │   └── users/
│   │
│   ├── eval/
│   └── page.tsx
│
├── lib/
│   ├── auth.ts
│   ├── documentProcessing.ts
│   ├── embeddings.ts
│   ├── queryScope.ts
│   ├── supabase.ts
│   └── supabaseAdmin.ts
│
├── sample-documents/
│
├── DESIGN.md
├── package.json
└── README.md
```

## 12. Scalability Considerations

The architecture uses a shared PostgreSQL database with vector indexing and metadata filtering.

For scaling to 500 schools, the system can be extended through:

- School-level tenant identifiers across users, documents, and chunks.
- Strict tenant isolation enforced at the database level.
- Institutional SSO and centralised identity management.
- Optimised vector indexes and metadata indexes.
- Asynchronous document processing and embedding generation.
- Caching for frequently requested information.
- Monitoring retrieval latency, answer quality, and model usage.
- Automated evaluation and security testing.
- Database backups, recovery procedures, and audit-log retention.

## 13. Future Improvements

- Institutional SSO integration.
- Stronger multi-school tenant isolation.
- Improved document classification and approval workflows.
- Advanced document version management.
- Asynchronous ingestion for large documents.
- Rate limiting and enhanced monitoring.
- Expanded adversarial evaluation and security testing.

## 14. Design Documentation

Refer to [`DESIGN.md`](./DESIGN.md) for additional details on:

- System architecture.
- Document chunking and ingestion.
- Vector search and retrieval.
- Role-based access control.
- Security considerations.
- Evaluation strategy.
- Scaling to 500 schools.
- Production monitoring metrics.

---

## Author

**Manasvi Munshi**

Built as a take-home project demonstrating secure, role-aware Retrieval-Augmented Generation for a multi-user school knowledge environment.
