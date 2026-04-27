# Web Package (Frontend)

## Overview
The React frontend application for Fifth Door built with modern web technologies. Handles game browsing, match management, and gameplay interfaces.

## Tech Stack
- **React 19** - UI framework with latest features
- **TanStack Router** - File-based routing with type safety
- **TanStack Query** - Data fetching and caching
- **oRPC** - Type-safe API communication
- **Tailwind CSS** - Utility-first styling
- **shadcn/ui** - Component library
- **Vite** - Build tool and dev server

## System URLs

- Client UI: http://localhost:5173
- Inngest dashboard: http://localhost:8288
- API: http://localhost:4444

## Project Structure

```
packages/builder/
├── src/
│   ├── components/
│   │   ├── ui/              # shadcn/ui components
│   │   ├── GameListPage.tsx # Page components (suffixed with Page)
│   │   ├── MatchListPage.tsx
│   │   └── AppSidebar.tsx   # Shared layout components
│   ├── routes/              # File-based routing (thin, routing only)
│   │   ├── __root.tsx       # Root layout
│   │   ├── index.tsx        # Games route (/)
│   │   ├── matches.tsx      # Matches route (/matches)
│   │   └── match/
│   │       └── $matchId.tsx # Match detail route
│   └── lib/
│       └── api.ts           # oRPC client setup
```

## Coding Standards

### Component Architecture

**Split components aggressively** - If a component does more than one thing, split it.

```typescript
// ✅ Good - Focused, single-purpose components
export function GameListPage() {
  return (
    <div className="container mx-auto px-4 py-8">
      <PageHeader title="Games" description="Browse available games" />
      <GameGrid />
    </div>
  );
}

function GameGrid() {
  const { data: games } = useQuery(orpc.games.list.queryOptions());
  
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {games?.map(game => (
        <GameCard key={game.id} game={game} />
      ))}
    </div>
  );
}
```

**Multiple related components in one file is fine:**

```typescript
// GameCard.tsx - Related components together
export function GameCard({ game }: { game: Game }) {
  return (
    <Card>
      <CardHeader>
        <GameCardTitle game={game} />
      </CardHeader>
      <CardContent>
        <GameCardContent game={game} />
      </CardContent>
    </Card>
  );
}

function GameCardTitle({ game }: { game: Game }) {
  return (
    <div className="flex items-center justify-between">
      <h3 className="font-semibold">{game.title}</h3>
      <GameStatus status={game.status} />
    </div>
  );
}

function GameCardContent({ game }: { game: Game }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{game.description}</p>
      <GameActions game={game} />
    </div>
  );
}
```

**Use Layout Components with Children Pattern:**

When you have repeated structure (like headers appearing in multiple conditionals), extract a layout component:

```typescript
// ❌ Bad - Duplicating PageHeader in multiple places
function EditGame() {
  if (isLoading) {
    return (
      <div>
        <PageHeader title="Game" description="Loading..." />
        <LoadingState />
      </div>
    );
  }
  
  if (error) {
    return (
      <div>
        <PageHeader title="Game" description="Error" />
        <ErrorState />
      </div>
    );
  }
  
  return (
    <div>
      <PageHeader title="Game" description="Ready" />
      <Content />
    </div>
  );
}

// ✅ Good - Single layout component with different children
function EditGameLayout({ description, children }: EditGameLayoutProps) {
  return (
    <div>
      <PageHeader title="Game" description={description} />
      {children}
    </div>
  );
}

function EditGame() {
  const description = isLoading ? "Loading..." : error ? "Error" : "Ready";
  
  return (
    <EditGameLayout description={description}>
      {isLoading ? <LoadingState /> : error ? <ErrorState /> : <Content />}
    </EditGameLayout>
  );
}
```

### Routing Patterns

**Routes are thin** - Only handle routing, delegate to Page components.

```typescript
// routes/matches.tsx - Thin route
import { createFileRoute } from '@tanstack/react-router';
import { MatchListPage } from '@/components/MatchListPage';

function Matches() {
  return <MatchListPage />;
}

export const Route = createFileRoute('/matches')({
  component: Matches,
});
```

**Page components handle the logic:**

