/**
 * The page's width and padding (the design system's layout): 1120px for the list, 768px for forms and
 * details, 40px above and 24px at the sides (24px / 16px below 768px).
 */
export function PageContent({
  narrow = false,
  children,
}: {
  narrow?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`mx-auto w-full px-6 pt-10 pb-6 max-md:px-4 max-md:pt-6 ${narrow ? "max-w-[816px]" : "max-w-[1168px]"}`}
    >
      {children}
    </section>
  );
}
