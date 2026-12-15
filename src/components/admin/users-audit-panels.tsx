"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SkeletonTable } from "@/components/ui/skeleton";
import type { AdminLabels } from "./admin-types";

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  preferredLanguage: string;
  createdAt: string | null;
}

interface AuditLogRow {
  id: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  ip: string;
  createdAt: string | null;
}

function PaginationBar({
  page,
  totalPages,
  labels,
  onPrev,
  onNext,
}: {
  page: number;
  totalPages: number;
  labels: Pick<AdminLabels, "pageIndicator" | "prevPage" | "nextPage">;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-foreground-secondary">
      <span>
        {labels.pageIndicator
          .replace("{page}", String(page))
          .replace("{total}", String(totalPages))}
      </span>
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={onPrev}>
          <ChevronLeft className="size-4" aria-hidden="true" />
          <span>{labels.prevPage}</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={onNext}
        >
          <span>{labels.nextPage}</span>
          <ChevronRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

export function UsersPanel({ labels }: { labels: AdminLabels }) {
  const [queryInput, setQueryInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [page, setPage] = useState(1);
  const [state, setState] = useState<{
    loadedKey: string;
    items: AdminUserRow[];
    totalPages: number;
  }>({
    loadedKey: "",
    items: [],
    totalPages: 1,
  });

  const requestKey = `${activeQuery}:${page}`;
  const loading = state.loadedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ q: activeQuery, page: String(page), limit: "15" });

    fetch(`/api/admin/users?${params.toString()}`)
      .then(async (res) => {
        if (!res.ok) return { items: [], totalPages: 1 };
        return (await res.json()) as { items?: AdminUserRow[]; totalPages?: number };
      })
      .then((data) => {
        if (cancelled) return;
        setState({
          loadedKey: requestKey,
          items: data.items ?? [],
          totalPages: data.totalPages ?? 1,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setState((prev) => ({ ...prev, loadedKey: requestKey }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeQuery, page, requestKey]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setActiveQuery(queryInput.trim());
  };

  return (
    <div className="space-y-4">
      <search>
        <form onSubmit={handleSearch} className="flex flex-wrap items-end gap-2">
          <div className="flex-1 min-w-0">
            <label
              htmlFor="admin-users-search"
              className="mb-1 block text-xs font-medium text-foreground-secondary"
            >
              {labels.usersSearchLabel}
            </label>
            <input
              id="admin-users-search"
              type="search"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder={labels.usersSearchPlaceholder}
              className="w-full min-h-10 rounded-md border border-border-strong bg-surface px-3 py-2 text-base sm:text-sm text-foreground"
            />
          </div>
          <Button type="submit" variant="primary" size="md">
            <Search className="size-4" aria-hidden="true" />
            <span>{labels.searchButton}</span>
          </Button>
          {activeQuery ? (
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => {
                setQueryInput("");
                setActiveQuery("");
                setPage(1);
              }}
            >
              {labels.clearButton}
            </Button>
          ) : null}
        </form>
      </search>

      {loading ? (
        <SkeletonTable rows={5} />
      ) : (
        <Card className="p-0 overflow-hidden">
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="users-table-caption"
            className="overflow-auto max-h-[32rem]"
          >
            <table className="w-full border-collapse text-left text-sm">
              <caption id="users-table-caption" className="sr-only">
                {labels.tabUsers}
              </caption>
              <thead className="sticky top-0 z-10 bg-surface-subtle border-b border-border text-xs uppercase tracking-wide text-foreground-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {labels.colName}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {labels.colEmail}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {labels.colLanguage}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {labels.colRole}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {labels.colJoined}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {state.items.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-foreground-muted">
                      {labels.noUsersFound}
                    </td>
                  </tr>
                ) : (
                  state.items.map((u) => (
                    <tr key={u.id} className="hover:bg-surface-subtle/60">
                      <th scope="row" className="px-4 py-3 font-medium text-foreground">
                        {u.name}
                      </th>
                      <td className="px-4 py-3 text-foreground-secondary">{u.email}</td>
                      <td className="px-4 py-3 uppercase text-xs font-semibold">
                        {u.preferredLanguage}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-full bg-surface-muted px-2 py-0.5 text-xs font-medium">
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-foreground-muted whitespace-nowrap">
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <PaginationBar
        page={page}
        totalPages={state.totalPages}
        labels={labels}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => p + 1)}
      />
    </div>
  );
}

export function AuditLogPanel({ labels }: { labels: AdminLabels }) {
  const [page, setPage] = useState(1);
  const [state, setState] = useState<{
    loadedPage: number;
    items: AuditLogRow[];
    totalPages: number;
  }>({
    loadedPage: 0,
    items: [],
    totalPages: 1,
  });

  const loading = state.loadedPage !== page;

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/audit-logs?page=${page}&limit=20`)
      .then(async (res) => {
        if (!res.ok) return { items: [], totalPages: 1 };
        return (await res.json()) as { items?: AuditLogRow[]; totalPages?: number };
      })
      .then((data) => {
        if (cancelled) return;
        setState({
          loadedPage: page,
          items: data.items ?? [],
          totalPages: data.totalPages ?? 1,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setState((prev) => ({ ...prev, loadedPage: page }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [page]);

  return (
    <div className="space-y-4">
      {loading ? (
        <SkeletonTable rows={6} />
      ) : (
        <Card className="p-0 overflow-hidden">
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="audit-table-caption"
            className="overflow-auto max-h-[32rem]"
          >
            <table className="w-full border-collapse text-left text-sm">
              <caption id="audit-table-caption" className="sr-only">
                {labels.tabAudit}
              </caption>
              <thead className="sticky top-0 z-10 bg-surface-subtle border-b border-border text-xs uppercase tracking-wide text-foreground-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {labels.colWhen}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {labels.colActor}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {labels.colAction}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {labels.colTarget}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {labels.colIp}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {state.items.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-foreground-muted">
                      {labels.noAuditLogs}
                    </td>
                  </tr>
                ) : (
                  state.items.map((log) => (
                    <tr key={log.id} className="hover:bg-surface-subtle/60">
                      <td className="px-4 py-3 text-xs text-foreground-muted whitespace-nowrap">
                        {log.createdAt ? new Date(log.createdAt).toLocaleString() : "—"}
                      </td>
                      <th scope="row" className="px-4 py-3 font-medium text-foreground">
                        {log.actorEmail}
                      </th>
                      <td className="px-4 py-3 font-mono text-xs text-primary">{log.action}</td>
                      <td className="px-4 py-3 text-xs text-foreground-secondary">
                        {log.targetType}
                        {log.targetId ? ` (${log.targetId.slice(-6)})` : ""}
                      </td>
                      <td className="px-4 py-3 text-xs text-foreground-muted">{log.ip || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <PaginationBar
        page={page}
        totalPages={state.totalPages}
        labels={labels}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => p + 1)}
      />
    </div>
  );
}