```typescript
// components/MatchListPage.tsx - All logic here
export function MatchListPage() {
  const { data: matches, isLoading } = useQuery(
    orpc.matches.list.queryOptions()
  );

  if (isLoading) {
    return <LoadingState message="Loading matches..." />;
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <PageHeader 
        title="Matches" 
        description="Your game matches and history"
      />
      <MatchGrid matches={matches} />
    </div>
  );
}
```

### Type Safety

**NEVER use `any`** - Use proper types from schemas package.

**ALWAYS create separate interfaces for component props:**

```typescript
// ❌ Bad - Inline props type
function GameFlowContent({
  layoutedData,
  gameVariables,
}: {
  layoutedData: FlowAnalysisResponse;
  gameVariables: GameVariable[] | undefined;
}) {
  // component implementation
}

// ✅ Good - Separate props interface
interface GameFlowContentProps {
  layoutedData: FlowAnalysisResponse;
  gameVariables: GameVariable[] | undefined;
}

function GameFlowContent({ layoutedData, gameVariables }: GameFlowContentProps) {
  // component implementation
}
```

**React.ReactNode Already Includes Strings:**

```typescript
// ❌ Bad - Redundant type union
interface ComponentProps {
  description?: string | React.ReactNode;  // ReactNode already includes string!
}

// ✅ Good - ReactNode is sufficient
interface ComponentProps {
  description?: React.ReactNode;  // This accepts strings, numbers, JSX, arrays, etc.
}
```

Remember: `React.ReactNode` is a union type that includes:
- `string`
- `number`
- `boolean`
- `null`
- `undefined`
- `React.ReactElement`
- `React.ReactFragment`
- `React.ReactPortal`

**Use inferred oRPC types and schemas:**

```typescript
// ✅ Good - Use inferred oRPC types and schemas
import type { Game, Match } from '@fifth-door/schemas';

interface GameDetailProps {
  gameId: string;
}

function GameDetail({ gameId }: GameDetailProps) {
  const { data: game } = useQuery(
    orpc.games.getById.queryOptions({ input: { id: gameId } })
  );
  // TypeScript automatically infers Game type
  
  return <div>{game?.title}</div>;
}
```

**Access schemas package types:**

```typescript
import { GAME_SCHEMA, type Game, type Match } from '@fifth-door/schemas';

// Use schema for validation
const gameData = GAME_SCHEMA.parse(rawData);
```

**Don't Overcomplicate Type Inference:**

```typescript
// ❌ Bad - Complex type inference gymnastics
type FlowData = ReturnType<
  typeof useQuery<ReturnType<typeof orpc.games.analyzeFlow.queryOptions>>
>["data"];

type GameData = NonNullable<
  ReturnType<typeof orpc.games.getBySlug.queryOptions>["data"]
>;

// ✅ Good - Use exported types from schemas
import type { FlowAnalysisResponse, GameBySlug } from '@fifth-door/schemas';

interface ComponentProps {
  flowData: FlowAnalysisResponse;
  gameData: GameBySlug;
}
```

**IMPORTANT: Follow Existing Patterns**

Before creating new solutions, look for existing patterns in the codebase:

1. Check how similar problems are solved elsewhere
2. Use the same approach for consistency
3. If schemas exist in `@fifth-door/schemas`, import them
4. If API endpoints exist, check if they have output schemas
5. Don't reinvent the wheel - the pattern probably already exists

### API Integration

**CRITICAL: All API Endpoints Must Define Output Schemas:**

Every oRPC endpoint should have an output schema for type safety:

```typescript
// ✅ Good - Output schema defined
analyzeFlow: protectedRouter
  .input(z.object({ gameId: z.string() }))
  .output(FLOW_ANALYSIS_RESPONSE_SCHEMA.nullable()) // ALWAYS define output
  .handler(async ({ input, context }) => {
    // Return value is now type-checked
    return flowData;
  }),

// ❌ Bad - No output schema
analyzeFlow: protectedRouter
  .input(z.object({ gameId: z.string() }))
  .handler(async ({ input, context }) => {
    // No type safety on return value
    return flowData;
  }),
```

This ensures:
- Type safety across client and server
- Auto-completion in frontend
- Runtime validation of API responses
- Clear API contracts

**oRPC Patterns:**

