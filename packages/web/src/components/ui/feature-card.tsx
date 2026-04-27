import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface FeatureCardProps {
  title: string;
  description: string;
  features: string[];
  icon: ReactNode;
  iconBackground?: string;
  cardClassName?: string;
  actionLabel: string;
  actionVariant?: "default" | "outline" | "secondary" | "destructive" | "ghost" | "link";
  actionIcon?: ReactNode;
  href: string;
  children?: ReactNode;
}

export function FeatureCard({
  title,
  description,
  features,
  icon,
  iconBackground = "bg-primary/10",
  cardClassName = "relative overflow-hidden",
  actionLabel,
  actionVariant = "default",
  actionIcon,
  href,
  children,
}: FeatureCardProps) {
  return (
    <Card className={cn("gap-2", cardClassName)}>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className={`p-2 ${iconBackground} rounded-lg`}>{icon}</div>
          <CardTitle className="text-xl">{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-muted-foreground">{description}</p>
        <div className="space-y-2 text-sm text-muted-foreground">
          {features.map((feature, index) => (
            <p key={index}>• {feature}</p>
          ))}
        </div>
        {children}
        <Button size="lg" className="w-full" variant={actionVariant} asChild>
          <a href={href}>
            {actionIcon}
            {actionLabel}
          </a>
        </Button>
      </CardContent>
    </Card>
  );
}
