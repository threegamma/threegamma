import { startCase } from "lodash-es";

interface MatchStatusProps {
  status: string;
  className?: string;
}

export function MatchStatus({ status, className }: MatchStatusProps) {
  const getStatusDisplay = (status: string) => {
    switch (status) {
      case "waiting":
        return "Getting ready";
      case "active":
        return "In progress";
      case "completed":
        return "Finished";
      case "abandoned":
        return "Cancelled";
      default:
        return startCase(status);
    }
  };

  return <span className={className}>{getStatusDisplay(status)}</span>;
}
