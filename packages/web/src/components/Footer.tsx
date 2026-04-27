import { Link } from "@tanstack/react-router";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/utils";

interface FooterProps {
  className?: string;
}

interface FooterLink {
  label: string;
  href: string;
  isInternal: boolean;
}

export function Footer({ className }: FooterProps) {
  const links: FooterLink[] = [
    {
      label: "About us",
      href: "https://fifthdoor.com/about",
      isInternal: false,
    },
    {
      label: "Careers",
      href: "https://jobs.gem.com/fifthdoor-com",
      isInternal: false,
    },
    {
      label: "Discord",
      href: "https://discord.gg/HCC76Zt82Y",
      isInternal: false,
    },
  ];

  return (
    <footer
      className={cn(
        "relative w-full overflow-hidden -mb-20 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] md:mb-0 md:pb-0",
        className,
      )}
      style={{
        backgroundColor: "#000000",
        paddingTop: "2rem",
      }}
    >
      {/* Noise texture overlay */}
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

      <div className="relative z-10 w-full">
        <Container constrainWidth>
          {/* Navigation Links */}
          <div className="mb-6 flex items-center justify-between md:mb-8">
            {links.map((link) =>
              link.isInternal ? (
                <Link
                  key={link.label}
                  to={link.href}
                  onClick={() => window.scrollTo(0, 0)}
                  className="text-white font-medium hover:opacity-80 transition-opacity"
                  style={{
                    fontFamily: "'Instrument Sans', sans-serif",
                    fontSize: "16px",
                  }}
                >
                  {link.label}
                </Link>
              ) : (
                <a
                  key={link.label}
                  href={link.href}
                  className="text-white font-medium hover:opacity-80 transition-opacity"
                  style={{
                    fontFamily: "'Instrument Sans', sans-serif",
                    fontSize: "16px",
                  }}
                >
                  {link.label}
                </a>
              ),
            )}
          </div>
        </Container>

        {/* Green Separator Line - Full Width */}
        <div
          className="w-full h-px mb-8 md:mb-12"
          style={{
            backgroundColor: "#074030",
            opacity: 0.5,
          }}
        />

        <Container constrainWidth>
          {/* Large Logo */}
          <div className="w-full">
            <img
              src="https://cdn.magicpatterns.com/uploads/oaMs6zp7hbUHVrxri2Qay2/fifth-door-dooter-logo.png"
              alt="Fifth Door"
              className="w-full h-auto object-contain"
              style={{
                display: "block",
                maxWidth: "100%",
              }}
            />
          </div>
        </Container>
      </div>
    </footer>
  );
}
