function Logo({ width = "auto" }) {
  return (
    <div className="group flex items-center gap-3" style={{ width }}>
      <span className="grid h-10 w-10 place-items-center border border-[var(--gold)] rounded-full font-serif text-xl text-[var(--burgundy)]">
        S
      </span>
      <div>
        <div className="editorial-title text-[26px] font-bold leading-none tracking-[0.08em] text-[var(--ink)]">
          SCRIPTORA
        </div>
        <p className="mt-1 hidden text-[9px] font-semibold uppercase tracking-[0.32em] text-[var(--ink-muted)] sm:block">
          Stories worth your time
        </p>
      </div>
    </div>
  );
}

export default Logo;