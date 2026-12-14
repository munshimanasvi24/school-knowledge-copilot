
"use client";

import { useEffect, useState } from "react";

type User = {
  id: string;
  name: string;
  role: string;
  department: string;
};

type ChatSource = {
  title: string;
  category: string;
  department: string;
  access_level: string;
  doc_status: string;
  similarity: number;
};

type ChatAudit = {
  query: string;
  role: string;
  department: string;
  metadataFilter: string;
  retrievedChunks: number;
};

const roleDescription: Record<string, string> = {
  principal: "School leadership",
  teacher: "Teaching workspace",
  student: "Learning workspace",
};

export default function Home() {
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionLoading, setSessionLoading] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [accessLevel, setAccessLevel] = useState("student");
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [uploadStatus, setUploadStatus] = useState<
    "success" | "error" | ""
  >("");

  const [query, setQuery] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<ChatSource[]>([]);
  const [audit, setAudit] = useState<ChatAudit | null>(null);
  const [chatError, setChatError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        const [usersResponse, sessionResponse] = await Promise.all([
          fetch("/api/users"),
          fetch("/api/session"),
        ]);

        if (!usersResponse.ok || !sessionResponse.ok) {
          throw new Error("Unable to load workspace data.");
        }

        const usersData = await usersResponse.json();
        const sessionData = await sessionResponse.json();

        setUsers(usersData.users || []);
        setSelectedUser(sessionData.user || null);

        if (sessionData.user) {
          setAccessLevel(
            sessionData.user.role === "principal"
              ? "principal"
              : "student"
          );
        }
      } catch (error) {
        console.error(error);
        setMessage("Unable to load workspace data.");
        setUploadStatus("error");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  async function handleSelectUser(user: User) {
    setSessionLoading(true);
    setMessage("");
    setUploadStatus("");
    setSelectedFile(null);
    setAnswer("");
    setSources([]);
    setAudit(null);
    setChatError("");

    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      });

      if (!response.ok) {
        throw new Error("Could not create your session.");
      }

      const sessionResponse = await fetch("/api/session");
      const sessionData = await sessionResponse.json();

      if (!sessionResponse.ok || !sessionData.user) {
        throw new Error("Could not verify your session.");
      }

      setSelectedUser(sessionData.user);
      setAccessLevel(
        sessionData.user.role === "principal" ? "principal" : "student"
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Something went wrong."
      );
      setUploadStatus("error");
    } finally {
      setSessionLoading(false);
    }
  }

  async function handleUpload() {
    if (!selectedFile) {
      setMessage("Please select a document first.");
      setUploadStatus("error");
      return;
    }

    if (!selectedUser) {
      setMessage("Please select a profile first.");
      setUploadStatus("error");
      return;
    }

    setUploading(true);
    setMessage("");
    setUploadStatus("");

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("accessLevel", accessLevel);

      const response = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Document upload failed.");
      }

      setMessage(
        `Success! ${result.document.title} uploaded successfully. ${result.chunksCreated} chunks created. Category: ${result.category}.`
      );
      setUploadStatus("success");
      setSelectedFile(null);

      const fileInput = document.getElementById(
        "document-file"
      ) as HTMLInputElement | null;

      if (fileInput) {
        fileInput.value = "";
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Upload failed."
      );
      setUploadStatus("error");
    } finally {
      setUploading(false);
    }
  }

  async function handleAskQuestion() {
    if (!selectedUser) {
      setChatError("Please select a profile first.");
      return;
    }

    if (!query.trim()) {
      setChatError("Please enter a question.");
      return;
    }

    setChatLoading(true);
    setChatError("");
    setAnswer("");
    setSources([]);
    setAudit(null);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim() }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to generate an answer.");
      }

      setAnswer(result.answer || "No answer was generated.");
      setSources(result.sources || []);
      setAudit(result.audit || null);
    } catch (error) {
      setChatError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setChatLoading(false);
    }
  }

  const isBusy = sessionLoading || uploading || chatLoading;

  return (
    <main className="min-h-screen bg-[#f5f4ef] text-[#252b27]">
      <div className="flex min-h-screen flex-col lg:flex-row">

        {/* Sidebar */}
        <aside className="w-full border-b border-[#e4e3dc] bg-[#eeeee7] lg:min-h-screen lg:w-[270px] lg:border-b-0 lg:border-r">
          <div className="flex h-full flex-col p-6">
            <a href="/" className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#254d3b] text-xl text-white">
                S
              </div>
              <div>
                <p className="text-sm font-bold tracking-wide">
                  SCHOOLHOUSE
                </p>
                <p className="text-xs text-[#777d74]">
                  Knowledge workspace
                </p>
              </div>
            </a>

            <div className="mt-10">
              <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#858a80]">
                Workspace
              </p>

              <a
                href="#overview"
                className="flex items-center gap-3 rounded-lg bg-[#dfe7df] px-4 py-3 text-sm font-semibold text-[#254d3b]"
              >
                <span>▦</span>
                Overview
              </a>

              <a
                href="#assistant"
                className="mt-1 flex items-center gap-3 rounded-lg px-4 py-3 text-sm text-[#5f685f] transition hover:bg-[#e5e6df]"
              >
                <span>✳</span>
                Knowledge assistant
              </a>

              <a
                href="#documents"
                className="mt-1 flex items-center gap-3 rounded-lg px-4 py-3 text-sm text-[#5f685f] transition hover:bg-[#e5e6df]"
              >
                <span>▤</span>
                Add documents
              </a>

              <a
                href="/eval"
                className="mt-1 flex items-center gap-3 rounded-lg px-4 py-3 text-sm text-[#5f685f] transition hover:bg-[#e5e6df]"
              >
                <span>◷</span>
                Security & evaluation
              </a>
            </div>

            <div className="mt-10 border-t border-[#dcded5] pt-6">
              <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#858a80]">
                Demo profile
              </p>

              {loading ? (
                <p className="text-sm text-[#777d74]">Loading profiles...</p>
              ) : (
                <div className="space-y-2">
                  {users.map((user) => (
                    <button
                      key={user.id}
                      disabled={isBusy}
                      onClick={() => handleSelectUser(user)}
                      className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                        selectedUser?.id === user.id
                          ? "border-[#8da894] bg-white shadow-sm"
                          : "border-transparent hover:bg-[#e5e6df]"
                      } disabled:opacity-50`}
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#dce4dc] text-xs font-bold text-[#315741]">
                        {user.name
                          .split(" ")
                          .map((part) => part[0])
                          .join("")
                          .slice(0, 2)}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {user.name}
                        </p>
                        <p className="text-xs capitalize text-[#858a80]">
                          {user.role} · {user.department}
                        </p>
                      </div>

                      {selectedUser?.id === user.id && (
                        <span className="text-[#3c7651]">✓</span>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {sessionLoading && (
                <p className="mt-3 text-xs text-[#577a60]">
                  Switching profile...
                </p>
              )}
            </div>

            <div className="mt-auto hidden border-t border-[#dcded5] pt-5 lg:block">
              <p className="text-xs font-semibold text-[#48534a]">
                Secure Multi-User RAG
              </p>
              <p className="mt-1 text-xs text-[#858a80]">
                Built for the school community.
              </p>
            </div>
          </div>
        </aside>

        {/* Main content */}
        <div className="min-w-0 flex-1">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e4e3dc] bg-[#faf9f5] px-6 py-4 md:px-10">
            <div>
              <p className="text-xs text-[#858a80]">
                SCHOOL / KNOWLEDGE OFFICE
              </p>
              <p className="mt-1 text-sm font-semibold">
                Your shared school workspace
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="flex items-center gap-2 rounded-full border border-[#d9e4d8] bg-[#edf3eb] px-3 py-2 text-xs font-medium text-[#42674a]">
                <span className="h-2 w-2 rounded-full bg-[#5b9164]" />
                Workspace active
              </span>

              {selectedUser && (
                <div className="hidden text-right sm:block">
                  <p className="text-sm font-semibold">
                    {selectedUser.name}
                  </p>
                  <p className="text-xs capitalize text-[#858a80]">
                    {selectedUser.role}
                  </p>
                </div>
              )}
            </div>
          </header>

          <div className="mx-auto max-w-6xl px-5 py-8 md:px-10 md:py-10">

            {/* Welcome */}
            <section id="overview" className="mb-9">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#64806a]">
                YOUR SCHOOL, CONNECTED
              </p>

              <div className="mt-3 flex flex-wrap items-end justify-between gap-5">
                <div>
                  <h1 className="font-serif text-4xl leading-tight tracking-tight text-[#27362c] md:text-5xl">
                    A little less searching.
                    <br />
                    A lot more knowing.
                  </h1>
                  <p className="mt-4 max-w-xl text-sm leading-6 text-[#747b71]">
                    One place for school knowledge, learning resources and
                    everyday questions. Find what you need, based on your role
                    and department.
                  </p>
                </div>

                <div className="rounded-xl border border-[#e1dfd5] bg-[#eeeee7] px-5 py-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#858a80]">
                    CURRENT SESSION
                  </p>
                  <p className="mt-2 text-sm font-semibold capitalize text-[#304c39]">
                    {selectedUser
                      ? `${selectedUser.role} · ${selectedUser.department}`
                      : "No profile selected"}
                  </p>
                  <p className="mt-1 text-xs text-[#858a80]">
                    {selectedUser ? "Verified active session" : "Choose a profile"}
                  </p>
                </div>
              </div>
            </section>

            {!selectedUser && !loading && (
              <div className="mb-8 rounded-xl border border-[#e1dfd5] bg-white p-6">
                <h2 className="font-serif text-2xl text-[#27362c]">
                  Welcome to your school workspace.
                </h2>
                <p className="mt-2 text-sm text-[#747b71]">
                  Choose a demo profile from the left panel to get started.
                  Your available knowledge will depend on your role and
                  department.
                </p>
              </div>
            )}

            {selectedUser && (
              <>
                {/* Profile summary */}
                <section className="mb-8 grid gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#e4e2d9] bg-white p-5">
                    <p className="text-xs text-[#858a80]">Signed-in profile</p>
                    <p className="mt-2 text-lg font-semibold text-[#304c39]">
                      {selectedUser.name}
                    </p>
                    <p className="mt-1 text-xs capitalize text-[#858a80]">
                      {roleDescription[selectedUser.role] || selectedUser.role}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#e4e2d9] bg-white p-5">
                    <p className="text-xs text-[#858a80]">Department</p>
                    <p className="mt-2 text-lg font-semibold text-[#304c39]">
                      {selectedUser.department}
                    </p>
                    <p className="mt-1 text-xs text-[#858a80]">
                      Active knowledge scope
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#e4e2d9] bg-white p-5">
                    <p className="text-xs text-[#858a80]">Access status</p>
                    <p className="mt-2 flex items-center gap-2 text-lg font-semibold text-[#47724e]">
                      <span className="h-2 w-2 rounded-full bg-[#6b9a68]" />
                      Active
                    </p>
                    <p className="mt-1 text-xs text-[#858a80]">
                      Permissions resolved by server
                    </p>
                  </div>
                </section>

                {/* AI assistant */}
                <section
                  id="assistant"
                  className="mb-8 overflow-hidden rounded-2xl border border-[#deded4] bg-white shadow-[0_8px_30px_rgba(38,49,39,0.04)]"
                >
                  <div className="border-b border-[#e8e7df] px-6 py-5 md:px-8">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#65816a]">
                          KNOWLEDGE ASSISTANT
                        </p>
                        <h2 className="mt-2 font-serif text-2xl text-[#27362c]">
                          What would you like to know?
                        </h2>
                      </div>

                      <span className="rounded-full bg-[#edf3eb] px-3 py-2 text-xs text-[#527353]">
                        Role-aware answers
                      </span>
                    </div>

                    <p className="mt-2 text-sm text-[#858a80]">
                      Ask about your school's permitted notes, syllabus,
                      assignments and resources.
                    </p>
                  </div>

                  <div className="p-6 md:p-8">
                    <textarea
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="For example: Explain quadratic equations and show me a simple example..."
                      rows={4}
                      disabled={chatLoading}
                      className="w-full resize-y rounded-xl border border-[#dedfd6] bg-[#fafaf7] p-4 text-sm leading-6 text-[#303b32] placeholder:text-[#a0a49b] outline-none transition focus:border-[#78927b] focus:ring-2 focus:ring-[#78927b]/10"
                    />

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                      <p className="text-xs text-[#92968e]">
                        Answers are grounded in documents you can access.
                      </p>

                      <button
                        onClick={handleAskQuestion}
                        disabled={chatLoading || !query.trim()}
                        className="rounded-lg bg-[#315b40] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#254832] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {chatLoading ? "Preparing answer..." : "Ask assistant →"}
                      </button>
                    </div>

                    {chatError && (
                      <p className="mt-4 rounded-lg bg-[#fbefec] p-3 text-sm text-[#a34839]">
                        {chatError}
                      </p>
                    )}

                    {answer && (
                      <div className="mt-8 border-t border-[#e8e7df] pt-7">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <h3 className="font-serif text-2xl text-[#27362c]">
                            Your answer
                          </h3>
                          <span className="text-xs text-[#858a80]">
                            Generated from retrieved school documents
                          </span>
                        </div>

                        <div className="mt-5 whitespace-pre-wrap break-words text-sm leading-7 text-[#48534a]">
                          {answer}
                        </div>

                        {sources.length > 0 && (
                          <div className="mt-8">
                            <div className="mb-4 flex items-center justify-between">
                              <h4 className="text-sm font-bold text-[#304c39]">
                                Reference documents
                              </h4>
                              <span className="text-xs text-[#92968e]">
                                {sources.length} retrieved sources
                              </span>
                            </div>

                            <div className="grid gap-3 md:grid-cols-2">
                              {sources.map((source, index) => (
                                <div
                                  key={`${source.title}-${index}`}
                                  className="rounded-xl border border-[#e4e3dc] bg-[#fafaf7] p-4"
                                >
                                  <div className="flex items-start gap-3">
                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e8eee5] text-[#42664a]">
                                      ▤
                                    </div>
                                    <div className="min-w-0">
                                      <p className="break-words text-sm font-semibold text-[#344438]">
                                        {source.title}
                                      </p>
                                      <p className="mt-1 text-xs text-[#858a80]">
                                        {source.category} · {source.department}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="mt-4 flex flex-wrap gap-2 text-[10px]">
                                    <span className="rounded-full bg-[#e9eee7] px-2 py-1 text-[#547153]">
                                      {source.access_level} access
                                    </span>
                                    <span className="rounded-full bg-[#efeee8] px-2 py-1 text-[#747b71]">
                                      {source.doc_status}
                                    </span>
                                    <span className="rounded-full bg-[#efeee8] px-2 py-1 text-[#747b71]">
                                      {(source.similarity * 100).toFixed(1)}% similarity
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {audit && (
                          <details className="mt-7 overflow-hidden rounded-xl border border-[#dfe4db] bg-[#f5f7f2]">
                            <summary className="cursor-pointer px-5 py-4 text-sm font-semibold text-[#416047]">
                              View retrieval audit trace
                            </summary>

                            <div className="border-t border-[#dfe4db] px-5 py-4">
                              <p className="mb-4 text-xs leading-5 text-[#758075]">
                                Server-side retrieval information for this
                                response.
                              </p>

                              <div className="grid gap-4 text-sm md:grid-cols-2">
                                <div>
                                  <p className="text-xs text-[#858a80]">
                                    Resolved role
                                  </p>
                                  <p className="mt-1 font-medium capitalize">
                                    {audit.role}
                                  </p>
                                </div>

                                <div>
                                  <p className="text-xs text-[#858a80]">
                                    Department
                                  </p>
                                  <p className="mt-1 font-medium">
                                    {audit.department}
                                  </p>
                                </div>

                                <div>
                                  <p className="text-xs text-[#858a80]">
                                    Retrieved chunks
                                  </p>
                                  <p className="mt-1 font-medium">
                                    {audit.retrievedChunks}
                                  </p>
                                </div>

                                <div className="md:col-span-2">
                                  <p className="text-xs text-[#858a80]">
                                    Metadata filter executed
                                  </p>
                                  <p className="mt-1 break-all rounded-lg bg-white p-3 font-mono text-xs text-[#526153]">
                                    {audit.metadataFilter}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </details>
                        )}
                      </div>
                    )}
                  </div>
                </section>

                {/* Upload */}
                <section
                  id="documents"
                  className="overflow-hidden rounded-2xl border border-[#deded4] bg-white shadow-[0_8px_30px_rgba(38,49,39,0.04)]"
                >
                  <div className="border-b border-[#e8e7df] px-6 py-5 md:px-8">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#65816a]">
                      KNOWLEDGE LIBRARY
                    </p>
                    <h2 className="mt-2 font-serif text-2xl text-[#27362c]">
                      Add to the school library
                    </h2>
                    <p className="mt-2 text-sm text-[#858a80]">
                      Upload a document to make its content available to
                      permitted users.
                    </p>
                  </div>

                  <div className="p-6 md:p-8">
                    <label
                      htmlFor="document-file"
                      className="flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed border-[#d9ded4] bg-[#fafaf7] px-5 py-9 text-center transition hover:border-[#8da48d] hover:bg-[#f5f7f1]"
                    >
                      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#e8eee5] text-xl text-[#42664a]">
                        ↑
                      </span>
                      <span className="mt-4 text-sm font-semibold text-[#39493c]">
                        Choose a document to upload
                      </span>
                      <span className="mt-2 text-xs text-[#92968e]">
                        PDF, TXT or Markdown files
                      </span>
                      <input
                        id="document-file"
                        type="file"
                        accept=".pdf,.txt,.md,.markdown"
                        disabled={uploading}
                        onChange={(event) => {
                          setSelectedFile(event.target.files?.[0] || null);
                          setMessage("");
                          setUploadStatus("");
                        }}
                        className="sr-only"
                      />
                    </label>

                    {selectedFile && (
                      <p className="mt-3 break-all text-sm text-[#527353]">
                        Selected: {selectedFile.name}
                      </p>
                    )}

                    {/* Upload feedback */}
                    {message && (
                      <div
                        role="status"
                        aria-live="polite"
                        className={`mt-5 flex items-start gap-3 rounded-xl border px-4 py-4 text-sm ${
                          uploadStatus === "success"
                            ? "border-[#b8d5c2] bg-[#edf5ef] text-[#28583c]"
                            : "border-[#e7c5bd] bg-[#fbefec] text-[#9b4032]"
                        }`}
                      >
                        <span className="text-base font-bold">
                          {uploadStatus === "success" ? "✓" : "!"}
                        </span>
                        <p className="break-words leading-6">{message}</p>
                      </div>
                    )}

                    <div className="mt-6 grid gap-5 md:grid-cols-2">
                      <div>
                        <label
                          htmlFor="access-level"
                          className="mb-2 block text-xs font-semibold text-[#59665b]"
                        >
                          Document visibility
                        </label>

                        <select
                          id="access-level"
                          value={accessLevel}
                          disabled={
                            uploading || selectedUser.role === "student"
                          }
                          onChange={(event) =>
                            setAccessLevel(event.target.value)
                          }
                          className="w-full rounded-lg border border-[#dedfd6] bg-[#fafaf7] p-3 text-sm text-[#354238] outline-none focus:border-[#78927b]"
                        >
                          {selectedUser.role === "principal" && (
                            <option value="principal">Principal only</option>
                          )}

                          {selectedUser.role !== "student" && (
                            <option value="teacher">Teachers</option>
                          )}

                          <option value="student">Students</option>
                        </select>

                        {selectedUser.role === "student" && (
                          <p className="mt-2 text-xs text-[#92968e]">
                            Student uploads are restricted to student
                            visibility.
                          </p>
                        )}
                      </div>

                      <div className="flex items-end">
                        <button
                          onClick={handleUpload}
                          disabled={!selectedFile || uploading}
                          className="w-full rounded-lg bg-[#315b40] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#254832] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {uploading
                            ? "Uploading document..."
                            : "Upload document →"}
                        </button>
                      </div>
                    </div>
                  </div>
                </section>
              </>
            )}

            <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#e2e1d9] py-6 text-xs text-[#92968e]">
              <p>Schoolhouse · School Knowledge Copilot</p>
              <p>Secure Multi-User RAG · Academic workspace</p>
            </footer>
          </div>
        </div>
      </div>
    </main>
  );
}