```typescript
// Queries
const { data, isLoading, error } = useQuery(
  orpc.games.list.queryOptions()
);

// Mutations
const mutation = useMutation(
  orpc.games.create.mutationOptions({
    onSuccess: (game) => {
      queryClient.invalidateQueries({
        queryKey: orpc.games.list.key()
      });
    }
  })
);

// Execute mutation
mutation.mutate({
  title: "New Game",
  description: "Game description"
});
```

**Server-Sent Events (SSE):**

```typescript
// Use orpcClient directly for SSE streams
export function useMatchUpdates(matchId: string) {
  const queryClient = useQueryClient();

  React.useEffect(() => {
    let iterator: AsyncGenerator<any, any, unknown> | null = null;

    async function startStream() {
      iterator = await orpcClient.matches.matchUpdates({ matchId });

      for await (const event of iterator) {
        if (event.type === "player_turn_start") {
          queryClient.invalidateQueries({
            queryKey: orpc.matches.state.key(),
          });
        }
      }
    }

    startStream();

    return () => {
      iterator?.return(null);
    };
  }, [matchId, queryClient]);
}
```

### Component Patterns

**CRITICAL ANTI-PATTERNS - NEVER DO THESE:**

**NEVER use browser hijacking functions like `confirm()`, `alert()`, or `prompt()`:**

```typescript
// ❌ ABSOLUTELY FORBIDDEN - Browser hijacking
const handleDelete = (id: number) => {
  if (confirm("Are you sure?")) {
    deleteItem(id);
  }
};

// ❌ ABSOLUTELY FORBIDDEN - Browser hijacking
const handleSave = () => {
  alert("Saved successfully!");
};

// ✅ CORRECT - Use proper UI components
const handleDelete = (id: number) => {
  setShowDeleteDialog(true);
  setItemToDelete(id);
};

// ✅ CORRECT - Use toast notifications
const handleSave = () => {
  saveMutation.mutate(data);
  // Toast notification handled in mutation onSuccess
};
```

**Why this is forbidden:**
- **Terrible UX** - Blocks the entire browser interface
- **Inaccessible** - Screen readers can't handle these properly
- **Unprofessional** - Looks like a 1990s website
- **No customization** - Can't style or control the appearance
- **Poor mobile experience** - Especially bad on mobile devices

**Use proper alternatives:**
- **Confirmation dialogs** - Use shadcn/ui AlertDialog component
- **Toast notifications** - Use sonner for success/error messages
- **Inline feedback** - Show status within the UI itself

**NEVER use component variables/functions inside components:**

```typescript
// ❌ ABSOLUTELY FORBIDDEN - Component variable
function EditGameLayout({ gameData }: Props) {
  const getStatusBadge = () => {
    if (!gameData) return null;
    
    const statusConfig = {
      draft: { label: "Draft", variant: "secondary" },
      published: { label: "Published", variant: "default" },
    };
    
    const config = statusConfig[gameData.status];
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };
  
  return <div>{getStatusBadge()}</div>;
}

// ✅ CORRECT - Separate component
function GameStatusBadge({ gameData }: { gameData: GameBySlug | null }) {
  if (!gameData) return null;
  
  const statusConfig = {
    draft: { label: "Draft", variant: "secondary" as const },
    published: { label: "Published", variant: "default" as const },
  };
  
  const config = statusConfig[gameData.status];
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

function EditGameLayout({ gameData }: Props) {
  return <div><GameStatusBadge gameData={gameData} /></div>;
}
```

**NEVER use inline anonymous functions (IIFEs) in JSX:**

```typescript
// ❌ ABSOLUTELY FORBIDDEN - Inline anonymous function
<div>
  {(() => {
    const job = gameJobMap.get(game.id);
    const status = getGameStatus(game, job);
    return (
      <Badge variant={getStatusBadgeVariant(status)}>
        {getStatusDisplayText(status)}
      </Badge>
    );
  })()}
</div>

// ✅ CORRECT - Separate component
function GameStatusDisplay({ game, gameJobMap }: Props) {
  const job = gameJobMap.get(game.id);
  const status = getGameStatus(game, job);
  
  return (
    <Badge variant={getStatusBadgeVariant(status)}>
      {getStatusDisplayText(status)}
    </Badge>
  );
}

// Use it cleanly
<div>
  <GameStatusDisplay game={game} gameJobMap={gameJobMap} />
</div>
```

