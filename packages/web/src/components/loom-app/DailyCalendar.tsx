import { Button } from "@/components/ui/button";

interface DailyCalendarProps {
  selectedDate: string;
  onDateChange: (date: string) => void;
  datesWithContent: Set<string>;
}

export function DailyCalendar({
  selectedDate,
  onDateChange,
  datesWithContent,
}: DailyCalendarProps) {
  const today = new Date();

  // Parse selectedDate string (YYYY-MM-DD) to avoid timezone issues
  const [selectedYear, selectedMonth, selectedDay] = selectedDate.split("-").map(Number);
  const selected = new Date(selectedYear, selectedMonth - 1, selectedDay);
  const currentMonth = selected.getMonth();
  const currentYear = selected.getFullYear();

  // Get first day of month and number of days
  const firstDay = new Date(currentYear, currentMonth, 1);
  const lastDay = new Date(currentYear, currentMonth + 1, 0);
  const daysInMonth = lastDay.getDate();
  const startingDayOfWeek = firstDay.getDay();

  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const formatDateKey = (year: number, month: number, day: number): string => {
    return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  };

  const isToday = (year: number, month: number, day: number): boolean => {
    return year === today.getFullYear() && month === today.getMonth() && day === today.getDate();
  };

  const isSelected = (year: number, month: number, day: number): boolean => {
    return (
      year === selected.getFullYear() && month === selected.getMonth() && day === selected.getDate()
    );
  };

  const handleDateClick = (year: number, month: number, day: number) => {
    onDateChange(formatDateKey(year, month, day));
  };

  const goToPreviousMonth = () => {
    const selectedDay = selected.getDate();
    const targetMonth = currentMonth - 1;
    const targetYear = targetMonth < 0 ? currentYear - 1 : currentYear;
    const actualTargetMonth = targetMonth < 0 ? 11 : targetMonth;

    // Get last day of target month
    const lastDayOfTargetMonth = new Date(targetYear, actualTargetMonth + 1, 0).getDate();
    const dayToUse = Math.min(selectedDay, lastDayOfTargetMonth);

    const newDate = new Date(targetYear, actualTargetMonth, dayToUse);
    onDateChange(formatDateKey(newDate.getFullYear(), newDate.getMonth(), newDate.getDate()));
  };

  const goToNextMonth = () => {
    const selectedDay = selected.getDate();
    const targetMonth = currentMonth + 1;
    const targetYear = targetMonth > 11 ? currentYear + 1 : currentYear;
    const actualTargetMonth = targetMonth > 11 ? 0 : targetMonth;

    // Get last day of target month
    const lastDayOfTargetMonth = new Date(targetYear, actualTargetMonth + 1, 0).getDate();
    const dayToUse = Math.min(selectedDay, lastDayOfTargetMonth);

    const newDate = new Date(targetYear, actualTargetMonth, dayToUse);
    onDateChange(formatDateKey(newDate.getFullYear(), newDate.getMonth(), newDate.getDate()));
  };

  const goToToday = () => {
    onDateChange(formatDateKey(today.getFullYear(), today.getMonth(), today.getDate()));
  };

  return (
    <div className="bg-card rounded-lg border border-border p-4">
      <div className="flex items-center justify-between mb-4">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={goToPreviousMonth}
          className="text-lg text-muted-foreground"
        >
          ←
        </Button>
        <div className="flex items-center gap-2">
          <h3 className="text-base font-semibold text-foreground">
            {monthNames[currentMonth]} {currentYear}
          </h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={goToToday}
            className="text-xs text-muted-foreground"
          >
            Today
          </Button>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={goToNextMonth}
          className="text-lg text-muted-foreground"
        >
          →
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {dayNames.map((day) => (
          <div key={day} className="text-xs text-muted-foreground text-center py-2 font-medium">
            {day}
          </div>
        ))}
        {Array.from({ length: startingDayOfWeek }).map((_, i) => (
          <div key={`empty-${i}`} className="h-9" />
        ))}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1;
          const dateKey = formatDateKey(currentYear, currentMonth, day);
          const hasContent = datesWithContent.has(dateKey);
          const dayIsToday = isToday(currentYear, currentMonth, day);
          const dayIsSelected = isSelected(currentYear, currentMonth, day);

          return (
            <Button
              key={day}
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => handleDateClick(currentYear, currentMonth, day)}
              className={`relative ${
                dayIsSelected
                  ? "bg-blue-600 text-foreground hover:bg-blue-600 hover:text-foreground"
                  : dayIsToday
                    ? "bg-muted text-foreground ring-1 ring-blue-500 hover:bg-muted"
                    : "text-foreground hover:bg-muted"
              }`}
            >
              {day}
              {hasContent && (
                <span className="absolute bottom-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 transform rounded-full bg-green-400" />
              )}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
