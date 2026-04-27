export function NoiseOverlay({ showGrid = true }: { showGrid?: boolean }) {
  return (
    <>
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            "url(https://cdn.magicpatterns.com/uploads/bonQpX7FQKEhKvnQfRNJtT/noise-background.png)",
          backgroundRepeat: "repeat",
          backgroundSize: "200px 200px",
          opacity: 0.24,
        }}
      />
      {showGrid && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px), linear-gradient(rgba(255, 255, 255, 0.1) 1px, transparent 1px)",
            backgroundSize: "30px 30px",
            backgroundPosition: "0px bottom",
          }}
        />
      )}
    </>
  );
}
