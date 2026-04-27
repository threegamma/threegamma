import type { GameBySlug } from "@fifth-door/schemas";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GameContentTable } from "./GameContentTable";

interface GameContentProps {
  gameData: GameBySlug;
}

export function GameContent({ gameData }: GameContentProps) {
  if (!gameData.persistenceTables) {
    return (
      <Alert>
        <AlertDescription>This game has no persistence tables configured.</AlertDescription>
      </Alert>
    );
  }

  const tables = gameData.persistenceTables as Record<string, unknown>;

  return (
    <div className="space-y-6">
      {Object.entries(tables).map(([tableName, schema]) => {
        const typedSchema = schema as {
          displayName?: string;
          description?: string;
          columns: Array<{
            name: string;
            type: string;
            primaryKey?: boolean;
            required?: boolean;
            example?: unknown;
          }>;
        };

        return (
          <Card key={tableName}>
            <CardHeader>
              <CardTitle>{typedSchema.displayName || tableName}</CardTitle>
              {typedSchema.description && (
                <CardDescription>{typedSchema.description}</CardDescription>
              )}
            </CardHeader>
            <CardContent>
              <GameContentTable gameId={gameData.id} tableName={tableName} schema={typedSchema} />
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