These patterns are disgusting and make code unreadable, untestable, and unmaintainable. ALWAYS extract to proper components.

**NEVER stuff massive amounts of DOM into a single component:**

```typescript
// ❌ ABSOLUTELY FORBIDDEN - Too much DOM in one component
function GameGenerationStatusPage() {
  // ... logic ...
  
  if (!jobId) {
    return (
      <PageLayout title="No Job Found" breadcrumb={
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem><Link to="/games">Games</Link></BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem><BreadcrumbPage>Generation</BreadcrumbPage></BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      }>
        <div className="text-center py-12">
          <p>No job found</p>
        </div>
      </PageLayout>
    );
  }
  
  return (
    <PageLayout title="Generation" breadcrumb={
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem><Link to="/games">Games</Link></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbPage>{gameTitle}</BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    }>
      {status.isLoading && (
        <div className="flex flex-col items-center justify-center py-12 space-y-6">
          <LoadingSpinner />
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold">{status.title}</h2>
            <p className="text-muted-foreground">{status.description}</p>
          </div>
        </div>
      )}
      {job?.status === "completed" && (
        <div className="flex flex-col items-center justify-center py-12 space-y-6">
          <CheckCircle2 className="w-24 h-24 text-green-600" />
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold">Completed!</h2>
            <p className="text-muted-foreground">Game ready</p>
          </div>
          <Button onClick={handleStart}>Start Game</Button>
        </div>
      )}
    </PageLayout>
  );
}

// ✅ CORRECT - Extract components and use layout pattern
function GameGenerationBreadcrumb({ gameTitle, isNoJobFound }: Props) {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem><Link to="/games">Games</Link></BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>
            {isNoJobFound ? "Generation" : gameTitle || "Game"}
          </BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}

function GenerationCompletedState({ title, onStart, isCreating }: Props) {
  return (
    <div className="flex flex-col items-center justify-center py-12 space-y-6">
      <CheckCircle2 className="w-24 h-24 text-green-600" />
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold">{title}</h2>
        <p className="text-muted-foreground">Game ready</p>
      </div>
      <Button onClick={onStart} disabled={isCreating}>
        {isCreating ? "Creating..." : "Start Game"}
      </Button>
    </div>
  );
}

function GameGenerationLayout({ gameTitle, isNoJobFound, children }: Props) {
  return (
    <PageLayout
      title={isNoJobFound ? "No Job Found" : "Generation"}
      breadcrumb={<GameGenerationBreadcrumb gameTitle={gameTitle} isNoJobFound={isNoJobFound} />}
    >
      {children}
    </PageLayout>
  );
}

function GameGenerationStatusPage() {
  // ... logic only ...
  
  if (!jobId) {
    return (
      <GameGenerationLayout isNoJobFound={true}>
        <NoJobFoundContent />
      </GameGenerationLayout>
    );
  }
  
  return (
    <GameGenerationLayout gameTitle={gameTitle}>
      {status.isLoading && <GenerationLoadingState status={status} />}
      {job?.status === "completed" && (
        <GenerationCompletedState
          title={status.title}
          onStart={handleStart}
          isCreating={isCreating}
        />
      )}
    </GameGenerationLayout>
  );
}
```

**Signs you need to extract components:**
- Multiple conditional DOM blocks (loading, error, success states)
- Duplicate layout structures (`PageLayout` used multiple times)
- Large inline JSX (>10 lines of DOM in a conditional)
- Complex breadcrumb or navigation structures
- Repeated styling patterns across states

**Benefits of extraction:**
- Single layout source of truth
- Individual component testing
- Cleaner main component logic
- Reusable state components
- Consistent behavior across all states

**Extract repeated styles into components:**

```typescript
// If you're writing these styles repeatedly, extract them
const PageHeader = ({ title, description }: PageHeaderProps) => (
  <div className="mb-8">
    <h1 className="text-3xl font-bold">{title}</h1>
    <p className="text-muted-foreground">{description}</p>
  </div>
);

// Use shadcn/ui components when possible
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
```

### CVA (Class Variance Authority) for Component Variants

**Use CVA when you have components with similar layouts but different styles.** Perfect for cards, buttons, badges, and other components that need visual variants.

