import React from "react";

const Input = React.forwardRef(function Input(
  { label, type = "text", name, className = "", ...props },
  ref
) {
  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={name}
          className="
            mb-2
            block
            text-sm
            font-semibold
            text-[var(--ink-muted)]
          "
        >
          {label}
        </label>
      )}

      <input
        ref={ref}
        id={name}
        name={name}
        type={type}
        {...props}
        className={`
          w-full
          rounded-none
          border
          border-[var(--border)]
          bg-[var(--surface)]
          px-5
          py-3.5
          text-[var(--ink)]
          placeholder:text-[var(--ink-muted)]

          shadow-sm

          transition-all
          duration-300

          focus:border-[var(--burgundy)]
          focus:ring-2
          focus:ring-[var(--border)]
          focus:outline-none

          hover:border-pink-300

          ${className}
        `}
      />
    </div>
  );
});

export default Input;