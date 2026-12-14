School Knowledge Copilot
Role-Aware School Knowledge Copilot --- Secure Multi-User RAG
A school-focused AI knowledge assistant that helps Principals, Teachers,
and Students find and understand information from a shared collection of
school documents. The application uses role- and department-aware
retrieval so users receive answers only from documents they are
permitted to access.
Live demo: Add your Vercel production URL here
Repository:
https://github.com/munshimanasvi24/school-knowledge-copilot

What it does
- Provides a simple profile switcher for seven seeded demo users: one
  Principal, three Teachers, and three Students.
- Accepts PDF, TXT, and Markdown document uploads.
- Extracts document text, splits it into overlapping chunks, generates
  embeddings, and stores the chunks in Supabase with pgvector.
- Uses Gemini to classify query scope, retrieve relevant permitted
  content, and generate grounded answers.
- Applies server-side role and department filtering before retrieval.
- Displays source documents and a retrieval audit trace.
- Includes an evaluation dashboard with 12 automated role-isolation,
  retrieval, and scope tests.
Demo profiles and access rules
  Profile     Department   Retrieval access
  Principal   ALL          All departments and access levels
Teacher 1   Science      Teacher- and student-visible Science documents
Teacher 2   Maths        Teacher- and student-visible Maths documents
Teacher 3   English      Teacher- and student-visible English documents
Student 1   Science      Student-visible Science documents
Student 2   Maths        Student-visible Maths documents
Student 3   English      Student-visible English documents

The active profile is resolved on the server using a signed session and
an active-user lookup in the database. The browser's selected profile is
not treated as an authority for role or department permissions.
Technology
- Frontend and application: Next.js App Router, React, TypeScript,
  Tailwind CSS
- Database: Supabase / PostgreSQL
- Vector search: pgvector with cosine similarity and metadata
  filtering
- AI models: Google Gemini for query-scope classification, answer
  generation, and embeddings
- Deployment: Vercel
- Source control: GitHub
High-level architecture
1. A user selects one of the seeded demo profiles.
2. The application creates a signed, HTTP-only session. Server-side
   code validates the session and retrieves the active user's role and
   department from the users table.
3. On upload, the server validates the session, file type and size,
   derives permitted metadata from the database user, extracts text,
   chunks it, generates embeddings, and stores document/chunk records.
4. On a question, the server classifies whether it is within the school
   knowledge domain. Out-of-scope questions are short-circuited without
   vector retrieval.
5. For in-scope questions, the server creates a query embedding and
   calls the database retrieval function. Role and department filters
   are applied in the database query before matching results are
   returned.
6. Gemini generates an answer using the retrieved context. Retrieved
   document text is treated as untrusted input, and the response is
   instructed to cite source titles.
7. The UI displays the answer, sources, and audit details.
Data model
The application uses shared tables rather than separate indexes for each
role or department:
- users --- seeded demo users, roles, departments, and active
  status.
- documents --- document-level metadata and status.
- document_chunks --- chunk text, embeddings, and metadata used for
  retrieval.
The document_chunks table stores a 1536-dimensional embedding. The
database includes a vector index and metadata index. The retrieval
function prioritises active documents over outdated versions while
retaining outdated documents in results when relevant, so version
context can be surfaced.
Security and guardrails
- Server-side session validation and active-user lookup.
- Role and department permissions derived from the database, not
  trusted from client-submitted metadata.
- Database-side metadata filtering before vector similarity results
  are returned.
- Service-role database access is kept on the server; it must never be
  exposed in browser code.
- Upload validation for supported file types and file size.
- A guardrail blocks detected confidential answer-key/grade content
  from being uploaded with student visibility.
- Retrieved document content is explicitly treated as untrusted
  context to reduce prompt-injection risk.
- Out-of-scope questions are classified before retrieval.
- Answers are instructed to stay grounded in retrieved content and
  cite source titles.
Demo limitation: The profile switcher is a demonstration mechanism,
not a production identity provider. A real school deployment should
integrate institutional SSO, enforce tenant/school isolation, strengthen
document classification and approval workflows, and undergo an
independent security review before handling real student or staff data.
Evaluation
The evaluation dashboard runs 12 automated checks covering:
- Student and teacher department isolation.
- Teacher-versus-student access-level restrictions.
- Principal cross-department access.
- Exact document identifier retrieval.
- Active-versus-outdated document handling.
- Prompt-injection resistance in retrieved content.
- Out-of-scope query handling.
The current demo evaluation run was observed passing 12/12 tests.
This is a project test result, not a formal security certification or
proof that all possible leakage scenarios are eliminated.
Sample documents
The sample-documents/ directory contains synthetic demonstration
material across Science, Maths, and English, plus examples for version
handling, prompt-injection testing, and school administration. These
files are included to make the demo easier to understand and reproduce.
Do not add real student records, grades, credentials, or confidential
school documents to this public repository.
Run locally
Prerequisites
- Node.js and npm
- A Supabase project with the required tables, indexes, vector
  extension, and retrieval function configured
- A Google Gemini API key
1. Clone and install
git clone https://github.com/munshimanasvi24/school-knowledge-copilot.git
cd school-knowledge-copilot
npm install
2. Configure environment variables
Create a .env.local file in the project root:
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_publishable_key
SUPABASE_SECRET_KEY=your_supabase_secret_key
SESSION_SECRET=your_long_random_session_secret
GEMINI_API_KEY=your_google_gemini_api_key
Keep .env.local private. Never commit API keys, database secrets, or
session secrets. The secret key and session secret must only be used by
server-side code.
3. Configure the database
Set up the schema and SQL retrieval function in your Supabase project,
enable the vector extension, and seed the seven demo users. The
application expects the users, documents, and document_chunks
tables and the search_document_chunks database function described
above.
4. Start the development server
npm run dev
Open http://localhost:3000.
5. Run the production build
npm run build
Project structure
app/
  api/
    chat/
    documents/upload/
    eval/
    search/
    session/
    users/
  eval/
lib/
  auth.ts
  documentProcessing.ts
  embeddings.ts
  queryScope.ts
  supabase.ts
  supabaseAdmin.ts
sample-documents/
DESIGN.md
Design note
See [DESIGN.md](./DESIGN.md) for the design note covering ingestion
and chunking, vector retrieval, access control, auditability,
evaluation, scaling considerations for 500 schools, and production
metrics.
Future improvements
- Replace demo profile switching with institutional SSO and stronger
  identity lifecycle management.
- Add explicit school/tenant identifiers to every relevant record and
  enforce tenant isolation in the database.
- Improve document classification with human review and configurable
  approval workflows.
- Add robust document version management, deletion and re-indexing
  workflows.
- Add rate limits, observability, structured security logs,
  backup/restore procedures, and load testing.
- Expand evaluation with adversarial tests and automated checks for
  non-disclosure of restricted-document existence.
Author
Manasvi Munshi

Built as a take-home project demonstrating role-aware
retrieval-augmented generation, secure metadata filtering, document
ingestion, and evaluation for a multi-user school know
