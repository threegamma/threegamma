import type { AdminUserDetail, AdminUserSearchResult } from "@fifth-door/schemas";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useDeferredValue, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageContainer } from "@/components/ui/page-container";
import { PageLayout } from "@/components/ui/page-layout";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { orpc } from "@/lib/api";
import { isAdmin, useSession } from "@/lib/auth";

const SITE_DASHBOARD_ID = 133;

function formatNumber(value: number): string {
  return new Intl.NumberFormat().format(value);
}

function formatDate(value: Date | null | undefined): string {
  if (!value) return "-";
  return new Date(value).toLocaleString();
}

function MetabaseDashboardCard({ dashboardId }: { dashboardId: number }) {
  const embedQuery = useQuery(
    orpc.admin.metabaseKpiDashboardEmbedUrl.queryOptions({
      input: { dashboardId },
    }),
  );

  if (embedQuery.isLoading) {
    return <div className="py-10 text-muted-foreground">Loading Metabase dashboard...</div>;
  }

  if (embedQuery.isError || !embedQuery.data?.url) {
    return (
      <p className="py-10 text-sm text-destructive">
        Unable to load Metabase embed. Check METABASE_URL and METABASE_EMBEDDING_SECRET_KEY.
      </p>
    );
  }

  return (
    <div className="relative left-1/2 w-[calc(100vw-1rem)] -translate-x-1/2 overflow-hidden bg-background md:w-[calc(100vw-2rem)]">
      <iframe
        src={embedQuery.data.url}
        title="Overall KPI Dashboard"
        className="h-[calc(100dvh-80px)] min-h-[1200px] w-full border-0"
        allow="fullscreen"
      />
    </div>
  );
}

interface UserLookupTabProps {
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  searchResults: AdminUserSearchResult[];
  isSearchLoading: boolean;
  selectedUserId: string | null;
  onSelectUser: (userId: string) => void;
  selectedUser: AdminUserDetail | undefined;
  isDetailLoading: boolean;
}

function UserLookupTab({
  searchQuery,
  onSearchQueryChange,
  searchResults,
  isSearchLoading,
  selectedUserId,
  onSelectUser,
  selectedUser,
  isDetailLoading,
}: UserLookupTabProps) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Search Users</CardTitle>
          <CardDescription>Search by email, name, username, or exact user ID</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            value={searchQuery}
            onChange={(event) => onSearchQueryChange(event.target.value)}
            placeholder="Search users..."
          />
          {isSearchLoading ? (
            <p className="text-sm text-muted-foreground">Searching users...</p>
          ) : (
            <div className="max-h-[420px] overflow-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Games</TableHead>
                    <TableHead>Matches</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {searchResults.map((user) => (
                    <TableRow
                      key={user.userId}
                      className={selectedUserId === user.userId ? "bg-muted" : undefined}
                      onClick={() => onSelectUser(user.userId)}
                    >
                      <TableCell>
                        <div className="font-medium">{user.name}</div>
                        <div className="text-xs text-muted-foreground">{user.email}</div>
                        {user.admin ? <Badge className="mt-1">Admin</Badge> : null}
                      </TableCell>
                      <TableCell>{new Date(user.createdAt).toLocaleDateString()}</TableCell>
                      <TableCell>{formatNumber(user.totalGames)}</TableCell>
                      <TableCell>{formatNumber(user.totalMatchesPlayed)}</TableCell>
                    </TableRow>
                  ))}
                  {searchResults.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground">
                        No users found.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>User Details</CardTitle>
          <CardDescription>
            {selectedUserId
              ? "Detailed account and activity stats"
              : "Select a user from the table"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isDetailLoading ? (
            <p className="text-sm text-muted-foreground">Loading selected user...</p>
          ) : selectedUser ? (
            <div className="space-y-4">
              <div>
                <div className="text-lg font-semibold">{selectedUser.name}</div>
                <div className="text-sm text-muted-foreground">{selectedUser.email}</div>
                <div className="mt-1 text-sm text-muted-foreground">ID: {selectedUser.userId}</div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <StatTile label="Sessions" value={formatNumber(selectedUser.totalSessions)} />
                <StatTile label="Games Created" value={formatNumber(selectedUser.totalGames)} />
                <StatTile
                  label="Games Published"
                  value={formatNumber(selectedUser.publishedGames)}
                />
                <StatTile
                  label="Matches Played"
                  value={formatNumber(selectedUser.totalMatchesPlayed)}
                />
                <StatTile
                  label="Completed Matches"
                  value={formatNumber(selectedUser.completedMatchesPlayed)}
                />
                <StatTile
                  label="Matches On Owned Games"
                  value={formatNumber(selectedUser.totalMatchesOnCreatedGames)}
                />
              </div>

              <div className="space-y-1 text-sm">
                <div>
                  <span className="font-medium">Created:</span> {formatDate(selectedUser.createdAt)}
                </div>
                <div>
                  <span className="font-medium">Last Active:</span>{" "}
                  {formatDate(selectedUser.lastActiveAt)}
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-sm font-medium">Recent Activity</h4>
                <div className="space-y-2">
                  {selectedUser.recentActivity.map((activity, index) => (
                    <div key={`${activity.type}-${index}`} className="rounded-md border p-2">
                      <div className="text-sm">{activity.label}</div>
                      <div className="text-xs text-muted-foreground">
                        {formatDate(activity.createdAt)}
                      </div>
                    </div>
                  ))}
                  {selectedUser.recentActivity.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No recent activity.</p>
                  ) : null}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No user selected.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border p-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
    </div>
  );
}

function AdminStatsPage() {
  const { data: session } = useSession();
  const canViewAdmin = isAdmin(session?.user);
  const [tab, setTab] = useState<"site" | "user-lookup">("site");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery.trim());

  const userSearchQuery = useQuery({
    ...orpc.admin.searchUsers.queryOptions({
      input: {
        query: deferredSearchQuery,
        limit: 25,
      },
    }),
    enabled: canViewAdmin && tab === "user-lookup",
  });

  const userDetailQuery = useQuery({
    ...orpc.admin.userDetail.queryOptions({
      input: { userId: selectedUserId ?? "" },
    }),
    enabled: canViewAdmin && tab === "user-lookup" && selectedUserId !== null,
  });

  const userSearchResults = useMemo(() => userSearchQuery.data ?? [], [userSearchQuery.data]);

  if (!canViewAdmin) {
    return (
      <PageLayout title="Access Denied" description="Admin access required">
        <p className="py-10 text-center text-muted-foreground">
          You must be an admin to access this page.
        </p>
      </PageLayout>
    );
  }

  return (
    <PageContainer>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">Admin Dashboard</h1>
      <Tabs value={tab} onValueChange={(nextValue) => setTab(nextValue as typeof tab)}>
        <TabsList className="mb-4">
          <TabsTrigger value="site">Stats</TabsTrigger>
          <TabsTrigger value="user-lookup">User Lookup</TabsTrigger>
        </TabsList>

        <TabsContent value="site">
          <MetabaseDashboardCard dashboardId={SITE_DASHBOARD_ID} />
        </TabsContent>
        <TabsContent value="user-lookup">
          <UserLookupTab
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            searchResults={userSearchResults}
            isSearchLoading={userSearchQuery.isLoading}
            selectedUserId={selectedUserId}
            onSelectUser={setSelectedUserId}
            selectedUser={userDetailQuery.data}
            isDetailLoading={userDetailQuery.isLoading}
          />
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}

export const Route = createFileRoute("/admin/stats")({
  component: AdminStatsPage,
});
