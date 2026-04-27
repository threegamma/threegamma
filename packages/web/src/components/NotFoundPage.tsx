import { Dices } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";

export function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-muted p-4">
      <Card className="max-w-2xl w-full">
        <CardContent className="pt-12 pb-10 px-8">
          <div className="text-center space-y-6">
            {/* Animated dice icon */}
            <div className="flex justify-center">
              <div className="relative">
                <Dices className="w-24 h-24 text-primary animate-bounce" />
                <div className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground text-sm font-bold rounded-full w-8 h-8 flex items-center justify-center">
                  404
                </div>
              </div>
            </div>

            {/* Fun error message */}
            <div className="space-y-3">
              <h1 className="text-4xl font-bold text-foreground">Oops! You've Drawn a Bad Card</h1>
              <p className="text-xl text-muted-foreground">
                This page must have been shuffled into the discard pile...
              </p>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Looks like you tried to access a resource that doesn't exist. Maybe it was captured,
                eliminated, or sent to the shadow realm. Either way, it's not here!
              </p>
            </div>

            {/* Fun footer message */}
            <div className="pt-6 border-t mt-8">
              <p className="text-xs text-muted-foreground italic flex items-center justify-center gap-1">
                "In a game of 404, the only winning move is to navigate somewhere else."
                <Icon icon="dice" className="w-4 h-4 inline-block" />
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
