# School Knowledge Copilot
## Technical Design and Architecture Note

### 1. Project Overview

School Knowledge Copilot is a role-aware Retrieval-Augmented Generation (RAG) application designed to provide a unified knowledge assistant for principals, teachers, and students.

The system allows users to upload school documents and ask natural-language questions. Instead of generating answers solely from the language model's existing knowledge, the application retrieves relevant information from the school's document repository and uses that information to generate grounded responses with document citations.

The main design objective is to maintain a shared knowledge repository while enforcing strict role-based and department-based access control during document retrieval.

### 2. Technology Stack and Architecture

The application uses the following technologies:

- **Frontend and Backend:** Next.js 16 with TypeScript and App Router.
- **Database:** Supabase PostgreSQL.
- **Vector Search:** pgvector with an HNSW index and cosine similarity.
- **Embeddings:** Google Gemini Embedding API (`gemini-embedding-001`), using 1,536-dimensional vectors.
- **LLM:** Google Gemini Flash Lite for answer generation.
- **Document Processing:** PDF, TXT and Markdown text extraction, followed by chunking.
- **Deployment:** Vercel.
- **Version Control:** Git and GitHub.

Next.js provides both the user interface and server-side API routes. Supabase stores user profiles, document metadata, document chunks and their embeddings.

The architecture follows a shared-database approach rather than maintaining separate vector indexes for each role or department.

### 3. Document Ingestion and Processing Pipeline

When a user uploads a document, the application follows this workflow:

1. The upload API verifies the user's signed session.
2. The server retrieves the active user's role and department from the database.
3. The uploaded PDF, TXT or Markdown file is extracted into plain text.
4. The document is automatically assigned a category, such as Syllabus, Study Notes, Exam/Answer Key, Grading Rubric, Admin Policy/Budget or Lab/Assignment.
5. Upload guardrails check for sensitive content, such as confidential answer keys and grades.
6. The extracted text is divided into chunks of approximately 1,000 characters with 150 characters of overlap.
7. Each chunk is converted into a 1,536-dimensional embedding using Gemini.
8. The document and its chunks are stored in PostgreSQL with metadata.

Chunk overlap helps preserve context when important information spans two consecutive chunks.

Each chunk stores metadata including:

- Document ID and title
- Uploaded-by user and uploader role
- Access level
- Department
- Document category
- Document status (active or outdated)
- Creation timestamp

Importantly, access level and department are determined by server-side rules rather than trusting values supplied by the client.

### 4. Retrieval and Search Architecture

When a user submits a question, the application follows a Retrieval-Augmented Generation pipeline:

1. The chat API validates the signed session.
2. The user's current role and department are fetched from the users table.
3. The question is converted into an embedding using the same Gemini embedding model.
4. The application calls a PostgreSQL retrieval function.
5. The database applies role and department metadata filters before similarity ranking.
6. Relevant chunks are retrieved using cosine similarity.
7. Active documents are prioritised over outdated versions.
8. Retrieved content is passed to Gemini as contextual information.
9. The model generates an answer grounded in the retrieved documents, with document-title citations.

The HNSW index supports efficient approximate nearest-neighbour vector search. A separate metadata index supports filtering.

**Why filter before retrieval?**

Applying access-control filters inside the database query prevents unauthorized chunks from entering the language model's context. Filtering only after retrieval would create unnecessary security risks.

### 5. Role-Based Access Control

The application uses one shared document repository with three access levels.

| User role | Permitted document access |
|---|---|
| Principal | All departments and visibility levels |
| Teacher | Teacher- and student-visible documents in their department |
| Student | Student-visible documents in their department |

For example:

- A Science student can retrieve student-visible Science documents.
- A Science teacher can retrieve both teacher- and student-visible Science documents.
- The principal can retrieve documents across Science, Mathematics and English.

The application resolves permissions server-side using the active user's database record. A signed HTTP-only session cookie identifies the selected user, and the server verifies the user against the database before processing requests.

The profile switcher is intended for assignment demonstration purposes; it is not a replacement for production identity authentication.