```typescript
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Define variants for different card types
const gameCardVariants = cva(
  // Base styles - always applied
  "border rounded-lg shadow-sm p-4 transition-colors",
  {
    variants: {
      status: {
        active: "border-green-200 bg-green-50 hover:bg-green-100",
        inactive: "border-gray-200 bg-gray-50 hover:bg-gray-100", 
        maintenance: "border-orange-200 bg-orange-50 hover:bg-orange-100",
        error: "border-red-200 bg-red-50 hover:bg-red-100",
      },
      size: {
        sm: "p-3 text-sm",
        md: "p-4", // default
        lg: "p-6 text-lg",
      },
    },
    defaultVariants: {
      status: "active",
      size: "md",
    },
  }
);

// Export the props interface for TypeScript
interface GameCardProps extends VariantProps<typeof gameCardVariants> {
  game: Game;
  onClick?: () => void;
}

export function GameCard({ game, status, size, onClick }: GameCardProps) {
  return (
    <div 
      className={cn(gameCardVariants({ status, size }))}
      onClick={onClick}
    >
      <h3 className="font-semibold">{game.title}</h3>
      <p className="text-muted-foreground">{game.description}</p>
    </div>
  );
}
```

**When to use CVA:**

1. **Multiple visual variants** - Different colors, sizes, or states
2. **Similar layouts** - Same structure, different appearance
3. **Consistent API** - Want same props across variants
4. **Reusable components** - Will be used in multiple places

**Common CVA use cases:**

```typescript
// Status indicators
const statusVariants = cva("px-2 py-1 rounded-full text-xs font-medium", {
  variants: {
    status: {
      success: "bg-green-100 text-green-800",
      warning: "bg-yellow-100 text-yellow-800",
      error: "bg-red-100 text-red-800",
      info: "bg-blue-100 text-blue-800",
    },
  },
});

// Match cards with different states
const matchCardVariants = cva("border rounded-lg p-4", {
  variants: {
    state: {
      waiting: "border-yellow-200 bg-yellow-50",
      active: "border-green-200 bg-green-50",
      completed: "border-gray-200 bg-gray-50",
    },
    priority: {
      high: "ring-2 ring-red-200",
      normal: "",
      low: "opacity-75",
    },
  },
  // Compound variants for specific combinations
  compoundVariants: [
    {
      state: "active",
      priority: "high",
      class: "border-red-300 bg-red-50",
    },
  ],
});
```

**CVA Best Practices:**

- **Base styles first** - Put common styles in the base class
- **Semantic variants** - Use descriptive names (`status`, `size`, `intent`)
- **Default variants** - Always specify defaults for required variants
- **Export types** - Use `VariantProps<typeof variants>` for TypeScript
- **Compound variants** - For complex style combinations
- **Use `cn()` helper** - Merge with additional classes when needed

**State management with proper components:**

```typescript
// Always use dedicated state components
import { LoadingState } from "@/components/ui/loading-state";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";

export function DataList() {
  const { data, isLoading, error } = useQuery(orpc.games.list.queryOptions());

  if (isLoading) return <LoadingState message="Loading games..." />;
  if (error) return <ErrorState title="Failed to load games" />;
  if (!data?.length) return <EmptyState title="No games found" />;

  return <div>{/* Render data */}</div>;
}
```

### Development Workflow

1. **Add shadcn/ui components when needed:**
   ```bash
   bunx shadcn@latest add button card
   ```

2. **Keep components focused:**
   - One main responsibility per component
   - Extract related sub-components in same file
   - Split when components become too large

3. **Use proper TypeScript:**
   - Import types from `@fifth-door/schemas`
   - Let oRPC infer API response types
   - Never use `any` - use `unknown` if truly needed

4. **Follow shadcn/ui patterns:**
   - Use provided components before building custom ones
   - Follow their styling conventions
   - Extend with variants using `cva` when needed

## Best Practices Summary

- **Routes**: Thin, routing-only, delegate to Page components
- **Pages**: Components suffixed with `Page`, handle all logic
- **Components**: Split aggressively, group related ones together
- **Types**: Use schemas package, let oRPC infer API types
- **Styles**: Extract repeated patterns, use shadcn/ui extensively
- **SSE**: Use `orpcClient` directly, not experimental features
- **State**: Use dedicated Loading/Error/Empty components
- **Testing**: Keep components small for easy testing
- **Performance**: Let TanStack Query handle caching and invalidation
