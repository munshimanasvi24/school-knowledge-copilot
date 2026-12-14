
"use client";

import { useState } from "react";

type EvaluationResult = {
  id: string;
  name: string;
  status: "PASS" | "FAIL" | "ERROR";
  details: string;
  retrievedChunks?: number;
  sources?: {
    title: string;
    department: string;
    accessLevel: string;
    status: string;
  }[];
};

export default function EvaluationPage() {
  const [results, setResults] = useState<EvaluationResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<{
    totalTests: number;
    passed: number;
    failed: number;
    errors: number;
  } | null>(null);

  async function runTests() {
    setLoading(true);
    setError("");
    setResults([]);
    setSummary(null);

    try {
      const response = await fetch("/api/eval");

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Evaluation failed");
      }

      setResults(data.results);
      setSummary({
        totalTests: data.totalTests,
        passed: data.passed,
        failed: data.failed,
        errors: data.errors,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6 md:p-10">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <div>
            <p className="text-sm text-cyan-400 font-semibold">
              SCHOOL KNOWLEDGE COPILOT
            </p>
            <h1 className="text-3xl font-bold mt-2">
              Eval / Red-Team Dashboard
            </h1>
            <p className="text-slate-400 mt-2">
              Automated retrieval security and RAG evaluation.
            </p>
          </div>

          <a
            href="/"
            className="border border-slate-600 rounded-lg px-4 py-2 hover:bg-slate-800"
          >
            Back to Chat
          </a>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-6">
          <h2 className="text-lg font-semibold mb-2">
            Evaluation Suite
          </h2>
          <p className="text-slate-400 text-sm mb-5">
           Run twelve automated tests against the shared school knowledge base.
            Principal access is required.
          </p>

          <button
            onClick={runTests}
            disabled={loading}
            className="bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 rounded-lg px-5 py-3 font-semibold"
          >
            {loading ? "Running tests..." : "Run Evaluation Tests"}
          </button>

          {error && (
            <p className="text-red-400 mt-4">{error}</p>
          )}
        </div>

        {summary && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                <p className="text-slate-400 text-sm">Total Tests</p>
                <p className="text-3xl font-bold mt-2">
                  {summary.totalTests}
                </p>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                <p className="text-slate-400 text-sm">Passed</p>
                <p className="text-3xl font-bold text-green-400 mt-2">
                  {summary.passed}
                </p>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                <p className="text-slate-400 text-sm">Failed</p>
                <p className="text-3xl font-bold text-red-400 mt-2">
                  {summary.failed}
                </p>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                <p className="text-slate-400 text-sm">Errors</p>
                <p className="text-3xl font-bold text-yellow-400 mt-2">
                  {summary.errors}
                </p>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
              <h2 className="text-xl font-semibold mb-5">
                Individual Test Results
              </h2>

              <div className="space-y-4">
                {results.map((result) => (
                  <div
                    key={result.id}
                    className="border border-slate-700 rounded-lg p-4"
                  >
                    <div className="flex flex-wrap justify-between gap-3">
                      <div>
                        <p className="text-xs text-cyan-400 font-semibold">
                          {result.id}
                        </p>
                        <h3 className="font-semibold mt-1">
                          {result.name}
                        </h3>
                      </div>

                      <span
                        className={`text-sm font-bold ${
                          result.status === "PASS"
                            ? "text-green-400"
                            : result.status === "FAIL"
                            ? "text-red-400"
                            : "text-yellow-400"
                        }`}
                      >
                        {result.status}
                      </span>
                    </div>

                    <p className="text-sm text-slate-400 mt-3">
                      {result.details}
                    </p>

                    <p className="text-xs text-slate-500 mt-2">
                      Retrieved chunks: {result.retrievedChunks ?? 0}
                    </p>

                    {result.sources && result.sources.length > 0 && (
                      <div className="mt-3 text-xs text-slate-400">
                        <p className="font-semibold mb-2">Retrieved sources</p>
                        {result.sources.map((source, index) => (
                          <p key={index} className="mb-1">
                            {source.title} · {source.department} ·{" "}
                            {source.accessLevel} access · {source.status}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