### 6. Security and AI Guardrails

The application includes multiple security mechanisms:

- Server-side role and department resolution.
- Signed HTTP-only session cookies.
- Strict metadata filtering before vector retrieval.
- Restricted access to the privileged Supabase service key.
- Upload guardrails to prevent sensitive answer keys and grades from being exposed to students.
- Prompt instructions treating retrieved document content as untrusted input.
- Grounded responses with source citations.
- Generic responses when requested information is unavailable in the user's permitted document context.
- Retrieval audit information showing the resolved user, executed metadata filter and retrieved chunks.

These controls reduce unauthorized access and prompt-injection risks. However, prompt instructions alone cannot guarantee complete protection against all adversarial content. Production deployment would require stronger identity verification, database-level tenant isolation, additional security testing and monitoring.

### 7. Version Management and Auditability

Documents include an `active` or `outdated` status.

When newer versions are uploaded, older versions can be marked outdated. Retrieval prioritises active versions while retaining outdated documents for historical reference.

The Audit Trace interface exposes information about each retrieval operation, including:

- Resolved user role and department.
- Query and retrieval context.
- Metadata filter applied.
- Retrieved document chunks.
- Similarity scores.
- Document status.

This makes it easier to understand why a particular answer was generated and investigate potential access-control issues.

### 8. Evaluation and Red-Team Testing

The application includes an evaluation dashboard with automated tests covering role and department isolation, restricted document access, exact document identifier retrieval, version prioritisation and prompt-injection handling.

Additional manual tests validate:

- Cross-department retrieval isolation.
- Sensitive answer-key upload restrictions.
- Teacher access to teacher-only documents.
- Student inability to retrieve teacher-only documents.
- Generic responses for restricted or unavailable information.
- Resistance to malicious instructions embedded in uploaded documents.

The current automated suite contains eight tests focused primarily on retrieval metadata isolation. It is not a comprehensive proof of production security or answer quality.

### 9. Scaling to 500 Schools

To support multiple schools, I would extend the existing shared architecture with a mandatory `school_id` or tenant identifier on users, documents and document chunks.

Every retrieval query would enforce tenant isolation in addition to role and department filtering. Database Row Level Security and carefully scoped server-side database functions would provide additional protection against cross-tenant data leakage.

Other scaling improvements would include:

- **Asynchronous ingestion:** Move document extraction and embedding generation into background workers to avoid blocking upload requests.
- **Object storage:** Store original PDFs and other uploaded files in secure object storage rather than relying on database storage.
- **Database optimization:** Use connection pooling, composite metadata indexes and query-plan monitoring.
- **Caching:** Cache frequently requested answers or retrieval results with strict tenant and permission-aware cache keys.
- **Workload management:** Apply rate limits, queue management and per-school usage quotas.
- **Observability:** Track retrieval quality, model latency, database performance and processing failures.
- **Horizontal scaling:** Scale API instances and background workers independently as demand grows.

The shared logical knowledge architecture can be retained while introducing tenant-aware partitioning or dedicated database resources for larger customers when necessary.

### 10. Production Metrics and Success Criteria

The following metrics would be monitored in production:

| Area | Metrics |
|---|---|
| Retrieval quality | Recall@K, Precision@K, MRR |
| Answer quality | Groundedness, citation accuracy, answer relevance |
| Security | Cross-role and cross-tenant leakage test results |
| Performance | API latency, retrieval latency, time to first token |
| Reliability | API error rate, availability, ingestion failures |
| Cost | Embedding tokens, LLM tokens and cost per query |
| Operations | Database latency, queue depth and processing time |

The goal is to maintain accurate, permission-aware answers while keeping latency, operational cost and security risks under control.

---

**Conclusion**

School Knowledge Copilot demonstrates how RAG, vector search, shared database architecture and server-side role-based access control can be combined to build a secure school knowledge assistant. The implementation provides a functional foundation, while the proposed tenant isolation, asynchronous processing and monitoring improvements describe a path towards production-scale deployment.